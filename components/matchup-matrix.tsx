import Link from "next/link";
import { listGames } from "@/lib/cast/game";
import type { GameSummary } from "@/lib/cast/types";

/** Points for a win, a draw and a loss (the same as the tournament). */
const POINTS = { w: 3, d: 1, l: 0 };

export type Outcome = "W" | "D" | "L";

/** One cell: how the row bot did against the column bot in one game. */
export type Cell = {
  gameId: string;
  outcome: Outcome | null;
  /** The row bot's squares and the column bot's squares, when known. */
  score: [number, number] | null;
};

export type LeaderRow = {
  bot: string;
  rank: number;
  w: number;
  d: number;
  l: number;
  points: number;
};

export type Matrix = {
  /** The bots, best first: the rows and the columns. */
  bots: string[];
  leaders: LeaderRow[];
  /** cell(row, column), or undefined on the diagonal or when they never met. */
  cell: (row: string, column: string) => Cell | undefined;
};

const botNumber = (bot: string) => Number(/\d+/.exec(bot)?.[0] ?? 0);

/**
 * Turns the games into a matchup grid and a leaderboard. Each game is read
 * from both bots' side: the row bot's result against the column bot.
 */
export function buildMatrix(games: GameSummary[]): Matrix {
  const rows = new Map<string, LeaderRow>();
  const row = (bot: string) => {
    if (!rows.has(bot))
      rows.set(bot, { bot, rank: 0, w: 0, d: 0, l: 0, points: 0 });
    return rows.get(bot)!;
  };
  const cells = new Map<string, Cell>();

  for (const g of games) {
    const outcomeFor = (side: "red" | "blue"): Outcome | null =>
      g.winner === "draw"
        ? "D"
        : g.winner === "red" || g.winner === "blue"
          ? g.winner === side
            ? "W"
            : "L"
          : null;
    const t = g.territory;
    for (const side of ["red", "blue"] as const) {
      const bot = side === "red" ? g.red : g.blue;
      const other = side === "red" ? g.blue : g.red;
      const outcome = outcomeFor(side);
      const r = row(bot);
      if (outcome) {
        const key = outcome.toLowerCase() as "w" | "d" | "l";
        r[key]++;
        r.points += POINTS[key];
      }
      cells.set(`${bot}|${other}`, {
        gameId: g.id,
        outcome,
        score: t ? (side === "red" ? [t.red, t.blue] : [t.blue, t.red]) : null,
      });
    }
  }

  const leaders = [...rows.values()].sort(
    (a, b) =>
      b.points - a.points || b.w - a.w || botNumber(a.bot) - botNumber(b.bot),
  );
  leaders.forEach((leader, i) => (leader.rank = i + 1));

  return {
    bots: leaders.map((l) => l.bot),
    leaders,
    cell: (rowBot, columnBot) => cells.get(`${rowBot}|${columnBot}`),
  };
}

const OUTCOME_STYLE: Record<Outcome, string> = {
  W: "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/30 dark:text-emerald-300",
  L: "bg-rose-500/15 text-rose-700 hover:bg-rose-500/30 dark:text-rose-300",
  D: "bg-muted text-muted-foreground hover:bg-muted/70",
};

const OUTCOME_WORD: Record<Outcome, string> = {
  W: "beat",
  L: "lost to",
  D: "drew with",
};

/** Every matchup of the tournament and the leaderboard they add up to. Runs on the server. */
export function MatchupMatrix() {
  const { bots, leaders, cell } = buildMatrix(listGames());
  if (bots.length === 0) return null;
  const leaderOf = new Map(leaders.map((l) => [l.bot, l]));

  return (
    <section
      aria-label="Matchups and leaderboard"
      className="rounded-xl border bg-card p-4"
    >
      <h2 className="text-sm font-semibold">Who beat whom</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Read across: the row bot&apos;s result against each column bot (its
        squares first). Green is a win, red a loss. Click a cell to watch the
        game. Bots are ranked by points: 3 for a win, 1 for a draw.
      </p>
      <div className="overflow-x-auto">
        <table
          className="w-full min-w-[40rem] border-separate border-spacing-1 text-center text-xs tabular-nums"
          data-testid="matrix"
        >
          <thead>
            <tr>
              <th scope="col" className="text-left font-normal">
                #
              </th>
              <th scope="col" className="text-left font-normal">
                Bot
              </th>
              {bots.map((bot) => (
                <th key={bot} scope="col" className="font-medium">
                  {bot.replace("Bot ", "")}
                </th>
              ))}
              <th scope="col" className="font-normal">
                W-D-L
              </th>
              <th scope="col" className="font-normal">
                Pts
              </th>
            </tr>
          </thead>
          <tbody>
            {bots.map((bot) => {
              const leader = leaderOf.get(bot)!;
              return (
                <tr key={bot}>
                  <td className="text-left text-muted-foreground">
                    {leader.rank}
                  </td>
                  <th scope="row" className="text-left font-medium">
                    {bot}
                  </th>
                  {bots.map((other) => {
                    const c = bot === other ? undefined : cell(bot, other);
                    if (!c)
                      return (
                        <td
                          key={other}
                          className="rounded bg-muted/40 py-1.5 text-muted-foreground"
                        >
                          {bot === other ? "" : "–"}
                        </td>
                      );
                    const label = c.outcome
                      ? `${bot} ${OUTCOME_WORD[c.outcome]} ${other}${c.score ? ` ${c.score[0]} to ${c.score[1]}` : ""}`
                      : `${bot} against ${other}: no result yet`;
                    return (
                      <td key={other} className="p-0">
                        <Link
                          href={`/watch/${c.gameId}`}
                          aria-label={label}
                          className={`flex flex-col items-center rounded py-1 transition-colors ${
                            c.outcome
                              ? OUTCOME_STYLE[c.outcome]
                              : OUTCOME_STYLE.D
                          }`}
                        >
                          <span className="font-bold">{c.outcome ?? "?"}</span>
                          {c.score && (
                            <span className="text-[10px] opacity-80">
                              {c.score[0]}–{c.score[1]}
                            </span>
                          )}
                        </Link>
                      </td>
                    );
                  })}
                  <td>{`${leader.w}-${leader.d}-${leader.l}`}</td>
                  <td className="font-semibold">{leader.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
