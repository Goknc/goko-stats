// src/lib/match-insights.ts
// Maç içgörüleri: ilk 11'deki oyuncuların gol / asist olasılıkları (engine/player-model), eksik oyuncuların
// takımın hücum katkısındaki payı ve kısa yorumlar. Takımın beklenen golü skor tahmininden gelir.
import savedPlayer from "./player-model.json";
import { modelStateFor } from "./score-model-live";
import { elevenTotals, playerFeatures, predictPlayer, type SavedPlayerModel } from "./engine/player-model";
import type { MatchAnalysis } from "./analysis";
import type { MatchPrediction } from "./prediction";
import type { LineupSource, TeamLineup } from "./lineup";

const model = savedPlayer as unknown as SavedPlayerModel;
const MIN_APPS = 3; // daha az maçı olan oyuncu için tahmin gösterilmez
const MISSING_SHARE = 0.08; // eksik oyuncu, ilk 11 hücum katkısının en az bu kadarıysa yazılır

export interface PlayerPick {
  id: number;
  name: string;
  position: string | null;
  goal: number; // en az bir gol olasılığı
  assist: number;
  goalOrAssist: number;
}

export interface MissingImpact {
  id: number;
  name: string;
  reason: string;
  share: number; // hücum katkısındaki payı (xG + xA)
  goals90: number;
}

export interface TeamInsights {
  teamId: number;
  name: string;
  source: LineupSource;
  scorers: PlayerPick[];
  assisters: PlayerPick[];
  missing: MissingImpact[];
  squadAttack: number | null; // ilk 11'in hücum gücü, alışılmış kadroya göre yüzde fark
}

export interface MatchInsights {
  home: TeamInsights;
  away: TeamInsights;
  notes: string[];
  confirmed: boolean; // iki kadro da kesin mi
}

const SHOWN = 5;

async function teamInsights(
  squad: TeamLineup,
  team: { id: number; name: string },
  lambda: number,
  squadAttack: number | null,
  date: Date,
): Promise<TeamInsights> {
  const state = await modelStateFor(date);
  const base = { teamId: team.id, name: team.name, source: squad.source, squadAttack };
  if (squad.source === "NONE" || squad.starters.length < 10) return { ...base, scorers: [], assisters: [], missing: [] };

  const starters = squad.starters;
  const rates = starters.map((p) => state.squad.rates(p.id, p.position));
  const eleven = elevenTotals(rates);
  const picks: PlayerPick[] = [];
  starters.forEach((p, i) => {
    const r = rates[i];
    if (r.pos === "G" || r.apps < MIN_APPS || !state.squad.has(p.id)) return;
    const pr = predictPlayer(model, playerFeatures(r, lambda, eleven));
    picks.push({ id: p.id, name: p.name, position: p.position, goal: pr.goal, assist: pr.assist, goalOrAssist: pr.goalOrAssist });
  });

  // Eksik oyuncular: ilk 11'in hücum katkısına eklense ne kadarını oluştururdu
  const elevenAttack = rates.reduce((s, r) => s + r.attack90, 0);
  const missing: MissingImpact[] = squad.missing
    .filter((m) => state.squad.has(m.id))
    .map((m) => {
      const r = state.squad.rates(m.id);
      return { r, impact: { id: m.id, name: m.name, reason: m.reason, share: r.attack90 / (elevenAttack + r.attack90), goals90: r.goals90 } };
    })
    .filter(({ r, impact }) => r.apps >= MIN_APPS && impact.share >= MISSING_SHARE)
    .map(({ impact }) => impact)
    .sort((x, y) => y.share - x.share);

  return {
    ...base,
    scorers: [...picks].sort((x, y) => y.goal - x.goal).slice(0, SHOWN),
    assisters: [...picks].sort((x, y) => y.assist - x.assist).slice(0, SHOWN),
    missing,
  };
}

const pct = (x: number) => `%${Math.round(x * 100)}`;

function buildNotes(h: TeamInsights, a: TeamInsights, p: MatchPrediction): string[] {
  const notes: string[] = [];
  for (const t of [h, a]) {
    if (t.squadAttack !== null && Math.abs(t.squadAttack) >= 6) {
      notes.push(
        t.squadAttack < 0
          ? `${t.name} ilk 11'i, hücum katkısında alışılmış kadrosunun %${-t.squadAttack} altında.`
          : `${t.name} ilk 11'i, hücum katkısında alışılmış kadrosunun %${t.squadAttack} üstünde.`,
      );
    }
    const m = t.missing[0];
    if (m) notes.push(`${t.name} için en büyük eksik ${m.name}: ilk 11'in hücum katkısının yaklaşık ${pct(m.share)}'i (${m.reason}).`);
  }
  const top = [...h.scorers, ...a.scorers].sort((x, y) => y.goal - x.goal)[0];
  if (top) notes.push(`Gol atma olasılığı en yüksek oyuncu ${top.name} (${pct(top.goal)}).`);
  const pr = p.prediction;
  const fav = pr.homeWin > pr.awayWin ? h.name : a.name;
  const favP = Math.max(pr.homeWin, pr.awayWin);
  if (favP >= 0.55) notes.push(`Model ${fav} tarafını açık favori görüyor (${pct(favP)}).`);
  else if (Math.abs(pr.homeWin - pr.awayWin) < 0.08) notes.push(`Model iki takımı birbirine yakın görüyor; beraberlik olasılığı ${pct(pr.draw)}.`);
  if (pr.over25 >= 0.6) notes.push(`Gollü bir maç bekleniyor: 3+ gol olasılığı ${pct(pr.over25)}.`);
  else if (pr.over25 <= 0.4) notes.push(`Az gollü bir maç bekleniyor: en fazla 2 gol olasılığı ${pct(1 - pr.over25)}.`);
  return notes;
}

export async function loadMatchInsights(a: MatchAnalysis, prediction: MatchPrediction | null): Promise<MatchInsights | null> {
  if (!a.playerStatsEnabled || !prediction || prediction.source !== "trained") return null;
  const pr = prediction.prediction;
  const [home, away] = await Promise.all([
    teamInsights(a.squads.home, a.homeTeam, pr.lambdaHome, prediction.squadAttack.home, a.eventDate),
    teamInsights(a.squads.away, a.awayTeam, pr.lambdaAway, prediction.squadAttack.away, a.eventDate),
  ]);
  if (!home.scorers.length && !away.scorers.length) return null;
  return {
    home,
    away,
    notes: buildNotes(home, away, prediction),
    confirmed: home.source === "CONFIRMED" && away.source === "CONFIRMED",
  };
}

// Skor modeline verilecek ilk 11'ler: kesin kadro, BSD tahmini ya da önceki maçın ilk 11'i. Bizim tahminimiz (en çok
// başlayanlar) rotasyonu yok saydığı için kadroyu olduğundan güçlü gösterir; model gerçek ilk 11'lerle eğitildi, verilmez.
const MODEL_SOURCES: LineupSource[] = ["CONFIRMED", "PREDICTED", "PREVIOUS"];
export function startersForModel(a: MatchAnalysis): { home: number[] | null; away: number[] | null } {
  const ids = (s: TeamLineup) => (!MODEL_SOURCES.includes(s.source) || s.starters.length < 10 ? null : s.starters.map((p) => p.id));
  return { home: ids(a.squads.home), away: ids(a.squads.away) };
}
