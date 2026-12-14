// src/app/teams/[id]/page.tsx
// Takım sayfası: son maçlarda takım istatistikleri (gol, korner, şut, kart...) ve oyuncu tablosu, liste ya da grafik.
// Filtreler adres satırında: ?tab=oyuncu&view=grafik&cat=corners&period=H1&venue=home&comp=league&t=1&last=sezon&stat=shotsTotal
// Oyuncu sekmesi yalnızca oyuncu verisi açık liglerde; ligde kapatılan istatistikler seçeneklerde görünmez.
// Oyuncu ortalamaları yalnızca ilk 11 maçlarından (öne çıkanlardaki örnek kuralıyla aynı).
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { absoluteUrl } from "@/lib/site";
import { loadTeamPage, loadPlayerGrid } from "@/lib/team-page";
import { lineRate, DEFAULT_PLAYER_LINES } from "@/lib/engine/player-line";
import {
  teamMetrics, defaultLine, lineHitRate, compMatches, CATEGORIES, EXTRA_CATEGORIES, ALL_CATEGORIES,
  type Category, type Period, type Venue, type CompFilter, type LineRate, type LineDir, type TeamMatch,
} from "@/lib/engine/team-metrics";
import { formatEur } from "@/lib/engine/player-bio";
import { trCountry, trLeague } from "@/lib/team-names";
import { loadTeamSocial, loadTeamStanding } from "@/lib/extras";
import { StandingsCard } from "@/components/standings-card";
import { SocialFeed } from "@/components/social-feed";
import type { GridStat, GridRow } from "@/lib/engine/player-grid";
import { formatDate } from "@/lib/dates";
import { statLabel as statName } from "@/lib/stat-labels";
import { defineMessages, formatNumber, formatPercent, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { withLocale } from "@/i18n/context";
import { Card, CardContent } from "@/components/ui/card";
import { BarChart, type Bar } from "@/components/bar-chart";
import { FilterSelect } from "@/components/filter-select";
import { LeagueLogo, PlayerPhoto, TeamLogo } from "@/components/entity-image";
import { Segmented } from "@/components/segmented";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Tab = "takim" | "oyuncu";
type View = "liste" | "grafik";
type Side = "total" | "for" | "against";
type Search = Partial<Record<"tab" | "view" | "cat" | "period" | "venue" | "comp" | "t" | "last" | "stat" | "side" | "dir" | "line" | "player", string>>;

const M = defineMessages(
  {
    periods: { FULL: "Maç", H1: "1. yarı", H2: "2. yarı" } as Record<Period, string>,
    venues: { all: "Tümü", home: "İç saha", away: "Deplasman" } as Record<Venue, string>,
    comps: { all: "Tüm turnuvalar", league: "Lig", europe: "Avrupa", cup: "Kupa" } as Record<CompFilter, string>,
    views: { liste: "Liste", grafik: "Grafik" } as Record<View, string>,
    dirs: { over: "En az", under: "En fazla" } as Record<LineDir, string>,
    last: (n: number) => `Son ${n}`,
    season: "Bu sezon",
    notFound: "Takım bulunamadı · Gokostats",
    metaTitle: (name: string) => `${name} istatistikleri`,
    metaDescription: (name: string, league: string | null) =>
      `${name}${league ? ` (${league})` : ""} istatistikleri: son maçlar, form, gol ve korner ortalamaları, maç trendleri, kadro ve oyuncu performansları.`,
    threshold: "Eşik",
    lower: "Eşiği düşür",
    raise: "Eşiği yükselt",
    avg: "Ort.",
    profile: {
      attacking: "hücumcu", balanced: "dengeli", defensive: "savunmacı", possession: "topa sahip olan", counter: "kontra atak", pressing: "önde baskı",
    } as Record<string, string>,
    stadium: "Stadyum",
    capacity: (n: string) => `${n} kişilik`,
    opened: (y: number) => `açılış ${y}`,
    manager: "Teknik direktör",
    squadValue: "Kadro değeri",
    avgAge: "Yaş ortalaması",
    squad: "Kadro",
    players: (n: number) => `${n} oyuncu`,
    foreigners: (n: number) => `${n} yabancı`,
    country: "Ülke",
    total: "Toplam",
    thisSeason: "Bu sezon",
    competition: "Turnuva",
    matches: "Maç",
    w: "G", d: "B", l: "M",
    goals: "Gol",
    seasonHelp: "Turnuva adına tıklayınca aşağıdaki istatistikler o turnuvanın bu sezonki maçlarına göre süzülür.",
    compare: "Başka bir takımla karşılaştır →",
    teamTab: "Takım istatistikleri",
    playerTab: "Oyuncu istatistikleri",
    noPlayerStats: "Bu takımın liginde oyuncu istatistikleri tutulmuyor; yalnızca takım istatistikleri var.",
    all: "Hepsi",
    seasonCount: "Bu sezonki maç sayısı",
    other: "Diğer",
    extra: "Ek istatistikler",
    noMatches: (cat: string | null) => `Bu filtrelere uyan${cat ? `, ${cat.toLocaleLowerCase("tr")} verisi olan` : ""} maç yok.`,
    scored: "Attığı", conceded: "Yediği", team: "Takım", opponent: "Rakip",
    date: "Tarih",
    home: "İç", away: "Dış",
    listHelp: "Rozetlerdeki \"3+ 7/10\" gibi ifadeler, 10 maçın 7'sinde en az 3 olduğunu gösterir.",
    chartHelp: "soldan sağa en yeniden eskiye. Eşiği karşılayan maçlar yeşil görünür.",
    defaultLine: (n: number, stat: string) => `Varsayılan eşik seçili: bir maçta en az ${n} ${stat.toLocaleLowerCase("tr")}. Artı ve eksi ile değiştirebilirsin.`,
    customLine: (n: number, stat: string) => `Bir maçta en az ${n} ${stat.toLocaleLowerCase("tr")}.`,
    resetLine: (n: number) => `Varsayılana dön (${n}+)`,
    player: "Oyuncu",
    rate: (n: number) => `Oran (${n}+)`,
    recent: "Son maçlar (en yenisi solda)",
    fromBench: "yedekten girdi, ortalamaya katılmaz",
    playerListHelp: (stat: string, n: number, line: number) =>
      `${stat}: takımın oyuncu verisi olan son ${n} maçı; her oyuncuda yalnızca oynadığı maçlar yer alır. Oran, ilk 11 başladığı maçların kaçında en az ${line} yaptığını gösterir. Yedekten girdiği maçlar kesikli çerçeveyle gösterilir ve hesaba katılmaz. Kutucuğa tıklayınca maç sayfası, oyuncu adına tıklayınca oyuncu sayfası açılır.`,
    playerChartHelp: (stat: string) =>
      `${stat}: yalnızca ilk 11'de başladığı maçlar, soldan sağa en yeniden eskiye. Eşiği karşılayan maçlar yeşil görünür. Oyuncu listesindeki sayı, ilk 11 başladığı maç sayısıdır.`,
    noStarters: "Bu maçlarda ilk 11'de başlayan bir oyuncu yok.",
    social: "Son paylaşımlar",
  },
  {
    periods: { FULL: "Match", H1: "1st half", H2: "2nd half" },
    venues: { all: "All", home: "Home", away: "Away" },
    comps: { all: "All competitions", league: "League", europe: "Europe", cup: "Cup" },
    views: { liste: "List", grafik: "Chart" },
    dirs: { over: "At least", under: "At most" },
    last: (n: number) => `Last ${n}`,
    season: "This season",
    notFound: "Team not found · Gokostats",
    metaTitle: (name: string) => `${name} stats`,
    metaDescription: (name: string, league: string | null) =>
      `${name}${league ? ` (${league})` : ""} stats: recent matches, form, goal and corner averages, match trends, squad and player performances.`,
    threshold: "Threshold",
    lower: "Lower threshold",
    raise: "Raise threshold",
    avg: "Avg.",
    profile: {
      attacking: "attacking", balanced: "balanced", defensive: "defensive", possession: "possession-based", counter: "counter-attacking", pressing: "high pressing",
    },
    stadium: "Stadium",
    capacity: (n: string) => `capacity ${n}`,
    opened: (y: number) => `opened ${y}`,
    manager: "Manager",
    squadValue: "Squad value",
    avgAge: "Average age",
    squad: "Squad",
    players: (n: number) => `${n} players`,
    foreigners: (n: number) => `${n} foreign`,
    country: "Country",
    total: "Total",
    thisSeason: "This season",
    competition: "Competition",
    matches: "MP",
    w: "W", d: "D", l: "L",
    goals: "Goals",
    seasonHelp: "Click a competition to filter the stats below to its matches this season.",
    compare: "Compare with another team →",
    teamTab: "Team stats",
    playerTab: "Player stats",
    noPlayerStats: "Player stats are not tracked in this team's league; only team stats are available.",
    all: "All",
    seasonCount: "Matches this season",
    other: "More",
    extra: "Extra stats",
    noMatches: (cat: string | null) => `No matches${cat ? ` with ${cat.toLowerCase()} data` : ""} for these filters.`,
    scored: "Scored", conceded: "Conceded", team: "Team", opponent: "Opponent",
    date: "Date",
    home: "H", away: "A",
    listHelp: "Badges like \"3+ 7/10\" mean at least 3 in 7 of 10 matches.",
    chartHelp: "newest to oldest from left to right. Matches meeting the threshold are green.",
    defaultLine: (n: number, stat: string) => `Default threshold: at least ${n} ${stat.toLowerCase()} in a match. Change it with plus and minus.`,
    customLine: (n: number, stat: string) => `At least ${n} ${stat.toLowerCase()} in a match.`,
    resetLine: (n: number) => `Back to default (${n}+)`,
    player: "Player",
    rate: (n: number) => `Rate (${n}+)`,
    recent: "Recent matches (newest on the left)",
    fromBench: "came off the bench, not counted in the average",
    playerListHelp: (stat: string, n: number, line: number) =>
      `${stat}: the team's last ${n} matches with player data; each player shows only matches they played. The rate is how many of their starts reached at least ${line}. Substitute appearances have a dashed border and are not counted. Click a box for the match, a name for the player page.`,
    playerChartHelp: (stat: string) =>
      `${stat}: starts only, newest to oldest from left to right. Matches meeting the threshold are green. The number in the player list is their number of starts.`,
    noStarters: "No player started in these matches.",
    social: "Latest posts",
  },
);
type T = (typeof M)["tr"];

const PERIOD_KEYS: Period[] = ["FULL", "H1", "H2"];
const VENUE_KEYS: Venue[] = ["all", "home", "away"];
const COMP_KEYS: CompFilter[] = ["all", "league", "europe", "cup"];
const VIEW_KEYS: View[] = ["liste", "grafik"];
const DIR_KEYS: LineDir[] = ["over", "under"];
const opts = <K extends string>(keys: K[], labels: Record<K, string>) => keys.map((key) => ({ key, label: labels[key] }));
const LASTS = [5, 10, 20, 40] as const;
const SEASON = "sezon"; // ?last=sezon → güncel sezonun bütün maçları
const TEAM_CATEGORIES = ALL_CATEGORIES;

const pick = <T extends string>(value: string | undefined, options: readonly { key: T }[], fallback: T): T =>
  options.some((o) => o.key === value) ? (value as T) : fallback;

const shortDateOf = (locale: Locale) => (d: Date) => formatDate(d, locale, { day: "2-digit", month: "2-digit", year: "2-digit" });
const fmtOf = (locale: Locale) => (n: number | null, digits = 2) =>
  n === null ? "–" : formatNumber(n, locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
// Eşik yazımı: en az 3 → "3+", en fazla 2 → "≤2" (adres çubuğunda 2.5 olarak durur)
const lineText = (line: number, dir: LineDir) => (dir === "over" ? `${Math.ceil(line)}+` : `≤${Math.floor(line)}`);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const locale = await getLocale();
  const t = M[locale];
  const data = await withLocale(locale, async () => loadTeamPage(Number((await params).id)));
  if (!data) return { title: { absolute: t.notFound }, robots: { index: false } };
  const name = data.team.name;
  const description = t.metaDescription(name, data.league?.name ?? null);
  return {
    title: { absolute: `${t.metaTitle(name)} · Gokostats` },
    description,
    alternates: { canonical: `/teams/${data.team.id}` },
    openGraph: { title: t.metaTitle(name), description, url: `/teams/${data.team.id}` },
  } satisfies Metadata;
}

function AvgTile({ label, value, tone, locale }: { label: string; value: number | null; tone?: string; locale: Locale }) {
  const fmt = fmtOf(locale);
  return (
    <div className="rounded-2xl border-2 border-foreground bg-secondary px-3 py-3 text-center">
      <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("poster mt-1 text-3xl tabular-nums sm:text-4xl", tone)}>{fmt(value)}</div>
    </div>
  );
}

