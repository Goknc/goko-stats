// src/lib/engine/line-series.ts
// Sayaçlı takım kartları: takımın son maçlarında bir sayının (toplam gol, korner, kart...) seçilen çizgiyi kaç kez
// geçtiği. Çizgi, yön (en az / en fazla) ve maç sayısı sayfada değişir; hesap tarayıcıda yapılır. Saf fonksiyon.
import type { Outcome } from "./trends";

export interface SeriesValues {
  goalsFor: number | null;
  goalsAgainst: number | null;
  htFor: number | null;
  htAgainst: number | null;
  corners: number | null;
  cards: number | null;
}

export type LineMetric = "goals" | "htGoals" | "teamGoals" | "corners" | "cards";
export type LineDir = "over" | "under";

export interface LineMetricDef {
  key: LineMetric;
  line: number; // başlangıç çizgisi ("3+")
  min: number;
  max: number;
  threshold: number; // öne çıkma eşiği (0-1)
}

export const LINE_METRICS: LineMetricDef[] = [
  { key: "goals", line: 3, min: 1, max: 8, threshold: 0.6 },
  { key: "htGoals", line: 2, min: 1, max: 5, threshold: 0.6 },
  { key: "teamGoals", line: 2, min: 1, max: 5, threshold: 0.7 },
  { key: "corners", line: 10, min: 3, max: 16, threshold: 0.7 },
  { key: "cards", line: 4, min: 1, max: 10, threshold: 0.7 },
];

const sum = (a: number | null, b: number | null) => (a === null || b === null ? null : a + b);

export function metricValue(row: SeriesValues, metric: LineMetric): number | null {
  switch (metric) {
    case "goals":
      return sum(row.goalsFor, row.goalsAgainst);
    case "htGoals":
      return sum(row.htFor, row.htAgainst);
    case "teamGoals":
      return row.goalsFor;
    case "corners":
      return row.corners;
    case "cards":
      return row.cards;
  }
}

export interface LineResult {
  hits: number;
  total: number; // verisi olan maç
  rate: number | null;
  lowSample: boolean;
  outcomes: Outcome[]; // seçilen maçlar, en yeniden eskiye; veri yoksa null
}

// rows: en yeniden eskiye. Son `size` maç alınır; verisi olmayan maç sayılmaz ama şeritte gri görünür.
export function lineResult(rows: SeriesValues[], metric: LineMetric, line: number, dir: LineDir, size: number): LineResult {
  const picked = rows.slice(0, size);
  const outcomes: Outcome[] = picked.map((r) => {
    const v = metricValue(r, metric);
    if (v === null) return null;
    return dir === "over" ? v >= line : v <= line;
  });
  const total = outcomes.filter((o) => o !== null).length;
  const hits = outcomes.filter((o) => o === true).length;
  return { hits, total, rate: total ? hits / total : null, lowSample: total < Math.min(6, size), outcomes };
}
