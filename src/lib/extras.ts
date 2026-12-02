// src/lib/extras.ts
// Takım ve maç sayfalarındaki ek bilgiler: puan durumu, hakem, maç ön bilgisi, sosyal paylaşımlar.
// Veriler senkron script'lerinden (sync-standings, sync-match-extras, sync-social) gelir; burada yalnızca okunur.
import { prisma } from "./prisma";

export interface StandingRow {
  position: number;
  teamId: number;
  teamName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  pts: number;
  form: string | null;
  zone: string | null;
  zoneType: string | null;
}

export interface TeamStanding {
  leagueId: number;
  leagueName: string;
  groupName: string;
  rows: StandingRow[];
  team: StandingRow;
}

// Takımın güncel lig tablosu (lig yoksa kıta turnuvası tablosu); en son güncellenen
export async function loadTeamStanding(teamId: number): Promise<TeamStanding | null> {
  const own = await prisma.$queryRaw<{ seasonId: number; groupName: string; leagueId: number; leagueName: string }[]>`
    SELECT s."seasonId", s."groupName", s."leagueId", l.name AS "leagueName"
    FROM standings s JOIN leagues l ON l.id = s."leagueId"
    WHERE s."teamId" = ${teamId}
    ORDER BY (l."competitionType" = 'LEAGUE') DESC, s."updatedAt" DESC
    LIMIT 1`;
  if (!own.length) return null;
  const { seasonId, groupName, leagueId, leagueName } = own[0];
  const rows = await prisma.standing.findMany({
    where: { seasonId, groupName },
    orderBy: { position: "asc" },
    select: {
      position: true, teamId: true, teamName: true, played: true, won: true, drawn: true, lost: true,
      gf: true, ga: true, pts: true, form: true, zone: true, zoneType: true,
    },
  });
  const team = rows.find((r) => r.teamId === teamId);
  if (!team) return null;
  return { leagueId, leagueName, groupName, rows, team };
}

export interface SocialItem {
  id: number;
  type: string; // tweet, video
  url: string;
  text: string;
  title: string | null;
  thumbnail: string | null;
  account: string;
  handle: string;
  verified: boolean;
  publishedAt: Date;
}

// Aynı video birkaç kez gelebiliyor (aynı adres farklı başlıkla): adrese göre tekilleştirilir
const uniqueByUrl = (items: SocialItem[]) => [...new Map(items.map((i) => [i.url, i])).values()];

const SOCIAL_SELECT = {
  id: true, type: true, url: true, text: true, title: true, thumbnail: true, account: true, handle: true, verified: true, publishedAt: true,
} as const;

// Takımın son paylaşımları: önce kulübün kendi hesabı ve onaylı hesaplar
export async function loadTeamSocial(teamId: number, take = 6): Promise<SocialItem[]> {
  const items = await prisma.socialPost.findMany({
    where: { teamIds: { has: teamId }, type: "tweet" },
    orderBy: { publishedAt: "desc" },
    take: take * 2,
    select: SOCIAL_SELECT,
  });
  return uniqueByUrl(items).slice(0, take);
}

export async function loadMatchSocial(matchId: number): Promise<SocialItem[]> {
  const items = await prisma.socialPost.findMany({
    where: { eventIds: { has: matchId } },
    orderBy: [{ type: "desc" }, { publishedAt: "desc" }], // önce videolar
    take: 12,
    select: SOCIAL_SELECT,
  });
  return uniqueByUrl(items).slice(0, 6);
}

export interface RefereeInfo {
  id: number;
  name: string;
  country: string | null;
  matches: number | null;
  avgYellow: number | null;
  avgRed: number | null;
  avgFouls: number | null;
  avgGoals: number | null;
  careerGames: number | null;
}

export async function loadMatchExtras(matchId: number): Promise<{ referee: RefereeInfo | null; funFacts: string[] }> {
  const m = await prisma.match.findUnique({ where: { id: matchId }, select: { refereeId: true, funFacts: true } });
  if (!m) return { referee: null, funFacts: [] };
  const referee = m.refereeId
    ? await prisma.referee.findUnique({
        where: { id: m.refereeId },
        select: { id: true, name: true, country: true, matches: true, avgYellow: true, avgRed: true, avgFouls: true, avgGoals: true, careerGames: true },
      })
    : null;
  const funFacts = Array.isArray(m.funFacts) ? m.funFacts.filter((f): f is string => typeof f === "string") : [];
  return { referee, funFacts };
}