// Yeşil skala (trendlerle aynı): %80+ koyu yeşil, %60+ açık yeşil, altı gri
const rateTone = (rate: number) =>
  rate >= 0.8 ? "bg-hit-block text-white" : rate >= 0.6 ? "bg-hit/20 text-hit" : "bg-secondary text-muted-foreground";

function LineChips({ title, lines, decimals, locale }: { title: string; lines: LineRate[]; decimals?: boolean; locale: Locale }) {
  if (!lines.length) return null;
  const fmt = fmtOf(locale);
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="w-20 shrink-0 text-muted-foreground">{title}</span>
      {lines.map((l) => (
        <span key={l.line} className={cn("rounded-md px-2.5 py-1 tabular-nums", rateTone(l.total ? l.hits / l.total : 0))}>
          {decimals ? `>${fmt(l.line, 1)}` : `${Math.ceil(l.line)}+`} <strong>{l.hits}/{l.total}</strong>
        </span>
      ))}
    </div>
  );
}

// Grafik başlığı: eşik ± düğmeleri, en az / en fazla, gerçekleşme oranı
function ChartControls({
  line, dir, rate, avg, hrefLine, hrefDir, extra, t, locale,
}: {
  line: number;
  dir: LineDir;
  rate: LineRate;
  avg: number | null;
  hrefLine: (l: number) => string;
  hrefDir: (d: LineDir) => string;
  extra?: React.ReactNode;
  t: T;
  locale: Locale;
}) {
  const fmt = fmtOf(locale);
  const r = rate.total ? rate.hits / rate.total : 0;
  const step = "flex size-7 items-center justify-center rounded-md bg-secondary text-lg font-bold text-muted-foreground hover:text-foreground";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      {extra}
      <Segmented options={opts(DIR_KEYS, t.dirs)} value={dir} href={hrefDir} />
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t.threshold}</span>
        {line > 0.5 ? (
          <Link href={hrefLine(line - 1)} scroll={false} className={step} aria-label={t.lower}>−</Link>
        ) : (
          <span className={cn(step, "opacity-40")}>−</span>
        )}
        <span className="w-8 text-center font-bold tabular-nums">{lineText(line, dir)}</span>
        <Link href={hrefLine(line + 1)} scroll={false} className={step} aria-label={t.raise}>+</Link>
      </div>
      <div className="ml-auto flex items-center gap-4 text-sm">
        <span className="text-muted-foreground">
          {t.avg} <strong className="tabular-nums text-foreground">{fmt(avg)}</strong>
        </span>
        <span className={cn("rounded-md px-2.5 py-1 font-bold tabular-nums", rateTone(r))}>
          {formatPercent(Math.round(r * 100), locale)} ({rate.hits}/{rate.total})
        </span>
      </div>
    </div>
  );
}

