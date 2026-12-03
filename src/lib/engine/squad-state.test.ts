import { describe, expect, it } from "vitest";
import { SquadState, teamXg, type PlayerLine } from "./squad-state";
import { elevenTotals, playerFeatures, predictPlayer, PLAYER_FEATURES, type SavedPlayerModel } from "./player-model";

const line = (playerId: number, teamId: number, o: Partial<PlayerLine> = {}): PlayerLine => ({
  playerId, teamId, position: "M", starter: true, minutes: 90, goals: 0, assists: 0, shots: 1, xg: 0.1, xa: 0.1, keyPasses: 1, rating: 7, ...o,
});

// Takım 1: 11 oyuncu (1 = golcü forvet), 12 = yedek forvet
const eleven = (striker: number, o: Partial<PlayerLine> = {}) => [
  line(striker, 1, { position: "F", goals: 1, xg: 0.8, shots: 4, ...o }),
  ...Array.from({ length: 10 }, (_, i) => line(i + 2, 1)),
];

describe("kadro durumu", () => {
  it("golcü oynamayınca ilk 11'in hücum gücü düşer", () => {
    const s = new SquadState();
    for (let k = 0; k < 25; k++) s.update(eleven(1));
    s.update([line(12, 1, { position: "F", starter: false, minutes: 20, xg: 0.05 })]);
    const usual = s.squadFeatures(1, [1, ...Array.from({ length: 10 }, (_, i) => i + 2)]);
    const without = s.squadFeatures(1, [12, ...Array.from({ length: 10 }, (_, i) => i + 2)]);
    expect(usual.known).toBe(1);
    expect(Math.abs(usual.attack)).toBeLessThan(0.05);
    expect(without.attack).toBeLessThan(-0.1); // yedek forvet mevki ortalamasına yakın sayılır
  });

  it("kadro bilinmiyorsa özellikler nötr", () => {
    const s = new SquadState();
    expect(s.squadFeatures(1, null)).toEqual({ attack: 0, rating: 0, known: 0 });
    expect(s.squadFeatures(1, [1, 2, 3])).toEqual({ attack: 0, rating: 0, known: 0 });
  });

  it("az maçta oranlar mevki ortalamasına çekilir", () => {
    const s = new SquadState();
    s.update([line(1, 1, { position: "F", goals: 3, xg: 2.5 })]);
    const r = s.rates(1);
    expect(r.goals90).toBeGreaterThan(0.32);
    expect(r.goals90).toBeLessThan(1.5);
  });

  it("takım xG'si oyuncu xG toplamı; xG eksikse null", () => {
    const ls = eleven(1);
    expect(teamXg(ls, 1)).toBeCloseTo(0.8 + 10 * 0.1, 6);
    expect(teamXg([...ls.slice(1), line(1, 1, { xg: null })], 1)).toBeNull();
  });
});

describe("oyuncu modeli", () => {
  it("takımın gol beklentisi ve oyuncunun payı arttıkça olasılık artar", () => {
    const s = new SquadState();
    for (let k = 0; k < 8; k++) s.update(eleven(1));
    const rates = [1, ...Array.from({ length: 10 }, (_, i) => i + 2)].map((id) => s.rates(id));
    const tot = elevenTotals(rates);
    // Basit model: log μ = −2.5 + 1·log λ + 0.5·log(xG payı)
    const d = PLAYER_FEATURES.length;
    const m: SavedPlayerModel = {
      trainedAt: "", trainedOn: 0, features: PLAYER_FEATURES,
      goals: { mean: new Array(d).fill(0), std: new Array(d).fill(1), weights: [-2.5, 1, 0, 0, 0, 0.5, ...new Array(d - 5).fill(0)] },
      assists: { mean: new Array(d).fill(0), std: new Array(d).fill(1), weights: [-3, ...new Array(d).fill(0)] },
    };
    const striker = predictPlayer(m, playerFeatures(rates[0], 1.5, tot));
    const mid = predictPlayer(m, playerFeatures(rates[1], 1.5, tot));
    const strikerLow = predictPlayer(m, playerFeatures(rates[0], 0.8, tot));
    expect(striker.goal).toBeGreaterThan(mid.goal);
    expect(striker.goal).toBeGreaterThan(strikerLow.goal);
    expect(striker.goalOrAssist).toBeGreaterThan(striker.goal);
  });
});
