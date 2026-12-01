// Module 6, Step 2: what the live commentator is told. Each time it finishes
// a line, the app sums up what happened since (lib/cast/events.ts) and sends
// your text to the commentator, who answers it out loud.
//
// Plain rules, no AI. Only `update` and `state` are read (turns 0..now), so
// nothing here can spoil the result: only "final" and "postgame" say who won.
import { ENERGY_TAGS } from "@/lib/cast/events";
import type { LiveState, LiveUpdate } from "@/lib/cast/events";
import type { Side, Standing } from "@/lib/cast/types";

const MAX_WORDS = 60;

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const squares = (n: number) => `${n} square${n === 1 ? "" : "s"}`;

/** Rotate through `options`: the same stretch on the next line reads differently. */
const rotate = <T>(options: T[], line: number): T =>
  options[(Math.max(1, line) - 1) % options.length];

/** "Seed 3 Bot 4 (7-0-2, 21 points)", or just the name when no record is known. */
function withRecord(name: string, st: Standing | null): string {
  return st
    ? `Seed ${st.rank} ${name} (${st.w}-${st.d}-${st.l}, ${st.points} points)`
    : name;
}

function pregame(update: LiveUpdate, state: LiveState): string[] {
  const { stakes } = state;
  const red = withRecord(state.red, stakes.red);
  const blue = withRecord(state.blue, stakes.blue);
  const main = rotate(
    [
      `${red} takes red. ${blue} takes blue.`,
      `Welcome in! Red is ${red}, and blue is ${blue}.`,
    ],
    update.line,
  );
  let stake = "";
  if (stakes.red && stakes.blue) {
    const apart = Math.abs(stakes.red.points - stakes.blue.points);
    stake =
      apart === 0
        ? "They are level on points in the standings."
        : `Only ${apart} point${apart === 1 ? "" : "s"} separate them in the standings.`;
  }
  return [main, stake];
}

function start(update: LiveUpdate, state: LiveState): string {
  return rotate(
    [
      `The game is on, ${state.red} in red against ${state.blue} in blue.`,
      `And we are underway: ${state.red} in red, ${state.blue} in blue.`,
    ],
    update.line,
  );
}

/** The one big fact of a play update, or "" when nothing notable happened. */
function mainFact(update: LiveUpdate, state: LiveState): string {
  const name = (s: Side) => state[s];
  const other = (s: Side): Side => (s === "red" ? "blue" : "red");

  if (update.comeback) {
    const { side, behind } = update.comeback;
    return rotate(
      [
        `Comeback! ${name(side)} was ${squares(behind)} behind ${name(other(side))} and now leads.`,
        `${name(side)} claws back from ${squares(behind)} down and takes the lead from ${name(other(side))}.`,
      ],
      update.line,
    );
  }
  if (update.swing) {
    const { side, amount } = update.swing;
    return rotate(
      [
        `${name(side)} rips ${squares(amount)} off the gap in a few turns against ${name(other(side))}.`,
        `Big move: the gap shifts ${squares(amount)} toward ${name(side)}, and ${name(other(side))} has to answer.`,
        `${name(other(side))} feels that one as ${name(side)} swings the gap by ${squares(amount)}.`,
      ],
      update.line,
    );
  }
  if (update.leadChanges.length > 0) {
    const side = update.leadChanges[update.leadChanges.length - 1].side;
    if (update.leadChanges.length > 1)
      return `The lead keeps changing hands, ${update.leadChanges.length} times now, and ${name(side)} holds it against ${name(other(side))}.`;
    return rotate(
      [
        `${name(side)} takes the lead from ${name(other(side))}.`,
        `The lead flips: ${name(side)} is in front of ${name(other(side))}.`,
        `${name(other(side))} gives up the lead to ${name(side)}.`,
      ],
      update.line,
    );
  }
  return "";
}

/** A smaller extra fact: the lead, flipped squares or bombs. */
function extraFact(
  update: LiveUpdate,
  state: LiveState,
  hadLeadFact: boolean,
): string {
  const parts: string[] = [];
  if (update.flipped > 0)
    parts.push(`${squares(update.flipped)} changed color`);
  if (update.bombs > 0)
    parts.push(
      update.bombs === 1 ? "a bomb went off" : `${update.bombs} bombs went off`,
    );
  if (parts.length > 0) {
    const text = parts.join(" and ");
    return text.charAt(0).toUpperCase() + text.slice(1) + ".";
  }
  if (!hadLeadFact && update.leadChanges.length > 0) {
    const side = update.leadChanges[update.leadChanges.length - 1].side;
    return `${state[side]} leads now.`;
  }
  return "";
}

const gapLabel = (state: LiveState, gap: number) =>
  gap === 0
    ? "level"
    : `${gap > 0 ? state.red : state.blue} by ${Math.abs(gap)}`;

