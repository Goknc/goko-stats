// scripts/train-player-model.ts
// Oyuncu gol / asist modeli: eğit, oyuncunun kendi oranına dayanan basit yöntemle aynı maçlarda karşılaştır.
// Eğitim: --split tarihinden önceki maçlar · Test: --split ve sonrası. Veritabanına yazmaz.
// Takımın beklenen golü kayıtlı skor modelinden (src/lib/score-model.json) gelir.
// Kullanım: npx tsx scripts/train-player-model.ts [--split 2026-03-01] [--save]
// --save: tüm maçlarla yeniden eğitip src/lib/player-model.json dosyasına yazar (sitenin kullandığı).
import { mkdirSync, writeFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";
import savedScore from "../src/lib/score-model.json";
import { loadPlayedMatches, startersOf } from "../src/lib/score-model-data";
import { FeatureState, fitPoisson, predictLambda, type PoissonModel, type SavedScoreModel } from "../src/lib/engine/score-model";
import { atLeastOne, elevenTotals, playerFeatures, PLAYER_FEATURES, type SavedPlayerModel } from "../src/lib/engine/player-model";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const split = new Date(`${arg("split") ?? "2026-03-01"}T00:00:00+03:00`);
const score = savedScore as SavedScoreModel;
const PLAYERS_FROM = new Date("2024-06-01T00:00:00Z");
const MIN_APPS = 3; // oyuncunun en az bu kadar geçmiş maçı olmalı

interface Row { x: number[]; goals: number; assists: number; naiveGoal: number; naiveAssist: number; test: boolean }

class Eval {
  n = 0; ll = 0; brier = 0; hits = 0; base = 0;
  buckets = Array.from({ length: 8 }, () => ({ n: 0, p: 0, y: 0 }));
  add(p: number, y: boolean) {
    const q = Math.min(Math.max(p, 1e-6), 1 - 1e-6);
    this.n++;
    this.ll += -(y ? Math.log(q) : Math.log(1 - q));
    this.brier += (q - (y ? 1 : 0)) ** 2;
    if (y) this.hits++;
    const b = this.buckets[Math.min(7, Math.floor(p / 0.075))];
    b.n++; b.p += p; b.y += y ? 1 : 0;
  }
  summary() {
    return { "log-loss ↓": (this.ll / this.n).toFixed(4), "Brier ↓": (this.brier / this.n).toFixed(4), "gerçekleşen": `%${((this.hits / this.n) * 100).toFixed(1)}` };
  }
  calibration() {
    return this.buckets.filter((b) => b.n > 0).map((b, i) => `%${(i * 7.5).toFixed(1)}+: ${b.n} satır, tahmin %${((b.p / b.n) * 100).toFixed(1)} · gerçek %${((b.y / b.n) * 100).toFixed(1)}`);
  }
}

async function main() {
  const started = Date.now();
  const matches = await loadPlayedMatches(new Date(), PLAYERS_FROM);
  console.log(`${matches.length} maç (${matches.filter((m) => m.lines?.length).length} maçta oyuncu verisi)`);

  const state = new FeatureState();
  const rows: Row[] = [];
  let i = 0;
  while (i < matches.length) {
    const day = matches[i].eventDate.toISOString().slice(0, 10);
    let j = i;
    while (j < matches.length && matches[j].eventDate.toISOString().slice(0, 10) === day) j++;
    for (const m of matches.slice(i, j)) {
      if (!m.lines?.length || state.gamesOf(m.homeTeamId) < 5 || state.gamesOf(m.awayTeamId) < 5) continue;
      const starters = startersOf(m);
      const f = state.features(m, starters);
      const lambda = { [m.homeTeamId]: predictLambda(score.model, f.home), [m.awayTeamId]: predictLambda(score.model, f.away) };
      for (const teamId of [m.homeTeamId, m.awayTeamId]) {
        const ids = teamId === m.homeTeamId ? starters.home : starters.away;
        if (!ids) continue;
        const elevenRates = ids.map((id) => state.squad.rates(id));
        const eleven = elevenTotals(elevenRates);
        for (const line of m.lines.filter((l) => l.teamId === teamId && l.starter)) {
          if (!state.squad.has(line.playerId)) continue;
          const r = state.squad.rates(line.playerId, line.position);
          if (r.pos === "G" || r.apps < MIN_APPS) continue;
          rows.push({
            x: playerFeatures(r, lambda[teamId], eleven),
            goals: Math.min(line.goals, 3),
            assists: Math.min(line.assists, 3),
            naiveGoal: atLeastOne(r.goals90 * (r.startMinutes / 90)),
            naiveAssist: atLeastOne(r.assists90 * (r.startMinutes / 90)),
            test: m.eventDate >= split,
          });
        }
      }
    }
    for (const m of matches.slice(i, j)) state.update(m);
    i = j;
  }
  const train = rows.filter((r) => !r.test);
  const test = rows.filter((r) => r.test);
  console.log(`eğitim ${train.length} · test ${test.length} oyuncu-maç satırı`);

  const fit = (target: "goals" | "assists", data: Row[]) => {
    const cut = Math.floor(data.length * 0.85);
    let best: { l2: number; ll: number } | null = null;
    for (const l2 of [1, 10, 100, 1000]) {
      const m = fitPoisson(data.slice(0, cut).map((r) => r.x), data.slice(0, cut).map((r) => r[target]), l2);
      let ll = 0;
      for (const r of data.slice(cut)) {
        const mu = predictLambda(m, r.x);
        ll += mu - r[target] * Math.log(mu);
      }
      if (!best || ll < best.ll) best = { l2, ll };
    }
    return { model: fitPoisson(data.map((r) => r.x), data.map((r) => r[target]), best!.l2), l2: best!.l2 };
  };
  const goals = fit("goals", train);
  const assists = fit("assists", train);

  const ev = { modelGoal: new Eval(), naiveGoal: new Eval(), modelAssist: new Eval(), naiveAssist: new Eval() };
  for (const r of test) {
    ev.modelGoal.add(atLeastOne(predictLambda(goals.model, r.x)), r.goals > 0);
    ev.naiveGoal.add(r.naiveGoal, r.goals > 0);
    ev.modelAssist.add(atLeastOne(predictLambda(assists.model, r.x)), r.assists > 0);
    ev.naiveAssist.add(r.naiveAssist, r.assists > 0);
  }

  const L: string[] = [
    `# Oyuncu gol / asist modeli`, ``,
    `Eğitim: ${train.length} · Test: ${test.length} oyuncu-maç (ilk 11'de başlayan, kaleci hariç; test ${split.toISOString().slice(0, 10)} sonrası)`,
    `Gol l2=${goals.l2} · Asist l2=${assists.l2} · ${new Date().toLocaleString("tr-TR")}`, ``,
    `Basit yöntem: oyuncunun kendi 90 dakika başına gol / asist oranı × ilk 11'de oynadığı ortalama süre.`, ``,
    `| Ölçü | Gol · model | Gol · basit | Asist · model | Asist · basit |`, `| --- | --- | --- | --- | --- |`,
  ];
  for (const k of Object.keys(ev.modelGoal.summary()) as (keyof ReturnType<Eval["summary"]>)[]) {
    L.push(`| ${k} | ${ev.modelGoal.summary()[k]} | ${ev.naiveGoal.summary()[k]} | ${ev.modelAssist.summary()[k]} | ${ev.naiveAssist.summary()[k]} |`);
  }
  L.push(``, `## Kalibrasyon (gol · model)`, ``, ...ev.modelGoal.calibration().map((x) => `- ${x}`));
  L.push(``, `## Kalibrasyon (asist · model)`, ``, ...ev.modelAssist.calibration().map((x) => `- ${x}`));
  const w = (m: PoissonModel) => PLAYER_FEATURES.map((n, j) => `${n} ${m.weights[j + 1] >= 0 ? "+" : ""}${m.weights[j + 1].toFixed(3)}`).join(" · ");
  L.push(``, `Gol ağırlıkları: ${w(goals.model)}`, ``, `Asist ağırlıkları: ${w(assists.model)}`);

  if (process.argv.includes("--save")) {
    const all = rows;
    const saved: SavedPlayerModel = {
      trainedAt: new Date().toISOString(),
      trainedOn: all.length,
      features: PLAYER_FEATURES,
      goals: fitPoisson(all.map((r) => r.x), all.map((r) => r.goals), goals.l2),
      assists: fitPoisson(all.map((r) => r.x), all.map((r) => r.assists), assists.l2),
    };
    writeFileSync("src/lib/player-model.json", JSON.stringify(saved, null, 2));
    L.push(``, `Site modeli kaydedildi: src/lib/player-model.json (${all.length} satır)`);
  }

  const report = L.join("\n");
  mkdirSync("reports", { recursive: true });
  const file = `reports/player-model-${split.toISOString().slice(0, 10)}.md`;
  writeFileSync(file, report);
  console.log(report);
  console.log(`\nRapor: ${file} · ${((Date.now() - started) / 60000).toFixed(1)} dk`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
