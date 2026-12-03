// src/lib/engine/player-compare.ts
// Oyuncu karşılaştırma: iki oyuncunun seçilen maçlarındaki toplamlar, 90 dakikada değerler ve isabet oranları.
// Her satırda hangi değerin "daha iyi" olduğu (yüksek ya da düşük) belirtilir. Saf fonksiyonlar, veritabanı yok.
import { averageRating, successRate, summarizeStat, type AnyStatKey, type StatGame } from "./player-extras";

export type CompareFormat = "int" | "dec1" | "dec2" | "pct";

export interface CompareRow {
  label: string;
  a: number | null;
  b: number | null;
  format: CompareFormat;
  better: "high" | "low" | null; // null: karşılaştırılmaz (bilgi)
}

export interface CompareGroup {
  title: string;
  rows: CompareRow[];
}

const PER90: { key: AnyStatKey; label: string; better: "high" | "low" }[] = [
  { key: "goals", label: "Gol", better: "high" },
  { key: "assists", label: "Asist", better: "high" },
  { key: "xg", label: "Beklenen gol (xG)", better: "high" },
  { key: "xa", label: "Beklenen asist (xA)", better: "high" },
  { key: "shotsTotal", label: "Şut", better: "high" },
  { key: "shotsOnTarget", label: "İsabetli şut", better: "high" },
  { key: "keyPasses", label: "Kilit pas", better: "high" },
  { key: "bigChancesCreated", label: "Net fırsat yarattı", better: "high" },
  { key: "dribblesWon", label: "Başarılı çalım", better: "high" },
  { key: "touches", label: "Topla buluşma", better: "high" },
];

const DEFENSE: { key: AnyStatKey; label: string }[] = [
  { key: "tackles", label: "Top kapma" },
  { key: "interceptions", label: "Pas arası" },
  { key: "clearances", label: "Uzaklaştırma" },
  { key: "ballRecoveries", label: "Top kazanma" },
  { key: "blocks", label: "Şut bloklama" },
];

const DISCIPLINE: { key: AnyStatKey; label: string; better: "high" | "low" }[] = [
  { key: "fouls", label: "Yaptığı faul", better: "low" },
  { key: "wasFouled", label: "Maruz kaldığı faul", better: "high" },
  { key: "yellowCards", label: "Sarı kart", better: "low" },
  { key: "possessionLost", label: "Top kaybı", better: "low" },
];

const RATIOS: { label: string; won: AnyStatKey; other: AnyStatKey; mode: "total" | "lost" }[] = [
  { label: "Pas isabeti", won: "passesAccurate", other: "passesTotal", mode: "total" },
  { label: "Şut isabeti", won: "shotsOnTarget", other: "shotsTotal", mode: "total" },
  { label: "Çalım başarısı", won: "dribblesWon", other: "dribblesTotal", mode: "total" },
  { label: "İkili mücadele", won: "duelsWon", other: "duelsLost", mode: "lost" },
  { label: "Hava topu", won: "aerialsWon", other: "aerialsLost", mode: "lost" },
  { label: "Orta isabeti", won: "crossesAccurate", other: "crossesTotal", mode: "total" },
];

const KEEPER: { key: AnyStatKey; label: string; better: "high" | "low" }[] = [
  { key: "saves", label: "Kurtarış", better: "high" },
  { key: "goalsConceded", label: "Yediği gol", better: "low" },
];

const MIN_RATIO_ATTEMPTS = 5; // daha az denemede oran gösterilmez

function ratio(games: StatGame[], r: (typeof RATIOS)[number]): number | null {
  const s = successRate(games, r.won, r.other, r.mode);
  return s.total >= MIN_RATIO_ATTEMPTS ? s.rate : null;
}

export function comparePlayers(a: StatGame[], b: StatGame[], opts: { goalkeeper?: boolean } = {}): CompareGroup[] {
  const total = (gs: StatGame[], key: AnyStatKey) => summarizeStat(gs, key).total;
  const per90 = (gs: StatGame[], key: AnyStatKey) => summarizeStat(gs, key).per90;
  const minutes = (gs: StatGame[]) => gs.reduce((s, g) => s + g.minutes, 0);
  const row = (label: string, f: (gs: StatGame[]) => number | null, format: CompareFormat, better: CompareRow["better"]): CompareRow => ({
    label, a: f(a), b: f(b), format, better,
  });
  const hasAny = (r: CompareRow) => r.a !== null || r.b !== null;

  const groups: CompareGroup[] = [
    {
      title: "Genel",
      rows: [
        row("Maç", (gs) => gs.length, "int", null),
        row("İlk 11", (gs) => gs.filter((g) => g.started).length, "int", null),
        row("Dakika", minutes, "int", null),
        row("Ortalama reyting", (gs) => averageRating(gs).avg, "dec2", "high"),
        row("Gol", (gs) => total(gs, "goals"), "int", "high"),
        row("Asist", (gs) => total(gs, "assists"), "int", "high"),
        row("Gol + asist (90 dk)", (gs) => {
          const m = minutes(gs);
          return m ? ((total(gs, "goals") + total(gs, "assists")) / m) * 90 : null;
        }, "dec2", "high"),
      ],
    },
    { title: "Hücum (90 dakikada)", rows: PER90.map((s) => row(s.label, (gs) => per90(gs, s.key), "dec2", s.better)) },
    { title: "İsabet", rows: RATIOS.map((r) => row(r.label, (gs) => ratio(gs, r), "pct", "high")) },
    { title: "Savunma (90 dakikada)", rows: DEFENSE.map((s) => row(s.label, (gs) => per90(gs, s.key), "dec2", "high")) },
    { title: "Disiplin ve top kaybı (90 dakikada)", rows: DISCIPLINE.map((s) => row(s.label, (gs) => per90(gs, s.key), "dec2", s.better)) },
  ];
  if (opts.goalkeeper) groups.splice(1, 0, { title: "Kalecilik (90 dakikada)", rows: KEEPER.map((s) => row(s.label, (gs) => per90(gs, s.key), "dec2", s.better)) });
  return groups.map((g) => ({ ...g, rows: g.rows.filter(hasAny) })).filter((g) => g.rows.length > 0);
}

// Satırda hangi taraf önde: "a", "b" ya da null (eşit / karşılaştırılmaz / eksik)
export function leader(r: CompareRow): "a" | "b" | null {
  if (r.better === null || r.a === null || r.b === null || r.a === r.b) return null;
  return (r.a > r.b) === (r.better === "high") ? "a" : "b";
}

// Önde olunan satır sayısı (karşılaştırılabilir satırlar)
export function scoreboard(groups: CompareGroup[]): { a: number; b: number } {
  let a = 0;
  let b = 0;
  for (const g of groups) for (const r of g.rows) {
    const l = leader(r);
    if (l === "a") a++;
    else if (l === "b") b++;
  }
  return { a, b };
}
