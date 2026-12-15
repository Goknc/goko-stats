import { describe, expect, it } from "vitest";
import { lineResult, type SeriesValues } from "./line-series";

const row = (gf: number | null, ga: number | null, corners: number | null = null): SeriesValues => ({
  goalsFor: gf, goalsAgainst: ga, htFor: null, htAgainst: null, corners, cards: null,
});

describe("Sayaçlı kart", () => {
  const rows = [row(2, 1, 11), row(0, 0, 8), row(3, 2, null), row(1, 1, 12), row(null, null, 9)];

  it("Toplam gol en az N: veri olmayan maç sayılmaz", () => {
    const r = lineResult(rows, "goals", 3, "over", 5);
    expect(r.outcomes).toEqual([true, false, true, false, null]);
    expect(r.hits).toBe(2);
    expect(r.total).toBe(4);
    expect(r.rate).toBe(0.5);
  });

  it("En fazla N ve maç sayısı", () => {
    const r = lineResult(rows, "goals", 2, "under", 2);
    expect(r.outcomes).toEqual([false, true]);
    expect(r.lowSample).toBe(false);
    expect(lineResult(rows, "goals", 2, "under", 10).lowSample).toBe(true);
  });

  it("Takımın golü ve korner", () => {
    expect(lineResult(rows, "teamGoals", 2, "over", 5).hits).toBe(2);
    expect(lineResult(rows, "corners", 10, "over", 5).outcomes).toEqual([true, false, null, true, false]);
  });
});
