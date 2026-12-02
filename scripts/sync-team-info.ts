// scripts/sync-team-info.ts
// Kulüp bilgisi: kısa ad, ülke, stadyum (ad, şehir, kapasite, açılış yılı) ve teknik direktör.
// Takım başına 2-3 istek. Oyuncu verisi açık liglerdeki takımlar, en eski güncellenenden başlayarak.
// Kullanım: npx tsx scripts/sync-team-info.ts --limit 300
//           npx tsx scripts/sync-team-info.ts --team 12   (tek takım)
import { prisma } from "../src/lib/prisma";
import { bsd, BsdQuotaError } from "../src/lib/bsd/client";
import { runJob } from "./lib/run-job";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const limit = Number(arg("limit") ?? 300);
const onlyTeam = arg("team") ? Number(arg("team")) : undefined;
const STALE_DAYS = 6;

runJob("team-info", async () => {
  const staleBefore = new Date(Date.now() - STALE_DAYS * 24 * 60 * 60 * 1000);
  const teams = onlyTeam ? [{ id: onlyTeam }] : await prisma.$queryRaw<{ id: number }[]>`
    SELECT t.id FROM teams t
    WHERE (t."infoSyncedAt" IS NULL OR t."infoSyncedAt" < ${staleBefore})
      AND EXISTS (
        SELECT 1 FROM matches m JOIN leagues l ON l.id = m."leagueId" JOIN seasons se ON se.id = m."seasonId"
        WHERE se."isCurrent" AND l."playerStatsEnabled" AND l."competitionType" = 'LEAGUE'
          AND (m."homeTeamId" = t.id OR m."awayTeamId" = t.id))
    ORDER BY t."infoSyncedAt" ASC NULLS FIRST
    LIMIT ${limit}`;
  console.log(`${teams.length} takımın kulüp bilgisi çekilecek`);

  let ok = 0;
  let failed = 0;
  for (const { id } of teams) {
    try {
      const [team, managers] = await Promise.all([bsd.team(id), bsd.teamManagers(id)]);
      const venue = team.venue_id ? await bsd.venue(team.venue_id).catch(() => null) : null;
      // Eski hoca da "şu anki takımı" bu takım olarak dönebiliyor (City: Guardiola ve Maresca).
      // Birden fazla aday varsa son maçı (fikstür dahil) en yeni olan güncel hocadır.
      const candidates = managers.filter((m) => m.current_team_id === id);
      let manager = candidates[0];
      if (candidates.length > 1) {
        const latest = await Promise.all(candidates.map((m) => bsd.managerLatestMatch(m.id).catch(() => null)));
        manager = candidates.map((m, i) => ({ m, at: latest[i] ?? "" })).sort((a, b) => b.at.localeCompare(a.at))[0].m;
      }
      await prisma.team.update({
        where: { id },
        data: {
          shortName: team.short_name || null,
          country: team.country || null,
          venueId: venue?.id ?? null,
          venueName: venue?.name ?? null,
          venueCity: venue?.city ?? null,
          venueCapacity: venue?.capacity ?? null,
          venueBuiltYear: venue?.built_year ?? null,
          managerId: manager?.id ?? null,
          managerName: manager?.name ?? null,
          managerFormation: manager?.preferred_formation || null,
          managerProfile: manager?.tactical_profile || null,
          infoSyncedAt: new Date(),
        },
      });
      ok++;
    } catch (e) {
      if (e instanceof BsdQuotaError) throw e;
      failed++;
      console.warn(`Takım ${id} atlandı: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.log(`Sonuç: ${ok} başarılı, ${failed} atlandı`);
  if (ok === 0 && failed > 0) throw new Error("Hiçbir takım işlenemedi");
});