/** When nothing big happened: what changed in squares, or a story from the running stats. */
function quietFact(update: LiveUpdate, state: LiveState): string {
  const name = (s: Side) => state[s];
  const other = (s: Side): Side => (s === "red" ? "blue" : "red");
  const options: string[] = [];
  const gapNow = state.score.red - state.score.blue;

  if (update.gained.red > 0 || update.gained.blue > 0)
    options.push(
      `${state.red} added ${squares(Math.max(0, update.gained.red))} and ${state.blue} added ${squares(Math.max(0, update.gained.blue))}. The gap was ${gapLabel(state, update.gapThen)}, now ${gapLabel(state, gapNow)}.`,
    );
  if (state.stalled)
    options.push(
      `${name(state.stalled.side)} has not added a square in ${state.stalled.turns} turns, and ${name(other(state.stalled.side))} knows it.`,
    );
  const lately =
    state.momentum.red === state.momentum.blue
      ? null
      : state.momentum.red > state.momentum.blue
        ? "red"
        : "blue";
  if (lately)
    options.push(
      `Lately the momentum belongs to ${name(lately)}, ${state.momentum[lately]} squares to ${state.momentum[other(lately)]} for ${name(other(lately))}.`,
    );
  if (state.longestLead)
    options.push(
      `${name(state.longestLead.side)} once held the lead over ${name(other(state.longestLead.side))} for ${state.longestLead.turns} turns, the longest stretch so far.`,
    );
  if (state.biggestSwing)
    options.push(
      `So far the biggest swing was ${squares(state.biggestSwing.amount)} for ${name(state.biggestSwing.side)} against ${name(other(state.biggestSwing.side))}.`,
    );
  if (state.leadChanges > 0)
    options.push(
      `The lead has changed hands ${state.leadChanges} time${state.leadChanges === 1 ? "" : "s"} between ${state.red} and ${state.blue}.`,
    );
  options.push(
    `${state.painted} percent of the board is painted, with ${state.lastTurn - state.turn} turns to go between ${state.red} and ${state.blue}.`,
  );
  options.push(
    `${state.red} and ${state.blue} keep trading squares, ${gapLabel(state, gapNow)} right now.`,
  );
  return rotate(options, update.line);
}

function final(update: LiveUpdate, state: LiveState): string {
  const { red, blue, score } = state;
  const winner = state.result?.winner;
  const squaresLine = `${score.red} squares to ${score.blue}`;
  if (winner === "red" || winner === "blue") {
    const w = winner === "red" ? red : blue;
    const l = winner === "red" ? blue : red;
    return rotate(
      [
        `And that is the game! ${w} wins over ${l}, ${squaresLine}.`,
        `It is over: ${w} beats ${l}, ${squaresLine}.`,
      ],
      update.line,
    );
  }
  if (winner === "draw")
    return `And that is the game! ${red} and ${blue} draw, ${squaresLine}.`;
  return `And that is the game between ${red} and ${blue}, ${squaresLine}.`;
}

function postgame(update: LiveUpdate, state: LiveState): string {
  const { red, blue } = state;
  const winner = state.result?.winner;
  const result =
    winner === "red" || winner === "blue"
      ? `${winner === "red" ? red : blue} took it over ${winner === "red" ? blue : red}.`
      : winner === "draw"
        ? `${red} and ${blue} finished level.`
        : `${red} and ${blue} have played it out.`;
  const facts: string[] = [];
  if (state.leadChanges > 0)
    facts.push(
      `The lead changed hands ${state.leadChanges} time${state.leadChanges === 1 ? "" : "s"}.`,
    );
  if (state.biggestSwing)
    facts.push(
      `The biggest swing was ${squares(state.biggestSwing.amount)} for ${state[state.biggestSwing.side]}.`,
    );
  if (state.longestLead)
    facts.push(
      `${state[state.longestLead.side]} held the lead for ${state.longestLead.turns} turns at one point.`,
    );
  facts.push(`${state.painted} percent of the board ended up painted.`);
  return `Wrap-up: ${result} ${rotate(facts, update.line)}`;
}

/**
 * One short update about `update`, in plain English, starting with its
 * energy tag. Uses only `update` and `state` (what has happened so far).
 */
export function describeUpdate(update: LiveUpdate, state: LiveState): string {
  // Sentences in order of importance; extras at the end can be dropped if too long.
  const core: string[] = [];
  const extras: string[] = [];

  switch (update.kind) {
    case "pregame": {
      const [main, stake] = pregame(update, state);
      core.push(main);
      if (stake) extras.push(stake);
      break;
    }
    case "final":
      core.push(final(update, state));
      break;
    case "postgame":
      core.push(postgame(update, state));
      break;
    case "start":
    case "play": {
      const big = mainFact(update, state);
      if (update.kind === "start") core.push(start(update, state));
      if (big) {
        core.push(big);
        const extra = extraFact(update, state, true);
        if (extra) extras.push(extra);
      } else if (update.kind === "play") {
        core.push(quietFact(update, state));
        const extra = extraFact(update, state, false);
        if (extra) extras.push(extra);
      }
      break;
    }
  }

  // A swing must always carry its number, even on a final or wrap-up.
  if (
    update.swing &&
    !core.some((s) => s.includes(String(update.swing!.amount)))
  )
    core.push(
      `${state[update.swing.side]} moved the gap ${squares(update.swing.amount)} in a few turns.`,
    );

  const score = update.showScore
    ? [
        `It stands ${state.red} ${state.score.red}, ${state.blue} ${state.score.blue}.`,
      ]
    : [];

  const build = (extra: string[]) =>
    [ENERGY_TAGS[update.energy], ...core, ...extra, ...score].join(" ");

  // Keep it short for the live voice: drop the extras first.
  let text = build(extras);
  if (words(text) > MAX_WORDS) text = build([]);
  return text;
}
