// src/lib/team-page.ts
// Takım sayfasının verisi: takımın son maçları (detay satırlarıyla), ligi ve oyuncu tablosu.
// Hesaplar motorda (engine/team-metrics, engine/player-grid).
import { prisma } from "./prisma";
import { canonicalLeagueId, isNationalTeamLeague, NATIONAL_TEAM_LEAGUES, seasonStartDate } from "./engine/leagues";
import type { TeamMatch, PeriodStat } from "./engine/team-metrics";
import { playerGrid, PLAYER_GRID_STATS, type GridStat, type GridRow } from "./engine/player-grid";

// Filtrelerden önce bakılan maç sayısı (son 40 / bu sezon + filtrelerle elenenler için pay)
const HISTORY = 100;

// Ligde verisi güvenilir olmayan oyuncu istatistikleri: Liga Portugal, Ligue 1, Eredivisie, MLS'te top kapma; Süper Lig'de sarı kart
const PLAYER_STAT_EXCLUSIONS: Partial<Record<GridStat, number[]>> = { tackles: [2, 6, 10, 18], yellowCards: [11] };

export type TeamPageMatch = TeamMatch & { hasPlayerData: boolean };

export interface TeamInfo {
  shortName: string | null;
  country: string | null;
  venueName: string | null;
  venueCity: string | null;
  venueCapacity: number | null;
  venueBuiltYear: number | null;
  managerName: string | null;
  managerFormation: string | null;
  managerProfile: string | null;
}

// Kadro özeti: oyuncu profillerinden (currentTeamId), haftalık güncellenir
export interface SquadSummary {
  players: number;
  valueEur: number | null; // toplam piyasa değeri
  avgAge: number | null;
  foreigners: number | null; // uyruğu kulübün ülkesinden farklı olanlar (ülke biliniyorsa)
}

export interface TeamPageData {
  team: { id: number; name: string };
  info: TeamInfo;
  squad: SquadSummary;
  league: { id: number; name: string; playerStatsEnabled: boolean } | null;
  matches: TeamPageMatch[]; // bitmiş, en yeniden eskiye
  playerStats: { key: GridStat; label: string }[]; // bu ligde açık oyuncu istatistikleri
}

export async function loadTeamPage(teamId: number): Promise<TeamPageData | null> {
  if (!Number.isInteger(teamId)) return null;
  const row = await prisma.team.findUnique({
    where: { id: teamId },
    select: {
      id: true, name: true, shortName: true, country: true, venueName: true, venueCity: true, venueCapacity: true,
      venueBuiltYear: true, managerName: true, managerFormation: true, managerProfile: true,
    },
  });
  if (!row) return null;
  const { id, name, ...info } = row;
  const team = { id, name };

  const rows = await prisma.match.findMany({
    where: { status: "finished", OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }] },
    orderBy: { eventDate: "desc" },
    take: HISTORY,
    include: {
      league: { select: { id: true, name: true, competitionType: true, playerStatsEnabled: true } },
      season: { select: { isCurrent: true } },
      homeTeam: { select: { name: true } },
      awayTeam: { select: { name: true } },
      teamStats: {
        select: {
          teamId: true, period: true, corners: true, yellowCards: true, redCards: true, shotsTotal: true, shotsOnTarget: true, fouls: true,
          offsides: true, possession: true, xg: true, bigChances: true, saves: true, passes: true, tackles: true, throwIns: true, goalKicks: true,
        },
      },
      // İkinci sarıdan atılanlar (kart sayımı için, bkz. engine/totals)
      playerStats: { where: { yellowCards: { gte: 2 }, redCards: { gt: 0 } }, select: { teamId: true } },
      _count: { select: { playerStats: true } },
    },
  });

  // Güncel sezon: ligin BSD'deki şu anki sezonu; milli takım maçlarında yalnızca kulüp sezonunun başından beri
  // (krallıkla aynı kural, bkz. engine/leagues currentSeasonSql)
  const seasonStart = new Date(seasonStartDate());
  const matches: TeamPageMatch[] = rows.map((r) => ({
    id: r.id,
    eventDate: r.eventDate,
    competition: r.league.name,
    competitionType: r.league.competitionType,
    leagueId: r.league.id,
    currentSeason: !!r.season?.isCurrent && (!isNationalTeamLeague(r.league.id) || r.eventDate >= seasonStart),
    homeTeamId: r.homeTeamId,
    awayTeamId: r.awayTeamId,
    homeName: r.homeTeam.name,
    awayName: r.awayTeam.name,
    homeScore: r.homeScore,
    awayScore: r.awayScore,
    homeScoreHt: r.homeScoreHt,
    awayScoreHt: r.awayScoreHt,
    stats: r.teamStats.map(
      (s): PeriodStat => ({
        ...s,
        secondYellows: s.period === "FULL" ? r.playerStats.filter((p) => p.teamId === s.teamId).length : 0,
      }),
    ),
    hasPlayerData: r.league.playerStatsEnabled && r._count.playerStats > 0,
  }));

  // Takımın ligi: en son oynadığı lig maçının ligi
  const leagueRow = rows.find((r) => r.league.competitionType === "LEAGUE")?.league ?? null;
  const league = leagueRow ? { id: leagueRow.id, name: leagueRow.name, playerStatsEnabled: leagueRow.playerStatsEnabled } : null;

  // Ligde verisi güvenilir olmayan oyuncu istatistikleri (örn. MLS'te top kapma) seçeneklerde görünmez
  let playerStats: TeamPageData["playerStats"] = [];
  if (league?.playerStatsEnabled) {
    const leagueIds = [league.id, canonicalLeagueId(league.id)];
    playerStats = PLAYER_GRID_STATS.filter((s) => !(PLAYER_STAT_EXCLUSIONS[s.key] ?? []).some((id) => leagueIds.includes(id))).map((s) => ({
      key: s.key,
      label: s.label,
    }));
  }

  const squad = await squadSummary(teamId, info.country);
  return { team, info, squad, league, matches, playerStats };
}

