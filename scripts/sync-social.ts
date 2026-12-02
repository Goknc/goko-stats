// scripts/sync-social.ts
// Sosyal paylaşımlar: oyuncu verisi açık liglerin son günlerindeki maç özet videoları ve onaylı hesapların tweetleri
// (lig başına 2 istek), ayrıca bu liglerdeki takımların kendi tweetleri (takım başına 1 istek; lig filtresi yalnızca
// maça bağlı tweetleri getiriyor). 30 günden eski paylaşımlar silinir. Günlük.
// Kullanım: npx tsx scripts/sync-social.ts --days 2
import { prisma } from "../src/lib/prisma";
import { bsd, BsdQuotaError } from "../src/lib/bsd/client";
import type { BsdSocialItem } from "../src/lib/bsd/types";
import { runJob } from "./lib/run-job";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const days = Number(arg("days") ?? 2);
const DAY = 24 * 60 * 60 * 1000;

async function save(items: BsdSocialItem[]) {
  for (const p of items) {
    const data = {
      type: p.type,
      url: p.url,
      text: p.text ?? "",
      title: p.title || null,
      thumbnail: p.thumbnail || null,
      account: p.account?.name ?? "",
      handle: p.account?.handle ?? "",
      verified: !!p.account?.verified,
      publishedAt: new Date(p.published_at),
      teamIds: (p.linked?.teams ?? []).map((t) => t.id),
      eventIds: (p.linked?.events ?? []).map((e) => e.id),
    };
    await prisma.socialPost.upsert({ where: { id: p.id }, update: data, create: { id: p.id, ...data } });
  }
  return items.length;
}

runJob("social", async () => {
  const leagues = await prisma.league.findMany({ where: { isTracked: true, playerStatsEnabled: true }, select: { id: true, name: true } });
  const after = new Date(Date.now() - days * DAY).toISOString();
  let saved = 0;
  let failed = 0;
  for (const league of leagues) {
    for (const type of ["tweet", "video"] as const) {
      try {
        const page = await bsd.social({
          league_id: league.id,
          type,
          published_after: after,
          limit: 200,
          ...(type === "tweet" ? { account_verified: true } : {}),
        });
        saved += await save(page.results);
      } catch (e) {
        if (e instanceof BsdQuotaError) throw e;
        failed++;
        console.warn(`${league.name} ${type} atlandı: ${e instanceof Error ? e.message : e}`);
      }
    }
  }
  // Takımların kendi tweetleri: oyuncu verisi açık liglerde bu sezon oynayan takımlar
  const teams = await prisma.$queryRaw<{ id: number }[]>`
    SELECT DISTINCT t.id FROM teams t
    WHERE EXISTS (
      SELECT 1 FROM matches m JOIN leagues l ON l.id = m."leagueId" JOIN seasons se ON se.id = m."seasonId"
      WHERE se."isCurrent" AND l."playerStatsEnabled" AND l."competitionType" = 'LEAGUE'
        AND (m."homeTeamId" = t.id OR m."awayTeamId" = t.id))`;
  for (const { id } of teams) {
    try {
      saved += await save((await bsd.teamSocial(id, { type: "tweet", published_after: after, limit: 20 })).results);
    } catch (e) {
      if (e instanceof BsdQuotaError) throw e;
      failed++;
      console.warn(`Takım ${id} tweetleri atlandı: ${e instanceof Error ? e.message : e}`);
    }
  }

  const removed = await prisma.socialPost.deleteMany({ where: { publishedAt: { lt: new Date(Date.now() - 30 * DAY) } } });
  console.log(`Sonuç: ${saved} paylaşım kaydedildi, ${removed.count} eski paylaşım silindi, ${failed} istek atlandı`);
});
