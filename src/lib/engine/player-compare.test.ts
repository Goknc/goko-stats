import { describe, expect, it } from "vitest";
import { comparePlayers, leader, scoreboard } from "./player-compare";
import type { StatGame } from "./player-extras";

const game = (goals: number, fouls: number, minutes = 90): StatGame => ({
  started: true,
  minutes,
  stats: { goals, assists: 0, shotsOnTarget: goals, shotsTotal: goals + 2, tackles: 1, fouls, yellowCards: 0 },
  extras: null,
});

describe("oyuncu karşılaştırma", () => {
  it("90 dakikada değerler ve önde olan taraf (faulde düşük olan önde)", () => {
    const a = [game(1, 1), game(1, 1)];
    const b = [game(0, 3), game(1, 3)];
    const groups = comparePlayers(a, b);
    const row = (label: string) => groups.flatMap((g) => g.rows).find((r) => r.label === label)!;
    expect(row("Gol").a).toBe(2);
    expect(leader(row("Gol"))).toBe("a");
    expect(leader(row("Yaptığı faul"))).toBe("a");
    expect(leader(row("Maç"))).toBeNull(); // bilgi satırı
    expect(scoreboard(groups).a).toBeGreaterThan(scoreboard(groups).b);
  });

  it("verisi olmayan detay satırları gizlenir, az denemede oran gösterilmez", () => {
    const groups = comparePlayers([game(1, 0)], [game(0, 0)]);
    const labels = groups.flatMap((g) => g.rows.map((r) => r.label));
    expect(labels.includes("Beklenen gol (xG)")).toBe(false);
    expect(labels.includes("Pas isabeti")).toBe(false);
  });
});
