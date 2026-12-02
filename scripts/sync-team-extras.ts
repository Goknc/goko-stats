// scripts/sync-team-extras.ts
// Detayı daha önce çekilmiş maçların takım istatistiğine ek alanları (topla oynama, xG, pas...) ekler.
// Maç başına 1 istek. Önce güncel sezon ve oyuncu verisi açık ligler, en yeniden eskiye.
// Kullanım: npx tsx scripts/sync-team-extras.ts --limit 400
//           npx tsx scripts/sync-team-extras.ts --team 12 --limit 30   (tek takımın maçları)
import { prisma } from "../src/lib/prisma";
import { bsd, BsdQuotaError } from "../src/lib/bsd/client";
import type { BsdTeamStats } from "../src/lib/bsd/types";
import { teamExtras } from "../src/lib/bsd/team-extras";
import { runJob } from "./lib/run-job";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const limit = Number(arg("limit") ?? 400);
const team = arg("team") ? Number(arg("team")) : null;

runJob("team-extras", async () => {
  const matches = await prisma.$queryRaw<{ id: number; homeTeamId: number; awayTeamId: number }[]>`
    SELECT m.id, m."homeTeamId", m."awayTeamId"
    FROM matches m
    JOIN leagues l ON l.id = m."leagueId"
    LEFT JOIN seasons se ON se.id = m."seasonId"
    WHERE m."detailsSyncedAt" IS NOT NULL AND m."teamExtrasAt" IS NULL AND l."isTracked"
      AND EXISTS (SELECT 1 FROM team_match_stats t WHERE t."matchId" = m.id)
      AND (${team}::int IS NULL OR m."homeTeamId" = ${team} OR m."awayTeamId" = ${team})
    ORDER BY COALESCE(se."isCurrent", false) DESC, l."playerStatsEnabled" DESC, m."eventDate" DESC
    LIMIT ${limit}`;
  console.log(`${matches.length} maçın ek takım istatistiği çekilecek`);

  let ok = 0;
  let failed = 0;
  for (const [i, m] of matches.entries()) {
    try {
      const s = (await bsd.eventStats(m.id)).stats;
      const parts: [string, { home: BsdTeamStats; away: BsdTeamStats } | undefined][] = s
        ? [["FULL", s], ["H1", s.first_half], ["H2", s.second_half]]
        : [];
      for (const [period, side] of parts) {
        if (!side) continue;
        for (const [teamId, st] of [[m.homeTeamId, side.home], [m.awayTeamId, side.away]] as const) {
          await prisma.teamMatchStat.updateMany({
            where: { matchId: m.id, teamId, period: period as "FULL" | "H1" | "H2" },
            data: teamExtras(st),
          });
        }
      }
      // Veri gelmese de işaretlenir: tekrar tekrar istenmesin
      await prisma.match.update({ where: { id: m.id }, data: { teamExtrasAt: new Date() } });
      ok++;
    } catch (e) {
      if (e instanceof BsdQuotaError) throw e;
      failed++;
      console.warn(`Maç ${m.id} atlandı: ${e instanceof Error ? e.message : e}`);
    }
    if ((i + 1) % 50 === 0) console.log(`${i + 1}/${matches.length} işlendi`);
  }
  console.log(`Sonuç: ${ok} başarılı, ${failed} atlandı`);
  if (ok === 0 && failed > 0) throw new Error("Hiçbir maç işlenemedi");
});