// Kulüp kartı: stadyum, teknik direktör, kadro değeri, yaş ortalaması (yalnızca bilinenler). Taktik profili BSD'den.
function ClubCard({ data, t, locale }: { data: NonNullable<Awaited<ReturnType<typeof loadTeamPage>>>; t: T; locale: Locale }) {
  const { info, squad } = data;
  const fmt = fmtOf(locale);
  const facts: { label: string; value: string; sub?: string }[] = [];
  if (info.venueName)
    facts.push({
      label: t.stadium,
      value: info.venueName,
      sub: [info.venueCity, info.venueCapacity ? t.capacity(formatNumber(info.venueCapacity, locale)) : null, info.venueBuiltYear ? t.opened(info.venueBuiltYear) : null]
        .filter(Boolean)
        .join(" · "),
    });
  if (info.managerName)
    facts.push({
      label: t.manager,
      value: info.managerName,
      sub: [info.managerFormation, info.managerProfile ? (t.profile[info.managerProfile] ?? info.managerProfile) : null].filter(Boolean).join(" · ") || undefined,
    });
  const value = formatEur(squad.valueEur, locale);
  if (value) facts.push({ label: t.squadValue, value });
  if (squad.avgAge !== null) facts.push({ label: t.avgAge, value: fmt(squad.avgAge, 1) });
  if (squad.players > 0)
    facts.push({
      label: t.squad,
      value: t.players(squad.players),
      sub: squad.foreigners !== null ? t.foreigners(squad.foreigners) : undefined,
    });
  if (info.country) facts.push({ label: t.country, value: trCountry(info.country, locale) });
  if (!facts.length) return null;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {facts.map((f) => (
        <div key={f.label} className="rounded-2xl border-2 border-foreground bg-white px-4 py-3">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{f.label}</div>
          <div className="mt-1 text-lg font-bold leading-tight">{f.value}</div>
          {f.sub && <div className="mt-0.5 text-sm text-muted-foreground">{f.sub}</div>}
        </div>
      ))}
    </div>
  );
}

