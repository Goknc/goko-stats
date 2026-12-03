// Site haritaları: /sitemap/pages.xml, /sitemap/teams.xml, /sitemap/players.xml, /sitemap/matches.xml (robots.ts listeler).
// Takımlar: takip edilen liglerde son ~13 ayda maçı olanlar · Oyuncular: son bir yılda oynayanlar ·
// Maçlar: takip edilen liglerde son 60 gün ve önümüzdeki 14 gün.
import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { absoluteUrl, SITEMAP_IDS } from "@/lib/site";

export const dynamic = "force-dynamic";

const DAY = 86_400_000;

export async function generateSitemaps() {
  return SITEMAP_IDS.map((id) => ({ id }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const id = await props.id;
  const now = Date.now();

  if (id === "pages") {
    return [
      { url: absoluteUrl("/"), changeFrequency: "hourly", priority: 1 },
      { url: absoluteUrl("/trends"), changeFrequency: "hourly", priority: 0.9 },
      { url: absoluteUrl("/kings"), changeFrequency: "daily", priority: 0.8 },
      { url: absoluteUrl("/compare"), changeFrequency: "weekly", priority: 0.6 },
      { url: absoluteUrl("/compare/players"), changeFrequency: "weekly", priority: 0.6 },
    ];
  }

  if (id === "teams") {
    const rows = await prisma.$queryRaw<{ id: number; last: Date }[]>`
      select t.id, max(x.d) as last from (
        select m."homeTeamId" as team, m."eventDate" as d from matches m join leagues l on l.id = m."leagueId"
          where l."isTracked" and m."eventDate" > ${new Date(now - 400 * DAY)} and m."eventDate" < ${new Date(now + DAY)}
        union all
        select m."awayTeamId", m."eventDate" from matches m join leagues l on l.id = m."leagueId"
          where l."isTracked" and m."eventDate" > ${new Date(now - 400 * DAY)} and m."eventDate" < ${new Date(now + DAY)}
      ) x join teams t on t.id = x.team group by t.id`;
    return rows.map((r) => ({ url: absoluteUrl(`/teams/${r.id}`), lastModified: r.last, changeFrequency: "daily", priority: 0.7 }));
  }

  if (id === "players") {
    const rows = await prisma.$queryRaw<{ id: number; last: Date }[]>`
      select p."playerId" as id, max(m."eventDate") as last from player_match_stats p join matches m on m.id = p."matchId"
      where m."eventDate" > ${new Date(now - 365 * DAY)} and p."minutesPlayed" > 0 group by p."playerId"`;
    return rows.map((r) => ({ url: absoluteUrl(`/players/${r.id}`), lastModified: r.last, changeFrequency: "weekly", priority: 0.5 }));
  }

  if (id === "matches") {
    const rows = await prisma.match.findMany({
      where: { league: { isTracked: true }, eventDate: { gte: new Date(now - 60 * DAY), lte: new Date(now + 14 * DAY) } },
      select: { id: true, updatedAt: true, eventDate: true },
    });
    return rows.map((m) => ({
      url: absoluteUrl(`/matches/${m.id}`),
      lastModified: m.updatedAt,
      changeFrequency: m.eventDate.getTime() > now - DAY ? "hourly" : "monthly",
      priority: m.eventDate.getTime() > now - 2 * DAY ? 0.8 : 0.4,
    }));
  }

  return [];
}
