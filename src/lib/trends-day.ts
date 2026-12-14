// src/lib/trends-day.ts
// Günün trendleri sayfasının verisi: seçilen tarihteki bütün maçlarda öne çıkan takım ve oyuncu trendleri.
//
// Hız: hafta sonları 200'ü aşkın maç var ve her maçın tam analizi ~170 KB. Sayfa her istekte bunların hepsini
// ortak önbellekten okuyup (ya da baştan hesaplayıp) çoğunu atıyordu. Burada günün sonucu bir kez hesaplanır,
// yalnızca sayfanın gösterdiği alanlarla (kutucuklarda uzun açıklama yok) tek bir ortak önbellek kaydında tutulur
// (en yoğun gün ~0,6 MB, %50 eşikte ~1,5 MB; Vercel'in kayıt sınırı 2 MB). Süresi dolunca eskisi gösterilir, yenisi arka planda hesaplanır.
//
// Metinler (trend adı, "Kazandı", "evinde") burada üretilmez: sayfa seçili dile göre yazar, önbellek iki dilde ortak.
import { prisma } from "./prisma";
import { listable } from "./match-filters";
import { analyzeMatch, type AnalysisOptions, type RateSummary, type StripRow } from "./analysis";
import { dayRange } from "./dates";
import { pickStrength, type TrendSide } from "./engine/side";
import { sharedCached } from "./shared-cache";

export interface DayLine {
  hits: number;
  total: number;
  rate: number | null;
  evidence: StripRow[];
}

interface PickBase {
  code: string;
  matchId: number;
  time: Date;
  league: string;
  home: { id: number; name: string };
  away: { id: number; name: string };
  rate: number; // sıralama: maç trendinde zayıf halka, tek takıma bakan trendde o takımın oranı
  sample: number; // eşit yüzdede çok maçlı olan önde
}

export interface TeamDayPick extends PickBase {
  kind: "team";
  side: TrendSide | null;
  line: number | null;
  homeLine: DayLine;
  awayLine: DayLine;
}

export interface PlayerDayPick extends PickBase {
  kind: "player";
  playerId: number;
  playerName: string;
  teamName: string;
  summary: DayLine;
}

export type DayPick = TeamDayPick | PlayerDayPick;

export interface TrendsDay {
  matchCount: number; // takip edilen turnuvalarda o günkü maç sayısı
  analyzed: number; // analizi çıkan maç sayısı
  picks: DayPick[];
  // Kutucuklardaki rakiplerin adları (her kutucukta tekrarlanmasın diye bir kez); sayfa kutucuklara geri yazar
  teams: Record<number, string>;
}

// Günün sonucu bu süre taze sayılır; sonra eskisi gösterilirken arka planda yenilenir
const TRENDS_DAY_TTL_MS = 15 * 60 * 1000;

function compactor(teams: Record<number, string>) {
  return (s: RateSummary): DayLine => ({
    hits: s.hits,
    total: s.total,
    rate: s.rate,
    evidence: s.evidence.map((e) => {
      if (e.opponentId !== undefined && e.opponentName) teams[e.opponentId] = e.opponentName;
      return {
        matchId: e.matchId,
        outcome: e.outcome,
        ...(e.value !== undefined && e.value !== null ? { value: e.value } : {}),
        opponentId: e.opponentId,
        score: e.score,
      };
    }),
  });
}

// Önbellekten gelen kutucuklara rakip adlarını geri yazar
export const withOpponentNames = (line: DayLine, teams: Record<number, string>): DayLine => ({
  ...line,
  evidence: line.evidence.map((e) => (e.opponentId !== undefined ? { ...e, opponentName: teams[e.opponentId] } : e)),
});

async function computeTrendsDay(date: string, options: AnalysisOptions): Promise<TrendsDay> {
  const { start, end } = dayRange(date);
  const matches = await prisma.match.findMany({
    where: { eventDate: { gte: start, lt: end }, league: { isTracked: true }, ...listable },
    select: { id: true },
  });
  const analyses = (await Promise.all(matches.map((m) => analyzeMatch(m.id, options)))).filter((a) => a !== null);

  const picks: DayPick[] = [];
  const teams: Record<number, string> = {};
  const compact = compactor(teams);
  for (const a of analyses) {
    const base = { matchId: a.matchId, time: a.eventDate, league: a.leagueName, home: a.homeTeam, away: a.awayTeam };
    for (const t of a.teamTrends.filter((t) => t.recommended)) {
      const strength = pickStrength(t.side, t.home, t.away);
      picks.push({
        ...base,
        kind: "team",
        code: t.code,
        side: t.side,
        line: t.line,
        homeLine: compact(t.home),
        awayLine: compact(t.away),
        rate: strength.rate ?? 0,
        sample: strength.total,
      });
    }
    for (const p of a.playerTrends.filter((p) => p.recommended)) {
      picks.push({
        ...base,
        kind: "player",
        code: p.code,
        playerId: p.playerId,
        playerName: p.playerName,
        teamName: p.teamId === a.homeTeam.id ? a.homeTeam.name : a.awayTeam.name,
        summary: compact(p.summary),
        rate: p.summary.rate ?? 0,
        sample: p.summary.total,
      });
    }
  }
  return { matchCount: matches.length, analyzed: analyses.length, picks, teams };
}

export function loadTrendsDay(date: string, options: AnalysisOptions = {}): Promise<TrendsDay> {
  const key = [date, options.maxMatches ?? "", options.teamMode ?? "", options.playerMode ?? "", options.threshold ?? ""].join(":");
  return sharedCached(`trends-day:${key}`, TRENDS_DAY_TTL_MS, () => computeTrendsDay(date, options));
}
