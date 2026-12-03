// src/lib/engine/player-model.ts
// Oyuncu gol / asist modeli: ilk 11'de başlayan oyuncunun maçta gol atma ve asist yapma olasılığı.
// Saf fonksiyonlar; veritabanı yok. Eğitim: scripts/train-player-model.ts (model: src/lib/player-model.json).
//
// Yapı: beklenen gol = takımın beklenen golü × oyuncunun takımdaki payı × oynayacağı süre, ağırlıkları veriden
// öğrenen bir Poisson regresyonuyla. Pay, oyuncunun 90 dakika başına xG'sinin (asistte xA) ilk 11'in toplamına oranı.
// Olasılık = 1 − e^(−beklenen): en az bir gol / asist.
import { predictLambda, type PoissonModel } from "./score-model";
import type { PlayerRates } from "./squad-state";

export const PLAYER_FEATURES = [
  "takımGolBeklentisi",
  "xg90", "gol90", "şut90", "xgPayı",
  "xa90", "asist90", "kilitPas90", "xaPayı",
  "süre", "defans", "forvet", "maçSayısı",
] as const;

const lg = (x: number) => Math.log(Math.max(x, 0) + 0.01);

export interface ElevenTotals { xg90: number; xa90: number }

export function elevenTotals(rates: PlayerRates[]): ElevenTotals {
  return {
    xg90: rates.reduce((s, r) => s + r.xg90, 0),
    xa90: rates.reduce((s, r) => s + r.xa90, 0),
  };
}

export function playerFeatures(r: PlayerRates, teamLambda: number, eleven: ElevenTotals): number[] {
  return [
    Math.log(teamLambda),
    lg(r.xg90), lg(r.goals90), lg(r.shots90), lg(r.xg90 / Math.max(eleven.xg90, 0.1)),
    lg(r.xa90), lg(r.assists90), lg(r.keyPasses90), lg(r.xa90 / Math.max(eleven.xa90, 0.1)),
    Math.log(r.startMinutes / 90), r.pos === "D" ? 1 : 0, r.pos === "F" ? 1 : 0, Math.log(1 + r.apps),
  ];
}

export interface SavedPlayerModel {
  trainedAt: string;
  trainedOn: number; // oyuncu-maç satırı
  features: readonly string[];
  goals: PoissonModel;
  assists: PoissonModel;
}

export const atLeastOne = (mu: number) => 1 - Math.exp(-mu);

export function predictPlayer(m: SavedPlayerModel, x: number[]): { goal: number; assist: number; goalOrAssist: number; xGoals: number; xAssists: number } {
  const g = predictLambda(m.goals, x);
  const a = predictLambda(m.assists, x);
  return { goal: atLeastOne(g), assist: atLeastOne(a), goalOrAssist: atLeastOne(g + a), xGoals: g, xAssists: a };
}
