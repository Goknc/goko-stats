// src/lib/engine/leagues.test.ts
import { describe, it, expect } from "vitest";
import { canonicalLeagueId, currentSeasonSql, seasonStartDate } from "./leagues";

describe("Lig eşleştirmesi", () => {
  it("Meksika Clausura, Apertura ile aynı lig sayılır", () => {
    expect(canonicalLeagueId(20)).toBe(19);
    expect(canonicalLeagueId(19)).toBe(19);
  });

  it("Diğer ligler değişmez", () => {
    expect(canonicalLeagueId(3)).toBe(3);
  });
});describe("seasonStartDate", () => {
  it("Temmuz ve sonrasında bu yılın 1 Temmuz'u", () => {
    expect(seasonStartDate(new Date("2026-07-01T00:00:00Z"))).toBe("2026-07-01");
    expect(seasonStartDate(new Date("2026-12-02T12:00:00Z"))).toBe("2026-07-01");
  });
  it("Temmuz öncesinde geçen yılın 1 Temmuz'u", () => {
    expect(seasonStartDate(new Date("2027-03-15T12:00:00Z"))).toBe("2026-07-01");
    expect(seasonStartDate(new Date("2026-06-30T23:00:00Z"))).toBe("2025-07-01");
  });
});

describe("currentSeasonSql", () => {
  it("milli takım turnuvalarına sezon başı sınırı koyar", () => {
    const sql = currentSeasonSql(new Date("2026-12-02T12:00:00Z"));
    expect(sql).toContain(`se."isCurrent"`);
    expect(sql).toContain(`m."eventDate" >= '2026-07-01'`);
    expect(sql).toMatch(/NOT IN \((\d+,)*27(,\d+)*\)/);
  });
});
