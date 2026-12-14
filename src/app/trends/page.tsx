// Günün trendleri: seçilen tarihteki tüm maçlarda eşiği geçen takım ve oyuncu istatistikleri.
// Trend başlıklarına göre gruplu; açılır listeyle tek trende filtrelenir.
// Sıralama: Yüzde (varsayılan) · Saat · Maç (maç maç gruplar).
import type { Metadata } from "next";
import Link from "next/link";
import { loadTrendsDay, withOpponentNames, type DayLine, type DayPick } from "@/lib/trends-day";
import { analysisOptions, DEFAULT_SAMPLE, sampleFromParams, sampleParams, type SampleSettings } from "@/lib/app-settings";
import { SampleBar } from "@/components/sample-bar";
import { sideCaption, trendTitle } from "@/lib/trend-labels";
import { TRENDS, trendName } from "@/lib/trend-config";
import { formatLongDate, formatTime, matchDayKey, parseDateParam } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MatchStrip } from "@/components/match-strip";
import { PlayerPhoto } from "@/components/entity-image";
import { StripGroup } from "@/components/strip-group";
import { RatePercent } from "@/components/rate-percent";
import { FilterSelect } from "@/components/filter-select";
import { cn } from "@/lib/utils";
import { defineMessages, formatPercent, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { withLocale } from "@/i18n/context";

export const dynamic = "force-dynamic";

const M = defineMessages(
  {
    metaTitle: "Günün trendleri · Gokostats",
    metaDescription: "Günün maçlarında öne çıkan takım ve oyuncu trendleri: gol, korner, kart, şut serileri ve son maçlardaki oranlar.",
    title: "Günün trendleri",
    intro: (date: string, matches: number, picks: number, n: number) =>
      `${date}: ${matches} maçta öne çıkan ${picks} istatistik. Her takımın ve oyuncunun son ${n} maçına bakılır.`,
    sorts: { yuzde: "Yüzde", saat: "Saat", mac: "Maç" } as Record<"yuzde" | "saat" | "mac", string>,
    sortBy: "Sırala",
    trend: "Trend",
    all: "Tümü",
    team: "Takım",
    player: "Oyuncu",
    atHome: "evinde",
    away: "deplasmanda",
    noMatches: "Bu tarihte takip edilen turnuvalarda maç yok.",
    noPicks: "Bu tarihte eşiği geçen bir istatistik yok. Başka bir güne ya da daha düşük bir eşiğe bakabilirsin.",
    stats: (n: number) => `${n} istatistik`,
    threshold: "Eşik",
    matchesN: (n: number) => `${n} maç`,
    seeAll: (n: number) => `${n} maçın hepsini gör →`,
  },
  {
    metaTitle: "Today's trends · Gokostats",
    metaDescription: "Team and player trends in today's matches: goals, corners, cards, shot streaks and hit rates in recent matches.",
    title: "Today's trends",
    intro: (date: string, matches: number, picks: number, n: number) =>
      `${date}: ${picks} standout stats across ${matches} matches. Based on each team's and player's last ${n} matches.`,
    sorts: { yuzde: "Rate", saat: "Time", mac: "Match" },
    sortBy: "Sort",
    trend: "Trend",
    all: "All",
    team: "Team",
    player: "Player",
    atHome: "at home",
    away: "away",
    noMatches: "No matches in tracked competitions on this date.",
    noPicks: "No stat passes the threshold on this date. Try another day or a lower threshold.",
    stats: (n: number) => `${n} ${n === 1 ? "stat" : "stats"}`,
    threshold: "Threshold",
    matchesN: (n: number) => `${n} ${n === 1 ? "match" : "matches"}`,
    seeAll: (n: number) => `See all ${n} matches →`,
  },
);

export async function generateMetadata(): Promise<Metadata> {
  const t = M[await getLocale()];
  return { title: { absolute: t.metaTitle }, description: t.metaDescription, alternates: { canonical: "/trends" } };
}

// Bir trendin dayandığı tek oran: takımda iki tane (ev sahibi, deplasman), oyuncuda bir tane.
// note: tek takıma bakan trendlerde satırın açıklaması ("Kazandı" / "Kaybetti").
interface Line extends DayLine {
  label: string;
  playerId?: number; // oyuncu trendi: etiketin yanında fotoğraf, şeritte skor yerine oyuncunun sayısı
  note?: string | null;
}

// Sayfada gösterilen trend: önbellekteki ham veri + seçili dilde yazılmış başlık ve satır etiketleri
interface Pick {
  code: string;
  trendName: string;
  matchId: number;
  time: Date;
  league: string;
  match: string;
  lines: Line[];
  rate: number;
  sample: number;
}

type SortKey = "yuzde" | "saat" | "mac";
// "Tümü" görünümünde her trendden ilk bu kadar maç; trend seçilince hepsi. Bütün maçlar birlikte
// sayfayı 10 MB'a, binlerce logoya çıkarıyordu (telefonda çok yavaş).
const GROUP_PREVIEW = 8;

const SORT_KEYS: SortKey[] = ["yuzde", "saat", "mac"];

const byTime = (x: Pick, y: Pick) => x.time.getTime() - y.time.getTime() || x.match.localeCompare(y.match, "tr");
const byRate = (x: Pick, y: Pick) => y.rate - x.rate || y.sample - x.sample || byTime(x, y);

// showTrend: maça göre görünümde maç başlıkta olduğu için satırda trend adı gösterilir.
// Geniş ekranda üç sütun (saat · maç · karneler); karnelerde etiket, maç şeridi (rakip logosu + skor, sığmazsa yana kayar), x/y ve yüzde alt alta hizalı.
function PickRow({ pick, showTrend = false, locale }: { pick: Pick; showTrend?: boolean; locale: Locale }) {
  // İki karnenin kutucukları aynı genişlikte ve alt alta dursun diye ikisi de en uzun karne kadar yer ayırır
  const slots = Math.max(...pick.lines.map((l) => l.evidence.length));
  return (
    <div className="space-y-2 border-t-2 border-dashed border-border py-6 first:border-t-0 first:pt-0">
      {/* Üst satır: saat · maç (ya da trend adı) · lig */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="poster rounded-full bg-foreground px-2.5 py-0.5 text-base tabular-nums text-white">{formatTime(pick.time, locale)}</span>
        {showTrend ? (
          <Badge variant="secondary" className="h-7 px-3 text-sm">{pick.trendName}</Badge>
        ) : (
          <>
            <Link href={`/matches/${pick.matchId}?date=${matchDayKey(pick.time)}`} className="text-xl font-extrabold leading-tight hover:text-primary">
              {pick.match}
            </Link>
            <span className="text-sm text-muted-foreground">{pick.league}</span>
          </>
        )}
      </div>
      {/* Karneler: şeritler tam genişlikte, birlikte kayar (StripGroup) */}
      <StripGroup className="space-y-1">
        {pick.lines.map((line) => (
          // Mobilde etiket, x/y ve yüzde üstte; şerit altta tam satır
          <div
            key={line.label}
            className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-0.5 lg:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3.5rem_4.75rem]"
          >
            <span className="flex min-w-0 items-center gap-2 font-semibold">
              {line.playerId !== undefined && (
                <span className="photocard shrink-0 overflow-hidden">
                  <PlayerPhoto id={line.playerId} name={line.label} size={30} />
                </span>
              )}
              <span className="min-w-0 truncate">
                {line.label}
                {line.note && <span className="ml-1.5 text-xs font-semibold text-muted-foreground">{line.note}</span>}
              </span>
            </span>
            <div className="order-last col-span-full min-w-0 lg:order-none lg:col-span-1">
              <MatchStrip evidence={line.evidence} slots={slots} show={line.playerId !== undefined ? "value" : "score"} locale={locale} />
            </div>
            <span className="text-right text-sm tabular-nums text-muted-foreground">
              {line.hits}/{line.total}
            </span>
            <RatePercent rate={line.rate} locale={locale} className="poster text-right text-2xl font-normal" />
          </div>
        ))}
      </StripGroup>
    </div>
  );
}

export default async function TrendsPage(props: {
  searchParams: Promise<{ date?: string; trend?: string; sort?: string; n?: string; esik?: string }>;
}) {
  const locale = await getLocale();
  return withLocale(locale, () => render(props, locale));
}

async function render(
  { searchParams }: { searchParams: Promise<{ date?: string; trend?: string; sort?: string; n?: string; esik?: string }> },
  locale: Locale,
) {
  const t = M[locale];
  const params = await searchParams;
  const date = parseDateParam(params.date);
  const sort: SortKey = SORT_KEYS.includes(params.sort as SortKey) ? (params.sort as SortKey) : "yuzde";

  const trends = TRENDS;
  // Maç sayısı ve eşik sayfadan seçilebilir (?n=10&esik=70); form türü varsayılan
  const sample: SampleSettings = { ...sampleFromParams(params), teamMode: DEFAULT_SAMPLE.teamMode, playerMode: DEFAULT_SAMPLE.playerMode };
  const day = await loadTrendsDay(date, analysisOptions(sample));
  // Karne etiketi: genel formda yalnızca takım adı, saha modunda "X evinde" / "X deplasmanda"
  const venueLabel = (name: string, side: "home" | "away") =>
    sample.teamMode === "all" ? name : `${name} ${side === "home" ? t.atHome : t.away}`;

  const toPick = (p: DayPick): Pick => {
    const base = { code: p.code, matchId: p.matchId, time: p.time, league: p.league, match: `${p.home.name} – ${p.away.name}`, rate: p.rate, sample: p.sample };
    if (p.kind === "player") {
      return {
        ...base,
        trendName: trendName(p.code, locale),
        lines: [{ ...withOpponentNames(p.summary, day.teams), label: `${p.playerName} (${p.teamName})`, playerId: p.playerId }],
      };
    }
    const homeLine: Line = { ...withOpponentNames(p.homeLine, day.teams), label: venueLabel(p.home.name, "home"), note: sideCaption(p, "home", locale) };
    const awayLine: Line = { ...withOpponentNames(p.awayLine, day.teams), label: venueLabel(p.away.name, "away"), note: sideCaption(p, "away", locale) };
    return {
      ...base,
      trendName: trendTitle(p, p.home.name, p.away.name, locale),
      // Karar veren karne üstte
      lines: p.side === "AWAY" ? [awayLine, homeLine] : [homeLine, awayLine],
    };
  };
  const picks = day.picks.map(toPick);

  const order = sort === "yuzde" ? byRate : byTime;

  // Trend başlıklarına göre grupla, her grup kendi içinde seçilen sırayla
  const groups = trends
    .map((trend) => ({ trend: { ...trend, name: trendName(trend.code, locale) }, picks: picks.filter((p) => p.code === trend.code).sort(order) }))
    .filter((g) => g.picks.length > 0);

  const selected = groups.some((g) => g.trend.code === params.trend) ? params.trend : undefined;
  const visible = selected ? groups.filter((g) => g.trend.code === selected) : groups;

  // Maça göre: seçili trend filtresine uyan trendler maç maç, maçlar saat sırasıyla
  const byMatch = new Map<number, Pick[]>();
  for (const p of picks.filter((p) => !selected || p.code === selected).sort(byTime)) {
    if (!byMatch.has(p.matchId)) byMatch.set(p.matchId, []);
    byMatch.get(p.matchId)!.push(p);
  }
  for (const list of byMatch.values()) list.sort(byRate);

  const link = (trend: string | undefined, s: SortKey, next: SampleSettings = sample) => {
    const q = new URLSearchParams({ date });
    if (trend) q.set("trend", trend);
    if (s !== "yuzde") q.set("sort", s);
    for (const [k, v] of Object.entries(sampleParams(next))) if (k === "n" || k === "esik") q.set(k, v);
    return `/trends?${q.toString()}`;
  };
  const filterLink = (trend?: string) => link(trend, sort);

  return (
    <main className="mx-auto w-full max-w-[92rem] space-y-9 px-4 py-8 sm:px-8 sm:py-12">
      <div>
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <p className="text-muted-foreground">{t.intro(formatLongDate(date, locale), day.analyzed, picks.length, sample.size)}</p>
      </div>

      <SampleBar value={sample} defaults={DEFAULT_SAMPLE} hrefFor={(next) => link(selected, sort, next)} modes={false} locale={locale} />

      {/* Filtre çubuğu: trend açılır listesi + sıralama */}
      {groups.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterSelect
            label={t.trend}
            selected={selected ?? ""}
            groups={[
              { options: [{ value: "", label: t.all, count: picks.length, href: filterLink() }] },
              ...(["TEAM", "PLAYER"] as const).map((scope) => ({
                title: scope === "TEAM" ? t.team : t.player,
                options: groups
                  .filter((g) => g.trend.scope === scope)
                  .map((g) => ({ value: g.trend.code, label: g.trend.name, count: g.picks.length, href: filterLink(g.trend.code) })),
              })),
            ].filter((g) => g.options.length > 0)}
          />
          <div className="flex items-center gap-2 text-sm">
            <span className="hidden font-bold sm:inline">{t.sortBy}</span>
            <div className="flex rounded-full border-2 border-foreground bg-white p-1 shadow-[3px_3px_0_var(--ink)]">
              {SORT_KEYS.map((key) => (
                <Link
                  key={key}
                  href={link(selected, key)}
                  scroll={false}
                  className={cn(
                    "rounded-full px-3.5 py-1 font-bold transition-colors",
                    sort === key ? "bg-foreground text-white" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.sorts[key]}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {picks.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            {day.matchCount === 0 ? t.noMatches : t.noPicks}
          </CardContent>
        </Card>
      )}

      {sort === "mac" &&
        [...byMatch.values()].map((list) => (
          <Card key={list[0].matchId}>
            <CardHeader className="flex flex-row flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="poster rounded-full bg-foreground px-2.5 py-0.5 text-base tabular-nums text-white">{formatTime(list[0].time, locale)}</span>
              <Link href={`/matches/${list[0].matchId}?date=${date}`} className="text-xl font-extrabold hover:text-primary">
                {list[0].match}
              </Link>
              <span className="text-sm text-muted-foreground">{list[0].league}</span>
              <span className="ml-auto text-sm font-semibold text-muted-foreground">{t.stats(list.length)}</span>
            </CardHeader>
            <CardContent>
              {list.map((p, i) => (
                <PickRow key={`${p.code}-${i}`} pick={p} showTrend locale={locale} />
              ))}
            </CardContent>
          </Card>
        ))}

      {sort !== "mac" && visible.map((g) => (
        <Card key={g.trend.code}>
          <CardHeader className="flex flex-row flex-wrap items-center gap-x-3 gap-y-1">
            <CardTitle className="text-xl">{g.trend.name}</CardTitle>
            <Badge variant="secondary">{g.trend.scope === "TEAM" ? t.team : t.player}</Badge>
            <span className="text-sm text-muted-foreground">
              {t.threshold} {formatPercent(sample.threshold ?? Math.round(g.trend.threshold * 100), locale)} · {t.matchesN(g.picks.length)}
            </span>
          </CardHeader>
          <CardContent>
            {(selected ? g.picks : g.picks.slice(0, GROUP_PREVIEW)).map((p, i) => (
              <PickRow key={`${p.matchId}-${p.code}-${i}`} pick={p} locale={locale} />
            ))}
            {!selected && g.picks.length > GROUP_PREVIEW && (
              <Link href={filterLink(g.trend.code)} className="pop mt-2 inline-flex rounded-full bg-white px-4 py-1.5 font-bold">
                {t.seeAll(g.picks.length)}
              </Link>
            )}
          </CardContent>
        </Card>
      ))}
    </main>
  );
}