// scripts/sync-standings.ts
// Takip edilen lig ve kıta turnuvalarının güncel puan durumu (lig başına 1 istek). Günlük.
// Kullanım: npx tsx scripts/sync-standings.ts            (hepsi)
//           npx tsx scripts/sync-standings.ts --leagues 1,7
import { prisma } from "../src/lib/prisma";
import { bsd, BsdQuotaError } from "../src/lib/bsd/client";
import type { BsdStandingRow } from "../src/lib/bsd/types";
import { runJob } from "./lib/run-job";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const leagueFilter = arg("leagues")?.split(",").map(Number).filter(Number.isInteger);

runJob("standings", async () => {
  const leagues = await prisma.league.findMany({
    where: { isTracked: true, competitionType: { in: ["LEAGUE", "EUROPE"] }, ...(leagueFilter ? { id: { in: leagueFilter } } : {}) },
    select: { id: true, name: true },
  });
  let ok = 0;
  let failed = 0;
  for (const league of leagues) {
    try {
      const st = await bsd.standings(league.id);
      if (!st.season) continue;
      const seasonId = st.season.id;
      const groups: [string, BsdStandingRow[]][] = st.grouped ? Object.entries(st.groups ?? {}) : [["", st.standings ?? []]];
      const rows = groups.flatMap(([groupName, list]) =>
        list.map((r) => ({
          leagueId: league.id,
          seasonId,
          teamId: r.team_id,
          teamName: r.team_name,
          groupName,
          position: r.position,
          played: r.played,
          won: r.won,
          drawn: r.drawn,
          lost: r.lost,
          gf: r.gf,
          ga: r.ga,
          pts: r.pts,
          form: r.form || null,
          zone: r.zone?.label ?? null,
          zoneType: r.zone?.type ?? null,
        })),
      );
      if (!rows.length) continue;
      // Sezonun tablosu baştan yazılır (gruplar, düşen takımlar değişebilir)
      await prisma.$transaction([
        prisma.standing.deleteMany({ where: { seasonId } }),
        prisma.standing.createMany({ data: rows, skipDuplicates: true }),
      ]);
      ok++;
    } catch (e) {
      if (e instanceof BsdQuotaError) throw e;
      failed++;
      console.warn(`${league.name} atlandı: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.log(`Sonuç: ${ok} lig, ${failed} atlandı`);
  if (ok === 0 && failed > 0) throw new Error("Hiçbir puan durumu çekilemedi");
});
