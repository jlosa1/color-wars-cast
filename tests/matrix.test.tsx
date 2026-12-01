import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { buildMatrix, MatchupMatrix } from "@/components/matchup-matrix";
import { listGames } from "@/lib/cast/game";
import type { GameSummary } from "@/lib/cast/types";

const game = (
  id: string,
  red: string,
  blue: string,
  winner: GameSummary["winner"],
  territory: GameSummary["territory"] = { red: 100, blue: 80 },
): GameSummary => ({ id, red, blue, winner, reason: null, territory });

describe("buildMatrix", () => {
  const games = [
    game("g1", "Bot 1", "Bot 2", "red", { red: 120, blue: 90 }),
    game("g2", "Bot 3", "Bot 1", "blue", { red: 70, blue: 110 }),
    game("g3", "Bot 2", "Bot 3", "draw", { red: 95, blue: 95 }),
  ];

  it("reads each game from both bots' side", () => {
    const m = buildMatrix(games);
    expect(m.cell("Bot 1", "Bot 2")).toEqual({
      gameId: "g1",
      outcome: "W",
      score: [120, 90],
    });
    expect(m.cell("Bot 2", "Bot 1")).toEqual({
      gameId: "g1",
      outcome: "L",
      score: [90, 120],
    });
    // Bot 1 was blue in g2: its squares come first.
    expect(m.cell("Bot 1", "Bot 3")).toEqual({
      gameId: "g2",
      outcome: "W",
      score: [110, 70],
    });
    expect(m.cell("Bot 2", "Bot 3")?.outcome).toBe("D");
    expect(m.cell("Bot 1", "Bot 1")).toBeUndefined();
  });

  it("ranks the leaderboard by points: 3 for a win, 1 for a draw", () => {
    const { leaders } = buildMatrix(games);
    expect(
      leaders.map((l) => [l.bot, l.rank, l.w, l.d, l.l, l.points]),
    ).toEqual([
      ["Bot 1", 1, 2, 0, 0, 6],
      ["Bot 2", 2, 0, 1, 1, 1],
      ["Bot 3", 3, 0, 1, 1, 1],
    ]);
  });
});

describe("MatchupMatrix", () => {
  it("shows all 45 games as a 10 by 10 grid, each cell linking to its replay", () => {
    render(<MatchupMatrix />);
    const table = screen.getByTestId("matrix");
    expect(table.querySelectorAll("tbody tr")).toHaveLength(10);
    // 45 games, each shown from both bots' side.
    const links = within(table).getAllByRole("link");
    expect(links).toHaveLength(90);
    for (const link of links)
      expect(link.getAttribute("href")).toMatch(/^\/watch\/[\w-]+$/);
    const ids = new Set(links.map((l) => l.getAttribute("href")));
    expect(ids.size).toBe(listGames().length);
  });

  it("marks wins and losses and gives every bot a rank and points", () => {
    render(<MatchupMatrix />);
    const table = screen.getByTestId("matrix");
    const labels = within(table)
      .getAllByRole("link")
      .map((l) => l.getAttribute("aria-label") ?? "");
    expect(labels.some((t) => / beat /.test(t))).toBe(true);
    expect(labels.some((t) => / lost to /.test(t))).toBe(true);
    const ranks = [...table.querySelectorAll("tbody tr")].map(
      (tr) => tr.querySelector("td")?.textContent,
    );
    expect(ranks).toEqual(Array.from({ length: 10 }, (_, i) => String(i + 1)));
  });
});
