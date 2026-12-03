// src/lib/score-model-data.ts
// Skor ve oyuncu modelleri için bitmiş maçları okur: skor, şutlar ve (varsa) oyuncu satırları.
// Eğitim betikleri ve site aynı yükleyiciyi kullanır; böylece model sitede eğitimdekiyle aynı veriyi görür.
import { prisma } from "./prisma";
import { canonicalLeagueId } from "./engine/leagues";
import { inferStarter } from "./engine/starter";
import type { PlayedMatch } from "./engine/score-model";
import type { PlayerLine } from "./engine/squad-state";

interface LineRow {
  matchId: number;
  playerId: number;
  teamId: number;
  minutes: number;
  goals: number;
  assists: number;
  shots: number;
  xg: number | null;
  xa: number | null;
  keyPasses: number | null;
  rating: number | null;
  position: string | null;
  listed: boolean | null;
  known: boolean;
}

// Oyuncu satırları maç id'sine göre. İlk 11: kesin kadro varsa oradan, yoksa 60+ dakika oynayanlar.
export async function loadPlayerLines(from: Date, before: Date): Promise<Map<number, PlayerLine[]>> {
  const rows = await prisma.$queryRaw<LineRow[]>`
    select p."matchId", p."playerId", p."teamId", p."minutesPlayed" as minutes, p.goals, p.assists, p."shotsTotal" as shots,
           p.xg, p.xa, p."keyPasses", p.rating, pl.position,
           l."isStarter" as listed, (lk."matchId" is not null) as known
    from player_match_stats p
    join matches m on m.id = p."matchId"
    join players pl on pl.id = p."playerId"
    left join match_lineups l on l."matchId" = p."matchId" and l."playerId" = p."playerId" and l."lineupStatus" = 'CONFIRMED'
    left join (
      select distinct "matchId", "teamId" from match_lineups where "lineupStatus" = 'CONFIRMED' and "isStarter"
    ) lk on lk."matchId" = p."matchId" and lk."teamId" = p."teamId"
    where m.status = 'finished' and m."eventDate" >= ${from} and m."eventDate" < ${before}`;
  const out = new Map<number, PlayerLine[]>();
  for (const r of rows) {
    const line: PlayerLine = {
      playerId: r.playerId,
      teamId: r.teamId,
      position: r.position,
      starter: inferStarter({ lineupKnown: r.known, listedAsStarter: r.listed ?? false, minutesPlayed: r.minutes }),
      minutes: r.minutes,
      goals: r.goals,
      assists: r.assists,
      shots: r.shots,
      xg: r.xg,
      xa: r.xa,
      keyPasses: r.keyPasses,
      rating: r.rating,
    };
    const list = out.get(r.matchId);
    if (list) list.push(line);
    else out.set(r.matchId, [line]);
  }
  return out;
}

// Bitmiş maçlar tarih sırasıyla. playersFrom: oyuncu satırlarının okunacağı en eski tarih (oyuncu durumu
// azalan ağırlıklı olduğu için çok eski maçlar gerekmez; null = oyuncu verisi okunmaz).
export async function loadPlayedMatches(before: Date, playersFrom: Date | null): Promise<PlayedMatch[]> {
  const [raw, lines] = await Promise.all([
    prisma.match.findMany({
      where: { status: "finished", homeScore: { not: null }, awayScore: { not: null }, eventDate: { lt: before } },
      select: {
        id: true, leagueId: true, eventDate: true, homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true,
        teamStats: { where: { period: "FULL" }, select: { isHome: true, shotsTotal: true, shotsOnTarget: true } },
      },
      orderBy: [{ eventDate: "asc" }, { id: "asc" }],
    }),
    playersFrom ? loadPlayerLines(playersFrom, before) : Promise.resolve(new Map<number, PlayerLine[]>()),
  ]);
  return raw.map((m) => {
    const h = m.teamStats.find((s) => s.isHome);
    const a = m.teamStats.find((s) => !s.isHome);
    return {
      id: m.id, leagueId: canonicalLeagueId(m.leagueId), eventDate: m.eventDate, homeTeamId: m.homeTeamId, awayTeamId: m.awayTeamId,
      homeScore: m.homeScore!, awayScore: m.awayScore!,
      homeShots: h?.shotsTotal ?? null, awayShots: a?.shotsTotal ?? null, homeSot: h?.shotsOnTarget ?? null, awaySot: a?.shotsOnTarget ?? null,
      lines: lines.get(m.id),
    };
  });
}

// Bir maçın ilk 11'leri (oyuncu satırlarından)
export function startersOf(m: PlayedMatch): { home: number[] | null; away: number[] | null } {
  if (!m.lines?.length) return { home: null, away: null };
  const of = (teamId: number) => {
    const ids = m.lines!.filter((l) => l.teamId === teamId && l.starter).map((l) => l.playerId);
    return ids.length >= 10 ? ids : null;
  };
  return { home: of(m.homeTeamId), away: of(m.awayTeamId) };
}
