import { describe, expect, it } from "vitest";
import { formNote, h2hNote, playerFormNotes, restNote, standingNote, type TeamContext } from "./insight-notes";

const team = (name: string, recent: [number, number][], o: Partial<TeamContext> = {}): TeamContext => ({
  name, standing: null, restDays: null, recent: recent.map(([gf, ga]) => ({ gf, ga })), ...o,
});

describe("içgörü cümleleri", () => {
  it("form: sıfır olan sonuç yazılmaz, seri eklenir", () => {
    const t = team("A", [[2, 0], [1, 0], [3, 0], [1, 1], [0, 2], [2, 1]]);
    expect(formNote(t)).toBe("A son 5 maçında 3 galibiyet, 1 beraberlik, 1 mağlubiyet aldı. 7 gol attı, 3 gol yedi. Üst üste 3 maçtır kazanıyor. Son 3 maçında gol yemedi.");
    expect(formNote(team("B", [[1, 0], [2, 1], [1, 0], [3, 2], [1, 0]]))).toMatch(/hepsini kazandı/);
  });

  it("puan durumu ve dinlenme", () => {
    const h = team("A", [], { standing: { position: 1, pts: 30, played: 12 }, restDays: 3 });
    const a = team("B", [], { standing: { position: 5, pts: 22, played: 12 }, restDays: 7 });
    expect(standingNote(h, a)).toMatch(/A 8 puan önde/);
    expect(restNote(h, a)).toMatch(/^A son maçından bu yana yalnızca 3 gün/);
  });

  it("aralarındaki maçlar", () => {
    const d = new Date("2026-03-01T15:00:00Z");
    const all = [1, 2, 3].map(() => ({ homeTeamId: 1, homeScore: 2, awayScore: 0, date: d }));
    expect(h2hNote(all, 1, "A", "B")).toMatch(/^Aralarındaki son 3 maçın hepsini A kazandı/);
    expect(h2hNote([], 1, "A", "B")).toBeNull();
  });

  it("formdaki oyuncular", () => {
    const notes = playerFormNotes([
      { name: "Golcü", goals: [1, 1, 1, 0, 0], assists: [0, 0, 0, 0, 0] },
      { name: "Sakin", goals: [0, 0, 0, 0, 0], assists: [0, 1, 0, 0, 0] },
    ]);
    expect(notes).toEqual(["Golcü son 3 maçının hepsinde gol attı."]);
  });
});
