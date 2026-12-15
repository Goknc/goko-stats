// scripts/sync-h2h.ts
// Yaklaşan maçlardaki takım çiftlerinin aralarındaki eski maçları (varsayılan 2020'den bugüne) skor arşivi olarak çeker.
// BSD'de ayrı bir "aralarındaki maçlar" ucu yok: takımlardan birinin tüm maçlarını tarih aralığıyla isteyip
// rakibe göre süzüyoruz. Yalnızca takip edilen turnuvalar kaydedilir (lig, kupa, Avrupa), yoksa hazırlık maçları
// ve takip dışı turnuvalar takımların form örneklerine karışırdı. Yeni maçlar scoresOnly=true açılır.
// Kullanım:
//   npx tsx scripts/sync-h2h.ts                       (önümüzdeki 10 gün, 2020-01-01'den bu yana)
//   npx tsx scripts/sync-h2h.ts --days 14 --since 2020-01-01 --limit 300 --leagues 1,3
import { prisma } from "../src/lib/prisma";
import { bsd, BsdQuotaError } from "../src/lib/bsd/client";
import { runJob } from "./lib/run-job";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const days = Number(arg("days") ?? 10);
const since = arg("since") ?? "2020-01-01";
const limit = Number(arg("limit") ?? 100000); // en fazla kaç takımın maç listesi istenecek
const leagueFilter = arg("leagues")?.split(",").map(Number).filter(Number.isInteger);
const today = new Date().toISOString().slice(0, 10);

runJob("h2h", async () => {
  const now = new Date();
  const upcoming = await prisma.match.findMany({
    where: {
      status: "notstarted",
      eventDate: { gte: now, lt: new Date(now.getTime() + days * 24 * 60 * 60 * 1000) },
      league: { isTracked: true },
      ...(leagueFilter?.length ? { leagueId: { in: leagueFilter } } : {}),
    },
    // Oyuncu istatistiği açık (büyük) ligler önce, sonra tarih sırası: kota biterse önemliler bitmiş olur
    orderBy: [{ league: { playerStatsEnabled: "desc" } }, { eventDate: "asc" }],
    select: { homeTeamId: true, awayTeamId: true },
  });

  // Takım → yaklaşan rakipleri. Aynı takımı birden fazla çift için tek istekle tararız.
  const opponents = new Map<number, Set<number>>();
  const order: number[] = [];
  const pending = new Set<string>();
  const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  for (const m of upcoming) {
    pending.add(key(m.homeTeamId, m.awayTeamId));
    for (const [t, o] of [[m.homeTeamId, m.awayTeamId], [m.awayTeamId, m.homeTeamId]]) {
      if (!opponents.has(t)) { opponents.set(t, new Set()); order.push(t); }
      opponents.get(t)!.add(o);
    }
  }
  console.log(`${upcoming.length} yaklaşan maç, ${pending.size} takım çifti`);

  const tracked = new Map(
    (await prisma.league.findMany({ where: { isTracked: true }, select: { id: true } })).map((l) => [l.id, true]),
  );
  const knownSeasons = new Set((await prisma.season.findMany({ select: { id: true } })).map((s) => s.id));
  const knownTeams = new Set<number>();

  let fetched = 0;
  let added = 0;
  let updated = 0;
  for (const team of order) {
    // Bu takımın çiftlerinden henüz taranmamış olanlar
    const open = [...opponents.get(team)!].filter((o) => pending.has(key(team, o)));
    if (open.length === 0) continue;
    if (fetched >= limit) break;

    let events;
    try {
      events = await bsd.events({ team_id: team, status: "finished", date_from: since, date_to: today });
    } catch (e) {
      if (e instanceof BsdQuotaError) { console.warn("Kota doldu, duruyorum"); break; }
      console.warn(`Takım ${team} atlandı:`, e instanceof Error ? e.message : e);
      continue;
    }
    fetched++;
    const openSet = new Set(open);
    for (const o of open) pending.delete(key(team, o));

    for (const e of events) {
      const other = e.home_team_id === team ? e.away_team_id : e.home_team_id;
      if (!openSet.has(other) || !tracked.has(e.league_id)) continue;

      for (const [id, name] of [[e.home_team_id, e.home_team], [e.away_team_id, e.away_team]] as const) {
        if (knownTeams.has(id)) continue;
        await prisma.team.upsert({ where: { id }, update: {}, create: { id, name } });
        knownTeams.add(id);
      }
      const data = {
        leagueId: e.league_id,
        seasonId: e.season_id && knownSeasons.has(e.season_id) ? e.season_id : null,
        homeTeamId: e.home_team_id,
        awayTeamId: e.away_team_id,
        eventDate: new Date(e.event_date),
        status: e.status,
        replacedBy: e.replaced_by,
        roundNumber: e.round_number,
        stage: e.stage,
        homeScore: e.home_score,
        awayScore: e.away_score,
        homeScoreHt: e.home_score_ht,
        awayScoreHt: e.away_score_ht,
      };
      const existed = await prisma.match.findUnique({ where: { id: e.id }, select: { id: true } });
      // Var olan maçın skor/tarih alanlarını tazele, scoresOnly işaretine dokunma
      await prisma.match.upsert({ where: { id: e.id }, update: data, create: { id: e.id, ...data, scoresOnly: true } });
      if (existed) updated++; else added++;
    }
    if (fetched % 50 === 0) console.log(`${fetched} takım tarandı · ${added} yeni maç · ${pending.size} çift kaldı`);
  }
  console.log(`Bitti: ${fetched} takım tarandı, ${added} yeni + ${updated} güncel aralarındaki maç, ${pending.size} çift taranmadı`);
});