interface CompSummary { leagueId: number; name: string; played: number; W: number; D: number; L: number; gf: number; ga: number }

// Bu sezon turnuva turnuva: maç, galibiyet-beraberlik-mağlubiyet, attığı-yediği gol
function seasonSummary(matches: TeamMatch[], teamId: number, locale: Locale): CompSummary[] {
  const byComp = new Map<number, CompSummary>();
  for (const m of matches) {
    if (!m.currentSeason || m.leagueId === undefined || m.homeScore === null || m.awayScore === null) continue;
    const home = m.homeTeamId === teamId;
    const gf = home ? m.homeScore : m.awayScore;
    const ga = home ? m.awayScore : m.homeScore;
    const row = byComp.get(m.leagueId) ?? { leagueId: m.leagueId, name: trLeague(m.competition, locale), played: 0, W: 0, D: 0, L: 0, gf: 0, ga: 0 };
    row.played++;
    row[gf > ga ? "W" : gf < ga ? "L" : "D"]++;
    row.gf += gf;
    row.ga += ga;
    byComp.set(m.leagueId, row);
  }
  return [...byComp.values()].sort((a, b) => b.played - a.played);
}

function SeasonTable({ rows, href, t }: { rows: CompSummary[]; href: (leagueId: number) => string; t: T }) {
  if (!rows.length) return null;
  const total = rows.reduce(
    (t, r) => ({ ...t, played: t.played + r.played, W: t.W + r.W, D: t.D + r.D, L: t.L + r.L, gf: t.gf + r.gf, ga: t.ga + r.ga }),
    { leagueId: 0, name: t.total, played: 0, W: 0, D: 0, L: 0, gf: 0, ga: 0 },
  );
  const cell = "py-2 pl-3 text-right tabular-nums";
  return (
    <Card>
      <CardContent className="pt-6">
        <h2 className="poster mb-3 text-2xl">{t.thisSeason}</h2>
        <div className="pop-scroll overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-2 font-normal">{t.competition}</th>
                <th className="py-2 pl-3 text-right font-normal">{t.matches}</th>
                <th className="py-2 pl-3 text-right font-normal">{t.w}</th>
                <th className="py-2 pl-3 text-right font-normal">{t.d}</th>
                <th className="py-2 pl-3 text-right font-normal">{t.l}</th>
                <th className="py-2 pl-3 text-right font-normal">{t.goals}</th>
              </tr>
            </thead>
            <tbody>
              {[...rows, ...(rows.length > 1 ? [total] : [])].map((r) => (
                <tr key={r.leagueId} className={cn("border-t border-border", r.leagueId === 0 && "font-bold")}>
                  <td className="py-2">
                    {r.leagueId === 0 ? (
                      r.name
                    ) : (
                      <Link href={href(r.leagueId)} scroll={false} className="flex items-center gap-2 font-semibold hover:text-primary">
                        <LeagueLogo id={r.leagueId} name={r.name} size={20} />
                        {r.name}
                      </Link>
                    )}
                  </td>
                  <td className={cn(cell, "font-bold")}>{r.played}</td>
                  <td className={cn(cell, "text-hit")}>{r.W}</td>
                  <td className={cn(cell, "text-muted-foreground")}>{r.D}</td>
                  <td className={cn(cell, "text-miss")}>{r.L}</td>
                  <td className={cell}>
                    {r.gf}-{r.ga}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{t.seasonHelp}</p>
      </CardContent>
    </Card>
  );
}

const stepButton = "flex size-7 items-center justify-center rounded-md border-2 border-foreground bg-white text-lg font-bold hover:bg-[var(--yellow)]";

const RESULT_TONE = { W: "bg-hit-block text-white", D: "bg-secondary text-foreground", L: "bg-miss-block text-white" } as const;
type PageProps = { params: Promise<{ id: string }>; searchParams: Promise<Search> };

export default async function TeamPage(props: PageProps) {
  const locale = await getLocale();
  return withLocale(locale, () => render(props, locale));
}

async function render({ params, searchParams }: PageProps, locale: Locale) {
  const t = M[locale];
  const RESULT_LABEL = { W: t.w, D: t.d, L: t.l } as const;
  const shortDate = shortDateOf(locale);
  const fmt = fmtOf(locale);
  const pctOf = (r: number | null) => (r === null ? "–" : formatPercent(Math.round(r * 100), locale));
  const PERIODS = opts(PERIOD_KEYS, t.periods);
  const VENUES = opts(VENUE_KEYS, t.venues);
  const COMPS = opts(COMP_KEYS, t.comps);
  const VIEWS = opts(VIEW_KEYS, t.views);
  const DIRS = opts(DIR_KEYS, t.dirs);
  const LAST_OPTIONS = [...LASTS.map((n) => ({ key: String(n), label: t.last(n) })), { key: SEASON, label: t.season }];
  const teamId = Number((await params).id);
  const sp = await searchParams;
  const [data, standing, social] = await Promise.all([loadTeamPage(teamId), loadTeamStanding(teamId), loadTeamSocial(teamId)]);
  if (!data) notFound();

  const playersAvailable = data.playerStats.length > 0;
  const tab: Tab = sp.tab === "oyuncu" && playersAvailable ? "oyuncu" : "takim";
  const view = pick<View>(sp.view, VIEWS, "liste");

  const catOptions = TEAM_CATEGORIES.map((c) => ({ ...c, label: statName(c.label, locale) }));
  const category = pick<Category>(sp.cat, catOptions, catOptions[0].key);
  const periodOptions = PERIODS;
  const period = pick<Period>(sp.period, periodOptions, periodOptions[0].key);
  const statOptions = data.playerStats.map((x) => ({ ...x, label: statName(x.label, locale) }));
  const venue = pick<Venue>(sp.venue, VENUES, "all");
  const comp = pick<CompFilter>(sp.comp, COMPS, "all");
  // Tek turnuva (?t=1): takımın oynadığı turnuvalardan biri
  const competitions = [...new Map(data.matches.map((m) => [m.leagueId!, trLeague(m.competition, locale)])).entries()].map(([id, label]) => ({
    id,
    label,
    count: data.matches.filter((m) => m.leagueId === id && m.currentSeason).length,
  }));
  const competitionId = competitions.find((c) => String(c.id) === sp.t)?.id ?? null;
  const seasonOnly = sp.last === SEASON;
  const last = seasonOnly ? Infinity : (LASTS.find((n) => String(n) === sp.last) ?? 10);
  const stat = pick<GridStat>(sp.stat, statOptions, statOptions[0]?.key ?? "goals");
  const side = pick<Side>(sp.side, [{ key: "total" }, { key: "for" }, { key: "against" }], "total");
  const dir = pick<LineDir>(sp.dir, DIRS, "over");
  const lineParam = Number(sp.line);

  const catDef = catOptions.find((c) => c.key === category)!;
  const state = {
    tab, view, cat: category, period, venue, comp, t: competitionId === null ? "" : String(competitionId),
    last: seasonOnly ? SEASON : String(last), stat, side, dir,
    line: sp.line ?? "", player: sp.player ?? "",
  };
  const defaults: Record<string, string | undefined> = {
    tab: "takim", view: "liste", cat: catOptions[0].key, period: periodOptions[0].key, venue: "all", comp: "all", t: "", last: "10",
    stat: statOptions[0]?.key, side: "total", dir: "over", line: "", player: "",
  };
  // Filtre değişince çizgi ortalamaya göre yeniden seçilsin diye line sıfırlanır (yalnızca çizgi düğmeleri korur)
  const href = (change: Partial<typeof state>) => {
    const next = { ...state, line: "", ...change };
    const q = Object.entries(next)
      .filter(([k, v]) => v !== defaults[k])
      .map(([k, v]) => `${k}=${v}`)
      .join("&");
    return `/teams/${teamId}${q ? `?${q}` : ""}`;
  };

  const metrics = teamMetrics(data.matches, teamId, { category, period, venue, comp, last, seasonOnly, competitionId });
  const season = seasonSummary(data.matches, teamId, locale);
  // Ondalıklı kategorilerde (xG) değerler iki basamakla
  const val = (n: number) => (catDef.decimals ? fmt(n) : String(n));

  // Oyuncu sekmesi: oyuncu verisi olan maçlardan son N (yarı filtresi yok, oyuncu verisi maç geneli)
  let gridMatches: typeof data.matches = [];
  let grid: GridRow[] = [];
  if (tab === "oyuncu") {
    gridMatches = data.matches
      .filter((m) => m.hasPlayerData)
      .filter((m) => venue === "all" || (venue === "home") === (m.homeTeamId === teamId))
      .filter((m) => compMatches(m.competitionType, comp))
      .filter((m) => !seasonOnly || m.currentSeason)
      .filter((m) => competitionId === null || m.leagueId === competitionId)
      .slice(0, last);
    grid = await loadPlayerGrid(teamId, gridMatches.map((m) => m.id), stat);
  }

  // Listede: ilk 11'de en az bir maçı olanlar; adı bilinmeyen kayıtlar ("Oyuncu #4501") gösterilmez
  const starters = grid.filter((r) => r.starts > 0 && !/^Oyuncu #\d+$/.test(r.name));
  const matchById = new Map(gridMatches.map((m) => [m.id, m]));

  // Oran: seçilen eşiğe (Top kapma 3+ gibi) ulaştığı ilk 11 maçlarının payı. Eşik listede ± ile değiştirilir (?line=4).
  const basePlayerLine = DEFAULT_PLAYER_LINES[stat] ?? 1;
  const defaultPlayerLine = view === "liste" && Number.isInteger(lineParam) && lineParam >= 1 && lineParam <= 20 ? lineParam : basePlayerLine;
  const rateOf = new Map(starters.map((r) => [r.playerId, lineRate(r.played, defaultPlayerLine)]));
  const listPlayers = starters.sort(
    (x, y) => (rateOf.get(y.playerId) ?? -1) - (rateOf.get(x.playerId) ?? -1) || y.starts - x.starts,
  );

  const catLabel = catOptions.find((c) => c.key === category)!.label;
  const statLabel = statOptions.find((s) => s.key === stat)?.label ?? "";
  const shown = tab === "takim" ? metrics.rows.length : gridMatches.length;
  const forLabel = category === "goals" ? t.scored : t.team;
  const againstLabel = category === "goals" ? t.conceded : t.opponent;
  const opponentOf = (m: TeamMatch) => (m.homeTeamId === teamId ? m.awayName : m.homeName);

  // ----- Takım grafiği -----
  // Topla oynamada toplam yok (hep 100): takımın kendi değeri gösterilir
  const chartSide: Side = catDef.noTotal && side === "total" ? "for" : side;
  const teamValues = metrics.rows.map((r) => (chartSide === "for" ? r.for : chartSide === "against" ? r.against : r.total));
  const teamAvg = chartSide === "for" ? metrics.avgFor : chartSide === "against" ? metrics.avgAgainst : metrics.avgTotal;
  const teamLine = lineParam > 0 ? lineParam : defaultLine(teamAvg);
  const teamDir: LineDir = dir;
  const teamBars: Bar[] = metrics.rows.map((r, i) => ({
    key: r.match.id,
    value: teamValues[i],
    label: shortDate(r.match.eventDate).slice(0, 5),
    sub: `${r.isHome ? t.home : t.away} · ${opponentOf(r.match)}`,
    title: `${r.match.homeName} ${r.match.homeScore}-${r.match.awayScore} ${r.match.awayName} · ${r.match.competition}`,
    href: `/matches/${r.match.id}`,
  }));

  // ----- Oyuncu grafiği: seçilen oyuncunun ilk 11 maçları -----
  const chartPlayers = listPlayers;
  const chosen = chartPlayers.find((r) => String(r.playerId) === sp.player) ?? chartPlayers[0];
  const playerBars: Bar[] = chosen
    ? chosen.played
        .filter((p) => p.started)
        .map((p) => {
          const m = matchById.get(p.matchId)!;
          return {
            key: m.id,
            value: p.value,
            label: shortDate(m.eventDate).slice(0, 5),
            sub: `${m.homeTeamId === teamId ? t.home : t.away} · ${opponentOf(m)}`,
            title: `${m.homeName} ${m.homeScore}-${m.awayScore} ${m.awayName} · ${p.minutes}'`,
            href: `/matches/${m.id}`,
          };
        })
    : [];
  const playerLine = lineParam > 0 ? lineParam : defaultLine(chosen?.avg ?? null);

  return (
    <main className="mx-auto w-full max-w-[92rem] space-y-9 px-4 py-8 sm:px-8 sm:py-12">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SportsTeam",
          name: data.team.name,
          sport: "Soccer",
          url: absoluteUrl(`/teams/${data.team.id}`),
          ...(data.league ? { memberOf: { "@type": "SportsOrganization", name: data.league.name } } : {}),
          ...(data.info.managerName ? { coach: { "@type": "Person", name: data.info.managerName } } : {}),
          ...(data.info.venueName ? { location: { "@type": "Place", name: data.info.venueName, ...(data.info.venueCity ? { address: data.info.venueCity } : {}) } } : {}),
        }}
      />
      {/* Başlık */}
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
          {/* Büyük logo photocard'ı */}
          <span className="photocard size-36 -rotate-3 border-[3px] shadow-[8px_8px_0_var(--blue)] transition-transform hover:rotate-0 sm:size-48">
            <TeamLogo id={data.team.id} name={data.team.name} size={140} className="size-24 sm:size-36" />
          </span>
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">{data.team.name}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-2 font-bold">
              {data.league && (
                <span className="flex items-center gap-2 rounded-full border-2 border-foreground bg-[var(--lilac)] px-3 py-1">
                  <LeagueLogo id={data.league.id} name={data.league.name} size={22} />
                  {data.league.name}
                </span>
              )}
              <Link href={`/compare?a=${data.team.id}`} className="pop rounded-full bg-white px-3 py-1">
                {t.compare}
              </Link>
            </div>
          </div>
        </div>
        {tab === "takim" && metrics.rows.length > 0 && (
          <div className="tiles flex gap-3 text-center">
            {(
              [
                [t.matches, metrics.rows.length, ""],
                [t.w, metrics.record.W, "text-hit"],
                [t.d, metrics.record.D, "text-muted-foreground"],
                [t.l, metrics.record.L, "text-miss"],
              ] as const
            ).map(([label, value, tone]) => (
              <div key={label} className="tile min-w-16 rounded-2xl border-[2.5px] border-foreground bg-white px-3 py-2">
                <div className="poster text-sm text-muted-foreground">{label}</div>
                <div className={cn("poster text-4xl leading-none tabular-nums", tone)}>{value}</div>
              </div>
            ))}
          </div>
        )}
      </header>

      <ClubCard data={data} t={t} locale={locale} />
      {standing && <StandingsCard standing={standing} teamId={teamId} />}
      <SeasonTable rows={season} href={(id) => href({ t: String(id), last: SEASON, comp: "all" })} t={t} />

      {/* Sekmeler */}
      <nav className="flex flex-wrap gap-2.5">
        {(playersAvailable ? (["takim", "oyuncu"] as const) : (["takim"] as const)).map((key) => (
          <Link
            key={key}
            href={href({ tab: key })}
            scroll={false}
            className={cn(
              "poster rounded-full border-2 border-foreground px-5 py-1.5 text-xl transition-transform hover:-rotate-1",
              tab === key ? "-rotate-1 bg-[var(--yellow)] shadow-[3px_3px_0_var(--pink)]" : "bg-white",
            )}
          >
            {key === "takim" ? t.teamTab : t.playerTab}
          </Link>
        ))}
      </nav>
      {!playersAvailable && (
        <p className="text-sm text-muted-foreground">{t.noPlayerStats}</p>
      )}

      {/* Filtreler */}
      <div className="flex flex-wrap gap-2">
        <Segmented options={VIEWS} value={view} href={(k) => href({ view: k })} />
        <Segmented options={VENUES} value={venue} href={(k) => href({ venue: k })} />
        <Segmented options={LAST_OPTIONS} value={state.last} href={(k) => href({ last: k })} />
        {tab === "takim" && periodOptions.length > 1 && <Segmented options={periodOptions} value={period} href={(k) => href({ period: k })} />}
        <Segmented options={COMPS} value={comp} href={(k) => href({ comp: k, t: "" })} />
        {competitions.length > 1 && (
          <FilterSelect
            label={t.competition}
            selected={competitionId === null ? "all" : String(competitionId)}
            groups={[
              { options: [{ value: "all", label: t.all, href: href({ t: "" }) }] },
              {
                title: t.seasonCount,
                options: competitions.map((c) => ({ value: String(c.id), label: c.label, count: c.count, href: href({ t: String(c.id), comp: "all" }) })),
              },
            ]}
          />
        )}
      </div>
      <div className="pb-1.5 pr-1.5">
        {tab === "takim" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Segmented options={CATEGORIES.map((c) => ({ ...c, label: statName(c.label, locale) }))} value={category} href={(k) => href({ cat: k })} />
            <FilterSelect
              label={t.other}
              selected={category}
              groups={[{ title: t.extra, options: EXTRA_CATEGORIES.map((c) => ({ value: c.key, label: statName(c.label, locale), href: href({ cat: c.key }) })) }]}
            />
          </div>
        ) : (
          <Segmented options={statOptions} value={stat} href={(k) => href({ stat: k })} />
        )}
      </div>

      {shown === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            {t.noMatches(tab === "takim" && category !== "goals" ? catLabel : null)}
          </CardContent>
        </Card>
      )}

      {/* Takım: liste */}
      {tab === "takim" && view === "liste" && shown > 0 && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className={cn("grid gap-2", catDef.noTotal ? "grid-cols-2" : "grid-cols-3")}>
              {!catDef.noTotal && <AvgTile label={t.total} value={metrics.avgTotal} locale={locale} />}
              <AvgTile label={forLabel} value={metrics.avgFor} tone="text-hit" locale={locale} />
              <AvgTile label={againstLabel} value={metrics.avgAgainst} locale={locale} />
            </div>
            <div className="space-y-2">
                  {!catDef.noTotal && <LineChips title={t.total} lines={metrics.totalLines} decimals={catDef.decimals} locale={locale} />}
                  <LineChips title={forLabel} lines={metrics.forLines} decimals={catDef.decimals} locale={locale} />
            </div>

            <div className="pop-scroll overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-normal">{t.date}</th>
                    <th className="py-2 pr-3 font-normal">{t.periods.FULL}</th>
                    <th className="hidden py-2 pr-3 font-normal md:table-cell">{t.competition}</th>
                    <th className="py-2 pr-3 text-right font-normal">{forLabel}</th>
                    <th className="py-2 pr-3 text-right font-normal">{againstLabel}</th>
                    {!catDef.noTotal && <th className="py-2 text-right font-normal">{t.total}</th>}
                  </tr>
                </thead>
                <tbody>
                  {metrics.rows.map((r) => {
                    const m = r.match;
                    return (
                      <tr key={m.id} className="border-t border-border">
                        <td className="py-2 pr-3 tabular-nums text-muted-foreground">{shortDate(m.eventDate)}</td>
                        <td className="py-2 pr-3">
                          <Link href={`/matches/${m.id}`} className="flex items-center gap-2 hover:text-primary">
                            {r.result && (
                              <span className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded text-[11px] font-bold", RESULT_TONE[r.result])}>
                                {RESULT_LABEL[r.result]}
                              </span>
                            )}
                            <span className="min-w-0">
                              <span className={cn(r.isHome && "font-semibold")}>{m.homeName}</span>{" "}
                              <strong className="tabular-nums">
                                {m.homeScore}-{m.awayScore}
                              </strong>{" "}
                              <span className={cn(!r.isHome && "font-semibold")}>{m.awayName}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="hidden py-2 pr-3 text-muted-foreground md:table-cell">{m.competition}</td>
                        <td className="py-2 pr-3 text-right font-semibold tabular-nums text-hit">
                          {val(r.for)}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{val(r.against)}</td>
                        {!catDef.noTotal && <td className="py-2 text-right font-bold tabular-nums">{val(r.total)}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">
              {catLabel}
              {period !== "FULL" ? ` · ${PERIODS.find((p) => p.key === period)!.label}` : ""}. {t.listHelp}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Takım: grafik */}
      {tab === "takim" && view === "grafik" && shown > 0 && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            <ChartControls
              line={teamLine}
              dir={teamDir}
              avg={teamAvg}
              rate={lineHitRate(teamValues, teamLine, teamDir)}
              hrefLine={(l) => href({ line: String(l), dir: teamDir })}
              hrefDir={(d) => href({ dir: d, line: String(teamLine) })}
              t={t}
              locale={locale}
              extra={
                <Segmented
                  options={[
                    ...(catDef.noTotal ? [] : [{ key: "total" as const, label: t.total }]),
                    { key: "for" as const, label: forLabel },
                    { key: "against" as const, label: againstLabel },
                  ]}
                  value={chartSide}
                  href={(k) => href({ side: k })}
                />
              }
            />
            <BarChart bars={teamBars} line={teamLine} dir={teamDir} />
            <p className="text-xs text-muted-foreground">
              {catLabel}
              {period !== "FULL" ? ` · ${PERIODS.find((p) => p.key === period)!.label}` : ""}: {t.chartHelp}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Oyuncu: liste. Her oyuncunun yalnızca oynadığı maçlar, boşluksuz ve en yeniden eskiye */}
      {tab === "oyuncu" && view === "liste" && shown > 0 && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            {/* Eşik seçimi: oran ve kutucuk renkleri bu sayıya göre */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border-2 border-foreground bg-secondary px-4 py-2.5 text-sm">
              <span className="poster text-base">{t.threshold}</span>
              <div className="flex items-center gap-2">
                {defaultPlayerLine > 1 ? (
                  <Link href={href({ line: String(defaultPlayerLine - 1) })} scroll={false} className={stepButton} aria-label={t.lower}>−</Link>
                ) : (
                  <span className={cn(stepButton, "opacity-40")}>−</span>
                )}
                <span className="poster w-10 text-center text-2xl tabular-nums">{defaultPlayerLine}+</span>
                <Link href={href({ line: String(defaultPlayerLine + 1) })} scroll={false} className={stepButton} aria-label={t.raise}>+</Link>
              </div>
              <span className="font-medium text-muted-foreground">
                {defaultPlayerLine === basePlayerLine ? t.defaultLine(defaultPlayerLine, statLabel) : t.customLine(defaultPlayerLine, statLabel)}
              </span>
              {defaultPlayerLine !== basePlayerLine && (
                <Link href={href({ line: "" })} scroll={false} className="font-bold underline hover:text-primary">
                  {t.resetLine(basePlayerLine)}
                </Link>
              )}
            </div>
            {/* Tablo: ad sütunu en uzun ada göre genişler (kısaltma yok), sonra oran, maç sayısı ve maç kutuları */}
            <div className="pop-scroll overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="whitespace-nowrap pb-2 pr-6 font-normal">{t.player}</th>
                    <th className="whitespace-nowrap pb-2 pr-6 text-right font-normal">{t.rate(defaultPlayerLine)}</th>
                    <th className="whitespace-nowrap pb-2 pr-6 text-right font-normal">{t.matches}</th>
                    <th className="w-full pb-2 font-normal">{t.recent}</th>
                  </tr>
                </thead>
                <tbody>
                  {listPlayers.map((row) => (
                    <tr key={row.playerId} className="border-t border-border">
                      <td className="whitespace-nowrap py-2 pr-6">
                        <Link href={`/players/${row.playerId}`} className="flex items-center gap-2 font-semibold hover:text-primary">
                          <PlayerPhoto id={row.playerId} name={row.name} size={40} />
                          {row.name}
                        </Link>
                      </td>
                      <td className="py-2 pr-6 text-right font-bold tabular-nums text-hit">{pctOf(rateOf.get(row.playerId) ?? null)}</td>
                      <td className="py-2 pr-6 text-right tabular-nums text-muted-foreground">{row.starts}</td>
                      <td className="py-2">
                        <div className="flex flex-wrap gap-1">
                          {row.played.map((p) => {
                            const m = matchById.get(p.matchId)!;
                            const title = `${m.homeName} ${m.homeScore}-${m.awayScore} ${m.awayName} · ${shortDate(m.eventDate)} · ${p.minutes}'`;
                            const line = defaultPlayerLine;
                            return (
                              <Link
                                key={p.matchId}
                                href={`/matches/${p.matchId}`}
                                title={p.started ? title : `${title} · ${t.fromBench}`}
                                className={cn(
                                  "flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-bold tabular-nums transition-opacity hover:opacity-80",
                                  !p.started
                                    ? "border border-dashed border-border text-muted-foreground/60"
                                    : p.value >= line
                                      ? "bg-hit-block text-white"
                                      : "bg-secondary text-muted-foreground",
                                )}
                              >
                                {p.value}
                              </Link>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{t.playerListHelp(statLabel, gridMatches.length, defaultPlayerLine)}</p>
          </CardContent>
        </Card>
      )}

      {/* Oyuncu: grafik */}
      {tab === "oyuncu" && view === "grafik" && shown > 0 && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            {chosen ? (
              <>
                <ChartControls
                  line={playerLine}
                  dir={dir}
                  avg={chosen.avg}
                  rate={lineHitRate(playerBars.map((b) => b.value), playerLine, dir)}
                  hrefLine={(l) => href({ line: String(l), player: String(chosen.playerId) })}
                  hrefDir={(d) => href({ dir: d, line: String(playerLine), player: String(chosen.playerId) })}
                  t={t}
                  locale={locale}
                  extra={
                    <span className="flex items-center gap-3">
                    <PlayerPhoto id={chosen.playerId} name={chosen.name} size={56} />
                    <FilterSelect
                      label={t.player}
                      selected={String(chosen.playerId)}
                      groups={[
                        {
                          options: chartPlayers.map((r) => ({
                            value: String(r.playerId),
                            label: r.name,
                            count: r.starts,
                            href: href({ player: String(r.playerId) }),
                          })),
                        },
                      ]}
                    />
                    </span>
                  }
                />
                <BarChart bars={playerBars} line={playerLine} dir={dir} />
                <p className="text-xs text-muted-foreground">{t.playerChartHelp(statLabel)}</p>
              </>
            ) : (
              <p className="py-4 text-center text-muted-foreground">{t.noStarters}</p>
            )}
          </CardContent>
        </Card>
      )}

      {social.length > 0 && (
        <section className="space-y-4">
          <h2 className="poster text-2xl">{t.social}</h2>
          <SocialFeed items={social} />
        </section>
      )}
    </main>
  );
}
