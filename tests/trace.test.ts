// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { traceLine } from "@/lib/cast/trace";
import { liveCost, liveTokens } from "@/lib/ai/pricing";
import type { TracedLine } from "@/lib/live/report";

// A fake Langfuse: no network, no keys. It records what traceLine() sends.
type Recorded = {
  name: string;
  attributes: Record<string, unknown>;
  options: {
    asType?: string;
    startTime?: Date;
    parentSpanContext?: { traceId: string };
  };
  trace: Record<string, unknown>;
  endTime?: Date;
};
const sent: Recorded[] = [];
let attributesNow: Record<string, unknown> = {};

vi.mock("@langfuse/tracing", () => ({
  propagateAttributes: <T>(params: Record<string, unknown>, fn: () => T): T => {
    attributesNow = params;
    try {
      return fn();
    } finally {
      attributesNow = {};
    }
  },
  startObservation: (
    name: string,
    attributes: Record<string, unknown>,
    options: Recorded["options"],
  ) => {
    const record: Recorded = {
      name,
      attributes,
      options,
      trace: { ...attributesNow },
    };
    sent.push(record);
    return { end: (endTime?: Date) => void (record.endTime = endTime) };
  },
}));

vi.mock("@/lib/ai/langfuse", () => ({
  isLangfuseConfigured: () =>
    Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY),
  traceParent: async (id: string) => ({
    traceId: `trace-of-${id}`,
    spanId: "s",
    traceFlags: 1,
  }),
}));

const usage = {
  promptTokenCount: 500,
  responseTokenCount: 150,
  thoughtsTokenCount: 40,
  promptTokensDetails: [
    { modality: "TEXT", tokenCount: 300 },
    { modality: "AUDIO", tokenCount: 200 },
  ],
  responseTokensDetails: [{ modality: "AUDIO", tokenCount: 150 }],
};

function line(broadcastId: string, n: number, firstAudio = true): TracedLine {
  return {
    broadcastId,
    gameId: "g1",
    line: n,
    kind: "play",
    energy: "HUGE",
    update: "[HUGE MOMENT, go wild] Ada and Bo.",
    transcript: "OH MY GOD, what a swing!",
    usage,
    sentAt: "2026-12-01T10:00:00.000Z",
    firstAudioAt: firstAudio ? "2026-12-01T10:00:00.850Z" : null,
    endedAt: "2026-12-01T10:00:06.000Z",
    latencyMs: firstAudio ? 850 : null,
    audioSeconds: 6,
    model: "gemini-3.8-live",
    voice: "Orus",
    persona: "Dev",
    tokens: liveTokens(usage),
    cost: liveCost(usage),
  };
}

beforeEach(() => {
  sent.length = 0;
  vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
  vi.stubEnv("LANGFUSE_SECRET_KEY", "sk-lf-test");
});

describe("traceLine", () => {
  it("sends nothing without the Langfuse keys", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "");
    await traceLine(line("b-1", 1));
    expect(sent).toHaveLength(0);
  });

  it("sends one commentary-line generation with its model, text, tokens, cost and times", async () => {
    const l = line("b-1", 2);
    await traceLine(l);
    expect(sent).toHaveLength(1);
    const [g] = sent;
    expect(g.name).toBe("commentary-line");
    expect(g.options.asType).toBe("generation");
    expect(g.options.startTime).toEqual(new Date(l.sentAt));
    expect(g.endTime).toEqual(new Date(l.endedAt));
    expect(g.attributes).toMatchObject({
      model: "gemini-3.8-live",
      input: l.update,
      output: l.transcript,
      usageDetails: l.tokens,
      costDetails: l.cost,
    });
    expect(g.attributes.completionStartTime).toEqual(new Date(l.firstAudioAt!));
  });

  it("records the metadata: game, line, energy, persona, voice, latency and audio seconds", async () => {
    await traceLine(line("b-1", 3));
    expect(sent[0].attributes.metadata).toEqual({
      gameId: "g1",
      line: 3,
      energy: "HUGE",
      persona: "Dev",
      voice: "Orus",
      latencyMs: 850,
      audioSeconds: 6,
    });
  });

  it("leaves out the first-audio time when no audio came", async () => {
    await traceLine(line("b-1", 1, false));
    expect(sent[0].attributes).not.toHaveProperty("completionStartTime");
    expect(sent[0].attributes.metadata).toMatchObject({ latencyMs: null });
  });

  it("puts the lines of one broadcast in one trace and session, and a new broadcast in a new one", async () => {
    await traceLine(line("b-1", 1));
    await traceLine(line("b-1", 2));
    await traceLine(line("b-2", 1));
    const [a, b, c] = sent;
    expect(a.options.parentSpanContext?.traceId).toBe(
      b.options.parentSpanContext?.traceId,
    );
    expect(c.options.parentSpanContext?.traceId).not.toBe(
      a.options.parentSpanContext?.traceId,
    );
    expect(a.trace).toEqual({ sessionId: "b-1", traceName: "broadcast" });
    expect(c.trace).toEqual({ sessionId: "b-2", traceName: "broadcast" });
  });
});
