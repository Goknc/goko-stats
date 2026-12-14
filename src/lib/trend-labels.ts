// src/lib/trend-labels.ts
// Trend adlarının maça özel yazımı. Tek takıma bakan trendlerde ("Ev sahibi kazandı") genel ifade yerine
// takımın adı yazılır ve rakibin satırı aynı olayı kendi açısından söyler:
// "Letonya kazandı" kartında Ermenistan satırı "Kaybetti" der; kimse "Ermenistan ev sahibi olarak kazandı" diye okumaz.
// Ad trendin kodundan seçili dilde okunur (bkz. trend-config: trendName).
import type { TrendSide } from "./engine/side";
import { trendName } from "./trend-config";

type Lang = "tr" | "en";

interface TrendLike {
  code: string;
  side: TrendSide | null;
  line: number | null;
}

const PREFIX = { tr: { HOME: "Ev sahibi", AWAY: "Deplasman" }, en: { HOME: "Home", AWAY: "Away" } } as const;

// Kart / başlık adı: "Ev sahibi 2+ gol" → "Letonya 2+ gol"
export function trendTitle(t: TrendLike, home: string, away: string, locale: Lang = "tr"): string {
  const name = trendName(t.code, locale);
  if (!t.side) return name;
  const prefix = PREFIX[locale][t.side];
  return name.startsWith(prefix) ? (t.side === "HOME" ? home : away) + name.slice(prefix.length) : name;
}

const CAPTIONS = {
  tr: { won: "Kazandı", lost: "Kaybetti", scored: (n: number) => `${n}+ gol attı`, conceded: (n: number) => `${n}+ gol yedi` },
  en: { won: "Won", lost: "Lost", scored: (n: number) => `Scored ${n}+`, conceded: (n: number) => `Conceded ${n}+` },
};

// Takım satırının açıklaması; iki takımı birlikte ilgilendiren trendlerde (toplam gol, korner...) yok
export function sideCaption(t: TrendLike, which: "home" | "away", locale: Lang = "tr"): string | null {
  if (!t.side) return null;
  const c = CAPTIONS[locale];
  const own = (t.side === "HOME") === (which === "home");
  if (t.code.endsWith("_WIN")) return own ? c.won : c.lost;
  if (t.line !== null) return own ? c.scored(t.line) : c.conceded(t.line);
  return null;
}
