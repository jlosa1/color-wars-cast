// @vitest-environment node
import { describe, expect, it } from "vitest";
import { describeUpdate } from "@/lib/cast/describe";
import {
  ENERGY_TAGS,
  postgameUpdate,
  pregameUpdate,
  stateAt,
  summarizeSince,
} from "@/lib/cast/events";
import type { LiveUpdate } from "@/lib/cast/events";
import { sampleGameData } from "@/lib/cast/game";
import { fakeGame } from "./helpers/game";

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const body = (s: string) => s.replace(/^\[[^\]]*\]\s*/, "");
const opening = (s: string) => body(s).split(/\s+/).slice(0, 3).join(" ");
const SPOILER = /\bwins?\b|\bwon\b|\bfinal\b|\bbeats?\b/i;

/** Plays a whole game the way the app does: an update every `step` turns. */
function allUpdates(game = sampleGameData(), step = 60) {
  const last = game.turns.length - 1;
  const out: { update: LiveUpdate; index: number }[] = [
    { update: pregameUpdate(game), index: 0 },
  ];
  let line = 2;
  out.push({ update: summarizeSince(game, 0, 0, line++), index: 0 });
  let from = 0;
  for (let to = step; to < last; to += step) {
    out.push({ update: summarizeSince(game, from, to, line++), index: to });
    from = to;
  }
  out.push({ update: summarizeSince(game, from, last, line++), index: last });
  out.push({ update: postgameUpdate(game, line), index: last });
  return { game, updates: out };
}

describe("describeUpdate", () => {
  it("starts every update with its energy tag, names both players, stays short and plain", () => {
    const { game, updates } = allUpdates();
    for (const { update, index } of updates) {
      const state = stateAt(game, index);
      const text = describeUpdate(update, state);
      const label = `${update.kind} line ${update.line}`;
      expect(text.startsWith(ENERGY_TAGS[update.energy] + " "), label).toBe(
        true,
      );
      expect(words(text), `${label} word count`).toBeLessThanOrEqual(60);
      expect(body(text), `${label} plain text`).not.toMatch(/[{}[\]]/);
      expect(text, label).toContain(game.red);
      expect(text, label).toContain(game.blue);
    }
  });

  it("gives the score when showScore is true and the swing number when there is one", () => {
    const { game, updates } = allUpdates(undefined, 40);
    for (const { update, index } of updates) {
      const state = stateAt(game, index);
      const text = describeUpdate(update, state);
      if (update.showScore) {
        expect(text).toContain(String(state.score.red));
        expect(text).toContain(String(state.score.blue));
      }
      if (update.swing) expect(text).toContain(String(update.swing.amount));
    }
  });

  it("never says who wins before the final and the wrap-up", () => {
    const { game, updates } = allUpdates();
    for (const { update, index } of updates) {
      if (update.kind === "final" || update.kind === "postgame") continue;
      expect(describeUpdate(update, stateAt(game, index))).not.toMatch(SPOILER);
    }
  });

  it("names the winner at the final and in the wrap-up", () => {
    const game = fakeGame(
      Array.from({ length: 100 }, (_, i) => [5 + i, 5 + Math.floor(i / 2)]),
      { winner: "red" },
    );
    const last = 99;
    const final = describeUpdate(
      summarizeSince(game, 90, last, 8),
      stateAt(game, last),
    );
    expect(final).toMatch(/Ada (wins|beats)/);
    expect(final).toMatch(/\bover\b|\bwins\b|\bbeats\b/);
    const wrap = describeUpdate(postgameUpdate(game, 9), stateAt(game, last));
    expect(wrap).toContain("Ada took it");
    expect(wrap).toContain("Bo");
  });

  it("calls a draw a draw", () => {
    const game = fakeGame(
      Array.from({ length: 50 }, (_, i) => [5 + i, 5 + i]),
      { winner: "draw" },
    );
    const text = describeUpdate(
      summarizeSince(game, 40, 49, 5),
      stateAt(game, 49),
    );
    expect(text).toMatch(/draw/);
  });

  it("introduces both players with their records and the stakes before the game", () => {
    const game = {
      ...fakeGame([[5, 5]]),
      stakes: {
        red: { rank: 3, points: 21, w: 7, d: 0, l: 2 },
        blue: { rank: 6, points: 15, w: 5, d: 0, l: 4 },
      },
    };
    const text = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    expect(text).toContain("7-0-2");
    expect(text).toContain("5-0-4");
    expect(text).toContain("21 points");
    expect(text).toContain("6 points"); // the gap between them
    expect(text).not.toMatch(SPOILER);
  });

  it("still introduces the players when their records are unknown", () => {
    const game = fakeGame([[5, 5]]);
    const text = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    expect(text).toContain("Ada");
    expect(text).toContain("Bo");
    expect(text).not.toMatch(/undefined|null/);
  });

  it("changes its opening from one line to the next on the same stretch", () => {
    const { game } = allUpdates();
    const stretches = [
      [0, 40],
      [200, 260],
      [600, 900],
      [900, 960],
    ];
    for (const [from, to] of stretches) {
      for (let line = 2; line < 8; line++) {
        const a = describeUpdate(
          summarizeSince(game, from, to, line),
          stateAt(game, to),
        );
        const b = describeUpdate(
          summarizeSince(game, from, to, line + 1),
          stateAt(game, to),
        );
        expect(opening(a), `turns ${from}-${to}, line ${line}`).not.toBe(
          opening(b),
        );
      }
    }
  });

  it("uses only update and state: the same inputs always give the same text", () => {
    const { game } = allUpdates();
    const u = summarizeSince(game, 300, 360, 6);
    const s = stateAt(game, 360);
    expect(describeUpdate(u, s)).toBe(describeUpdate(u, s));
  });
});
