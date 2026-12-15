// src/lib/match-insights.ts
// Maç içgörüleri: ilk 11'deki oyuncuların gol / asist olasılıkları (engine/player-model), eksik oyuncuların
// takımın hücum katkısındaki payı ve gruplu yorumlar (maçın hikâyesi, model, oyuncular; engine/insight-notes).
// Takımın beklenen golü skor tahmininden gelir.
import savedPlayer from "./player-model.json";
import { prisma } from "./prisma";
import { formNote, h2hNote, modelNotes, playerFormNotes, restNote, standingNote, type Meeting, type TeamContext } from "./engine/insight-notes";
import { modelStateFor } from "./score-model-live";
import { elevenTotals, playerFeatures, predictPlayer, type SavedPlayerModel } from "./engine/player-model";
import { ANALYSIS_TTL_MS, type MatchAnalysis } from "./analysis";
import { predictMatch, type MatchPrediction } from "./prediction";
import { sharedCached } from "./shared-cache";
import { currentLocale } from "../i18n/context";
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

export interface InsightSection {
  title: string;
  items: string[];
}

export interface MatchInsights {
  home: TeamInsights;
  away: TeamInsights;
  sections: InsightSection[];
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

const pct = (x: number) => (currentLocale() === "tr" ? `%${Math.round(x * 100)}` : `${Math.round(x * 100)}%`);

const DAY = 86_400_000;

// Puan durumu, son maçlar ve dinlenme; aralarındaki son maçlar
async function loadContext(a: MatchAnalysis): Promise<{ home: TeamContext; away: TeamContext; meetings: Meeting[] }> {
  const before = a.eventDate;
  const match = await prisma.match.findUnique({ where: { id: a.matchId }, select: { leagueId: true } });
  const recent = (teamId: number) =>
    prisma.match.findMany({
      where: { status: "finished", eventDate: { lt: before }, homeScore: { not: null }, OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }] },
      orderBy: { eventDate: "desc" },
      take: 10,
      select: { homeTeamId: true, homeScore: true, awayScore: true, eventDate: true },
    });
  const [standings, homeRecent, awayRecent, meetings] = await Promise.all([
    match
      ? prisma.standing.findMany({
          where: { leagueId: match.leagueId, teamId: { in: [a.homeTeam.id, a.awayTeam.id] } },
          orderBy: { updatedAt: "desc" },
          select: { teamId: true, position: true, pts: true, played: true, seasonId: true },
        })
      : Promise.resolve([]),
    recent(a.homeTeam.id),
    recent(a.awayTeam.id),
    prisma.match.findMany({
      where: {
        status: "finished", eventDate: { lt: before }, homeScore: { not: null },
        OR: [{ homeTeamId: a.homeTeam.id, awayTeamId: a.awayTeam.id }, { homeTeamId: a.awayTeam.id, awayTeamId: a.homeTeam.id }],
      },
      orderBy: { eventDate: "desc" },
      take: 5,
      select: { homeTeamId: true, homeScore: true, awayScore: true, eventDate: true },
    }),
  ]);
  // İki takım aynı sezonun tablosunda olmalı (en son güncellenen)
  const season = standings[0]?.seasonId;
  const row = (teamId: number) => standings.find((r) => r.teamId === teamId && r.seasonId === season) ?? null;
  const ctx = (team: { id: number; name: string }, games: typeof homeRecent): TeamContext => ({
    name: team.name,
    standing: row(team.id),
    recent: games.map((g) => (g.homeTeamId === team.id ? { gf: g.homeScore!, ga: g.awayScore! } : { gf: g.awayScore!, ga: g.homeScore! })),
    restDays: games[0] ? Math.floor((before.getTime() - games[0].eventDate.getTime()) / DAY) : null,
  });
  const home = ctx(a.homeTeam, homeRecent);
  const away = ctx(a.awayTeam, awayRecent);
  if (!home.standing || !away.standing) home.standing = away.standing = null;
  return {
    home,
    away,
    meetings: meetings.map((m) => ({ homeTeamId: m.homeTeamId, homeScore: m.homeScore!, awayScore: m.awayScore!, date: m.eventDate })),
  };
}

