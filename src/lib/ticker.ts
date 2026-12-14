// src/lib/ticker.ts
// Üst menünün altındaki kayan şeridin içeriği: bugünün öne çıkan maçları ve güncel sezonun kralları.
// 10 dakika önbellekte durur; veritabanına ulaşılamazsa sabit başlıklar gösterilir.
import { prisma } from "./prisma";
import { cached } from "./ttl-cache";
import { listable } from "./match-filters";
import { dayRange, formatTime, todayTR } from "./dates";
import { leagueRank } from "./league-order";
import { allLeagueIds, kingBoard, type KingStatKey } from "./kings";
import { currentLocale } from "../i18n/context";

export interface TickerItem {
  text: string;
  href: string;
  tag?: string; // küçük etiket: "Bugün", "Kral"
}

const TEXT = {
  tr: {
    fallback: ["Günün maçları", "Trendler", "Krallık", "Takım karşılaştırma"],
    kings: { goals: "Gol kralı", assists: "Asist kralı", shotsOnTarget: "İsabetli şut kralı", keyPasses: "Kilit pas kralı", tackles: "Top kapma kralı", saves: "Kurtarış kralı" },
    finished: "Bitti",
    today: "Bugün",
    matches: (n: number) => `${n} maç`,
    trends: "Günün trendleri",
  },
  en: {
    fallback: ["Today's matches", "Trends", "Leaders", "Compare teams"],
    kings: { goals: "Top scorer", assists: "Top assister", shotsOnTarget: "Most shots on target", keyPasses: "Most key passes", tackles: "Most tackles", saves: "Most saves" },
    finished: "FT",
    today: "Today",
    matches: (n: number) => `${n} ${n === 1 ? "match" : "matches"}`,
    trends: "Today's trends",
  },
};

// Veritabanına ulaşılamazsa ya da şerit henüz yüklenmediyse gösterilen sabit başlıklar
export const tickerFallback = (locale: "tr" | "en" = "tr"): TickerItem[] =>
  ["/", "/trends", "/kings", "/compare"].map((href, i) => ({ text: TEXT[locale].fallback[i], href }));
export const TICKER_FALLBACK = tickerFallback("tr");

const MATCH_COUNT = 6;
const KINGS: KingStatKey[] = ["goals", "assists", "shotsOnTarget", "keyPasses", "tackles", "saves"];

async function build(date: string): Promise<TickerItem[]> {
  const locale = currentLocale();
  const t = TEXT[locale];
  const { start, end } = dayRange(date);
  const [matches, ids] = await Promise.all([
    prisma.match.findMany({
      where: { eventDate: { gte: start, lt: end }, league: { isTracked: true }, ...listable },
      select: {
        id: true, eventDate: true, status: true, homeScore: true, awayScore: true,
        league: { select: { name: true } },
        homeTeam: { select: { name: true } },
        awayTeam: { select: { name: true } },
      },
    }),
    allLeagueIds(),
  ]);

  // Günün öne çıkan maçları: en popüler turnuvalardan, saat sırasıyla
  const top = matches
    .sort((a, b) => leagueRank(a.league.name) - leagueRank(b.league.name) || a.eventDate.getTime() - b.eventDate.getTime())
    .slice(0, MATCH_COUNT)
    .sort((a, b) => a.eventDate.getTime() - b.eventDate.getTime());
  const matchItems: TickerItem[] = top.map((m) => ({
    tag: m.status === "finished" ? t.finished : formatTime(m.eventDate, locale),
    text: m.status === "finished" ? `${m.homeTeam.name} ${m.homeScore}-${m.awayScore} ${m.awayTeam.name}` : `${m.homeTeam.name} – ${m.awayTeam.name}`,
    href: `/matches/${m.id}?date=${date}`,
  }));

  const boards = await Promise.all(KINGS.map((k) => kingBoard(k, "total", null, ids)));
  const kingItems: TickerItem[] = boards.flatMap((b, i) => {
    const first = b.rows[0];
    return first ? [{ tag: t.kings[KINGS[i] as keyof typeof t.kings], text: `${first.playerName} · ${first.total}`, href: `/kings?stat=${b.statKey}` }] : [];
  });

  // Maçlar ve krallar sırayla karışsın
  const mixed: TickerItem[] = [];
  if (matches.length) mixed.push({ tag: t.today, text: t.matches(matches.length), href: `/?date=${date}` });
  for (let i = 0; i < Math.max(matchItems.length, kingItems.length); i++) {
    if (matchItems[i]) mixed.push(matchItems[i]);
    if (kingItems[i]) mixed.push(kingItems[i]);
  }
  mixed.push({ text: t.trends, href: `/trends?date=${date}` });
  return mixed.length > 2 ? mixed : tickerFallback(locale);
}

export async function tickerItems(): Promise<TickerItem[]> {
  const date = todayTR();
  try {
    return await cached(`ticker:${date}`, 10 * 60 * 1000, () => build(date));
  } catch {
    return tickerFallback(currentLocale());
  }
}