async function squadSummary(teamId: number, country: string | null): Promise<SquadSummary> {
  const [r] = await prisma.$queryRaw<{ players: number; value: number | null; age: number | null; foreigners: number }[]>`
    SELECT COUNT(*)::int AS players,
           SUM("marketValueEur")::float8 AS value,
           AVG(EXTRACT(EPOCH FROM age(now(), "dateOfBirth")) / 31557600)::float8 AS age,
           COUNT(*) FILTER (WHERE nationality IS NOT NULL AND nationality <> ${country ?? ""})::int AS foreigners
    FROM players WHERE "currentTeamId" = ${teamId}`;
  return {
    players: r?.players ?? 0,
    valueEur: r?.value ?? null,
    avgAge: r?.age ?? null,
    foreigners: country ? (r?.foreigners ?? 0) : null,
  };
}

// Seçilen maçlarda takımın oyuncuları ve seçilen istatistik
export async function loadPlayerGrid(teamId: number, matchIds: number[], stat: GridStat): Promise<GridRow[]> {
  if (!matchIds.length) return [];
  const [stats, lineups] = await Promise.all([
    prisma.playerMatchStat.findMany({
      where: { teamId, matchId: { in: matchIds } },
      include: { player: { select: { name: true } } },
    }),
    prisma.matchLineup.findMany({
      where: { teamId, matchId: { in: matchIds } },
      select: { matchId: true, playerId: true, isStarter: true, player: { select: { name: true } } },
    }),
  ]);
  // Takımdan ayrılanlar listelenmez: oyuncunun son kulüp maçı başka takımda ise (örn. transfer).
  // Milli maçlar sayılmaz, yoksa milli aradan sonra oyuncu kulübünden ayrılmış görünür.
  const playerIds = [...new Set([...stats.map((s) => s.playerId), ...lineups.map((l) => l.playerId)])];
  const latest = await prisma.playerMatchStat.findMany({
    where: { playerId: { in: playerIds }, match: { status: "finished", leagueId: { notIn: [...NATIONAL_TEAM_LEAGUES] } } },
    orderBy: { match: { eventDate: "desc" } },
    distinct: ["playerId"],
    select: { playerId: true, teamId: true },
  });
  const left = new Set(latest.filter((l) => l.teamId !== teamId).map((l) => l.playerId));

  return playerGrid(
    matchIds,
    stats.filter((s) => !left.has(s.playerId)).map((s) => ({ matchId: s.matchId, playerId: s.playerId, name: s.player.name, minutesPlayed: s.minutesPlayed, value: s[stat] })),
    lineups.filter((l) => !left.has(l.playerId)).map((l) => ({ matchId: l.matchId, playerId: l.playerId, isStarter: l.isStarter, name: l.player.name })),
  );
}