function squadNotes(h: TeamInsights, a: TeamInsights): string[] {
  const en = currentLocale() === "en";
  const notes: string[] = [];
  for (const t of [h, a]) {
    if (t.squadAttack !== null && Math.abs(t.squadAttack) >= 6) {
      const diff = pct(Math.abs(t.squadAttack) / 100);
      notes.push(
        en
          ? `${t.name}'s starting XI is ${diff} ${t.squadAttack < 0 ? "below" : "above"} their usual line-up in attacking output.`
          : t.squadAttack < 0
            ? `${t.name} ilk 11'i, hücum katkısında alışılmış kadrosunun ${diff} altında.`
            : `${t.name} ilk 11'i, hücum katkısında alışılmış kadrosunun ${diff} üstünde.`,
      );
    }
    const [m, m2] = t.missing;
    if (m) {
      notes.push(
        en
          ? `${t.name}'s biggest absence is ${m.name} (${m.reason}), with about ${pct(m.share)} of the team's attacking output.` +
              (m2 ? ` ${m2.name} is also out (${m2.reason}).` : "")
          : `${t.name} için en büyük eksik ${m.name} (${m.reason}). Takımın hücum katkısındaki payı yaklaşık ${pct(m.share)}.` +
              (m2 ? ` Ayrıca ${m2.name} da yok (${m2.reason}).` : ""),
      );
    }
  }
  const top = [...h.scorers, ...a.scorers].sort((x, y) => y.goal - x.goal)[0];
  if (top) notes.push(`Gol atma olasılığı en yüksek oyuncu ${top.name} (${pct(top.goal)}).`);
  const topA = [...h.assisters, ...a.assisters].sort((x, y) => y.assist - x.assist)[0];
  if (topA && topA.id !== top?.id) notes.push(`Asist yapma olasılığı en yüksek oyuncu ${topA.name} (${pct(topA.assist)}).`);
  return notes;
}

export async function loadMatchInsights(a: MatchAnalysis, prediction: MatchPrediction | null): Promise<MatchInsights | null> {
  if (!prediction) return null;
  const pr = prediction.prediction;
  const withPlayers = a.playerStatsEnabled && prediction.source === "trained";
  const empty = (squad: TeamLineup, team: { id: number; name: string }): TeamInsights => ({
    teamId: team.id, name: team.name, source: squad.source, squadAttack: null, scorers: [], assisters: [], missing: [],
  });
  const [home, away, ctx] = await Promise.all([
    withPlayers ? teamInsights(a.squads.home, a.homeTeam, pr.lambdaHome, prediction.squadAttack.home, a.eventDate) : empty(a.squads.home, a.homeTeam),
    withPlayers ? teamInsights(a.squads.away, a.awayTeam, pr.lambdaAway, prediction.squadAttack.away, a.eventDate) : empty(a.squads.away, a.awayTeam),
    loadContext(a),
  ]);

  // Formdaki oyuncular: iki takımın ilk 11'i, maç analizindeki son maçlardan
  const starters = [...a.squads.home.starters, ...a.squads.away.starters];
  const forms = starters
    .map((p) => ({ p, info: a.players[p.id] }))
    .filter(({ info }) => info && info.games.length >= 3)
    .map(({ p, info }) => ({ name: p.name, goals: info.games.map((g) => g.stats.goals), assists: info.games.map((g) => g.stats.assists) }));

  const lang = currentLocale();
  const titles = lang === "en"
    ? { story: "The story", model: "What the model says", players: "Players and squads" }
    : { story: "Maçın hikâyesi", model: "Model ne diyor", players: "Oyuncular ve kadro" };
  const sections: InsightSection[] = [
    {
      title: titles.story,
      items: [standingNote(ctx.home, ctx.away, lang), formNote(ctx.home, lang), formNote(ctx.away, lang), restNote(ctx.home, ctx.away, lang),
        h2hNote(ctx.meetings, a.homeTeam.id, a.homeTeam.name, a.awayTeam.name, lang)].filter((x): x is string => !!x),
    },
    { title: titles.model, items: modelNotes(pr, a.homeTeam.name, a.awayTeam.name, lang) },
    { title: titles.players, items: [...playerFormNotes(forms, 4, lang), ...squadNotes(home, away)] },
  ].filter((x) => x.items.length > 0);

  if (!sections.length && !home.scorers.length && !away.scorers.length) return null;
  return {
    home,
    away,
    sections,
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

// Skor tahmini ve içgörüler birlikte, ortak önbellekte. Skor modeli durumu (bütün maçların baştan oynatılması) yalnızca
// sunucu belleğinde tutulabiliyor; Vercel'de her yeni sunucu örneği bunu baştan hesaplıyordu. Sonuç küçük olduğu için
// maç ve ilk 11'ler başına saklanır (kadro değişince anahtar değişir). Dil anahtara kendiliğinden eklenir (cümleler).
export function loadPredictionAndInsights(a: MatchAnalysis): Promise<{ prediction: MatchPrediction | null; insights: MatchInsights | null }> {
  const starters = startersForModel(a);
  const sig = [starters.home, starters.away].map((ids) => (ids ? ids.join(".") : "-")).join("_");
  return sharedCached(`match-model:${a.matchId}:${sig}`, ANALYSIS_TTL_MS, async () => {
    const prediction = await predictMatch(a.matchId, { starters });
    const insights = await loadMatchInsights(a, prediction).catch((e) => {
      console.error("Maç içgörüleri hesaplanamadı", e);
      return null;
    });
    return { prediction, insights };
  });
}
