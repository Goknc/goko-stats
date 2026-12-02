// scripts/sync-match-extras.ts
// Yaklaşan maçların ön bilgisi (BSD metadata: ilginç bilgiler) ve hakemleri (kart ortalamaları).
// Ön bilgi: oyuncu verisi açık liglerde önümüzdeki N saatin maçları, 12 saatte bir yenilenir (maç başına 1 istek).
// Hakem: bu maçların hakemleri, 7 günde bir yenilenir (hakem başına 1 istek). Günlük.
// Kullanım: npx tsx scripts/sync-match-extras.ts --hours 48
import { prisma } from "../src/lib/prisma";
import { bsd, BsdQuotaError } from "../src/lib/bsd/client";
import { Prisma } from "../src/generated/prisma/client";
import { runJob } from "./lib/run-job";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const hours = Number(arg("hours") ?? 48);
const HOUR = 60 * 60 * 1000;

runJob("match-extras", async () => {
  const now = new Date();
  const matches = await prisma.match.findMany({
    where: {
      status: "notstarted",
      eventDate: { gte: now, lt: new Date(now.getTime() + hours * HOUR) },
      league: { isTracked: true, playerStatsEnabled: true },
    },
    select: { id: true, refereeId: true, metadataSyncedAt: true },
  });
  const stale = matches.filter((m) => !m.metadataSyncedAt || now.getTime() - m.metadataSyncedAt.getTime() > 12 * HOUR);
  console.log(`${matches.length} yaklaşan maç, ${stale.length} maçın ön bilgisi çekilecek`);

  let failed = 0;
  for (const m of stale) {
    try {
      const meta = await bsd.eventMetadata(m.id);
      const facts = (meta.funfacts ?? []).map((f) => f.sentence).filter(Boolean);
      await prisma.match.update({
        where: { id: m.id },
        data: { funFacts: facts.length ? facts : Prisma.DbNull, metadataSyncedAt: new Date() },
      });
    } catch (e) {
      if (e instanceof BsdQuotaError) throw e;
      failed++;
      console.warn(`Maç ${m.id} ön bilgisi atlandı: ${e instanceof Error ? e.message : e}`);
    }
  }

  const refereeIds = [...new Set(matches.map((m) => m.refereeId).filter((id): id is number => id !== null))];
  const fresh = new Set(
    (
      await prisma.referee.findMany({
        where: { id: { in: refereeIds }, syncedAt: { gt: new Date(now.getTime() - 7 * 24 * HOUR) } },
        select: { id: true },
      })
    ).map((r) => r.id),
  );
  const todo = refereeIds.filter((id) => !fresh.has(id));
  console.log(`${refereeIds.length} hakem, ${todo.length} hakemin bilgisi çekilecek`);
  for (const id of todo) {
    try {
      const r = await bsd.referee(id);
      const data = {
        name: r.name,
        country: r.country,
        matches: r.matches,
        avgYellow: r.avg_yellow_per_match,
        avgRed: r.avg_red_per_match,
        avgFouls: r.avg_fouls_per_match,
        avgGoals: r.avg_goals_per_match,
        careerGames: r.career_games,
        syncedAt: new Date(),
      };
      await prisma.referee.upsert({ where: { id }, update: data, create: { id, ...data } });
    } catch (e) {
      if (e instanceof BsdQuotaError) throw e;
      failed++;
      console.warn(`Hakem ${id} atlandı: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (failed) console.log(`${failed} kayıt atlandı`);
});
