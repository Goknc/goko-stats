// src/app/compare/page.tsx
// Takım karşılaştırma: iki takımın son maçlardaki formu, öne çıkan sayıları, ortalamaları, maç trendleri ve aralarındaki maçlar.
// Adres: /compare?a=12&b=34&venue=all&comp=all&last=10. Takımlar arama kutusuyla seçilir.
import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { loadTeamPage, type TeamPageMatch } from "@/lib/team-page";
import { loadHeadToHead } from "@/lib/h2h-loader";
import { h2hFilterFromParams, h2hFilterParams } from "@/lib/engine/h2h";
import { teamProfile, type MatchTrendDef, type TeamProfile } from "@/lib/engine/matchup";
import { compMatches, type CompFilter, type Result, type Venue } from "@/lib/engine/team-metrics";
import { TRENDS, trendName } from "@/lib/trend-config";
import { statLabel } from "@/lib/stat-labels";
import { getLocale } from "@/i18n/server";
import { withLocale } from "@/i18n/context";
import { defineMessages, formatPercent, type Locale } from "@/i18n/config";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { H2HCard } from "@/components/h2h-card";
import { SearchBox } from "@/components/search-box";
import { Segmented } from "@/components/segmented";
import { LeagueLogo, TeamLogo } from "@/components/entity-image";
import { cn } from "@/lib/utils";
import { CompareRow } from "@/components/compare-row";
import { CompareTabs } from "@/components/compare-tabs";

export const dynamic = "force-dynamic";

type Search = Partial<Record<"a" | "b" | "venue" | "comp" | "last" | "h2h" | "h2hn", string>>;

const M = defineMessages(
  {
    all: "Tümü", home: "İç saha", away: "Deplasman", allComps: "Tüm turnuvalar", league: "Lig", europe: "Avrupa", cup: "Kupa",
    metaTitle: "Takım karşılaştır",
    metaDesc: "İki futbol takımını son maçlardaki form, gol ve istatistik ortalamaları, maç trendleri ve aralarındaki maçlarla yan yana karşılaştır.",
    pickFirst: "Birinci takımı seç", pickSecond: "İkinci takımı seç", change: "Takımı değiştir", find: "Takım ara",
    title: "Karşılaştır", intro: "İki takım seç; son maçlarını, ortalamalarını ve aralarındaki maçları yan yana incele.",
    swap: "Yer değiştir", same: "Aynı takımı iki kez seçtin. Karşılaştırmak için farklı bir takım seç.",
    lastN: (n: string) => `Son ${n}`,
    formSub: "Seçilen son maçlar. Şeritte en soldaki kutucuk en son maçtır; yeşil galibiyet, sarı beraberlik, pembe mağlubiyet.",
    result: { W: "G", D: "B", L: "M" } as Record<Result, string>,
    noGames: "Bu filtrelere uyan maç yok.",
    ppg: "Maç başına puan", gd: "Gol farkı", cleanSheets: "Gol yemediği maç", blanks: "Gol atamadığı maç",
    firstHalf: (p: React.ReactNode) => <>Gollerinin <strong className="text-foreground">{p}</strong> kadarını ilk yarıda attı</>,
    biggest: "En farklı galibiyeti:",
    avgTitle: "Maç başına ortalamalar",
    avgSub: "Her istatistikte önce takımın kendi ortalaması, altında rakiplerinin ona karşı ortalaması yer alır.",
    winRate: "Galibiyet oranı", scored: "Attığı gol", conceded: "Yediği gol",
    against: (label: string) => `Rakibin: ${label.toLocaleLowerCase("tr")}`,
    trendsTitle: "Maç trendleri", trendsSub: "Her takımın seçilen son maçlarının kaçında gerçekleştiği.",
  },
  {
    all: "All", home: "Home", away: "Away", allComps: "All competitions", league: "League", europe: "Europe", cup: "Cup",
    metaTitle: "Compare teams",
    metaDesc: "Compare two football teams side by side: recent form, goal and stat averages, match trends and their head-to-head.",
    pickFirst: "Pick the first team", pickSecond: "Pick the second team", change: "Change team", find: "Search team",
    title: "Compare", intro: "Pick two teams to see their recent matches, averages and head-to-head side by side.",
    swap: "Swap", same: "You picked the same team twice. Pick a different team to compare.",
    lastN: (n: string) => `Last ${n}`,
    formSub: "The selected recent matches. The leftmost tile is the latest match; green is a win, yellow a draw, pink a defeat.",
    result: { W: "W", D: "D", L: "L" } as Record<Result, string>,
    noGames: "No matches fit these filters.",
    ppg: "Points per match", gd: "Goal difference", cleanSheets: "Clean sheets", blanks: "Failed to score",
    firstHalf: (p: React.ReactNode) => <><strong className="text-foreground">{p}</strong> of their goals came in the first half</>,
    biggest: "Biggest win:",
    avgTitle: "Averages per match",
    avgSub: "For each stat, the team's own average comes first, then its opponents' average against it.",
    winRate: "Win rate", scored: "Goals scored", conceded: "Goals conceded",
    against: (label: string) => `Opponents: ${label.toLowerCase()}`,
    trendsTitle: "Match trends", trendsSub: "How many of each team's selected recent matches it happened in.",
  },
);
type Tx = (typeof M)[Locale];
const venuesOf = (t: Tx): { key: Venue; label: string }[] => [
  { key: "all", label: t.all },
  { key: "home", label: t.home },
  { key: "away", label: t.away },
];
const compsOf = (t: Tx): { key: CompFilter; label: string }[] => [
  { key: "all", label: t.allComps },
  { key: "league", label: t.league },
  { key: "europe", label: t.europe },
  { key: "cup", label: t.cup },
];
const LASTS = ["5", "10", "20"] as const;

// Karşılaştırmada iki takımı birlikte ilgilendiren maç trendleri (tek takıma bakanlar hariç)
const MATCH_TRENDS: MatchTrendDef[] = TRENDS.filter((t) => t.scope === "TEAM" && t.side === null);

const RESULT_TONE: Record<Result, string> = { W: "bg-hit-block text-white", D: "bg-[var(--yellow)] text-foreground", L: "bg-miss-block text-white" };

const pick = <T extends string>(value: string | undefined, options: readonly { key: T }[], fallback: T): T =>
  options.some((o) => o.key === value) ? (value as T) : fallback;
const fmtOf = (locale: Locale) => (n: number | null) =>
  n === null ? "–" : locale === "en" ? n.toFixed(2) : n.toFixed(2).replace(".", ",");
const pctOf = (locale: Locale) => (r: number | null) => (r === null ? "–" : formatPercent(Math.round(r * 100), locale));

export async function generateMetadata() {
  const t = M[await getLocale()];
  return { title: { absolute: `${t.metaTitle} · Gokostats` }, description: t.metaDesc, alternates: { canonical: "/compare" } };
}

type SlotTeam = { id: number; name: string; league: { id: number; name: string } | null };

// Takım seçici: büyük logo photocard'ı, altında arama kutusu. Renk tarafa göre (birinci mavi, ikinci pembe).
function TeamSlot({ team, param, t }: { team: SlotTeam | null; param: "a" | "b"; t: Tx }) {
  const pop = param === "a" ? "var(--blue)" : "var(--pink)";
  return (
    <div
      style={{ "--pop": pop } as React.CSSProperties}
      className="flex flex-col items-center gap-3 rounded-3xl border-[2.5px] border-foreground bg-card p-5 text-center shadow-[6px_6px_0_var(--pop)]"
    >
      {team ? (
        <Link href={`/teams/${team.id}`} className="group flex flex-col items-center gap-2">
          <span className={cn("photocard size-28 border-[3px] transition-transform group-hover:rotate-0 sm:size-32", param === "a" ? "-rotate-3" : "rotate-3")}>
            <TeamLogo id={team.id} name={team.name} size={88} className="size-20 sm:size-[88px]" />
          </span>
          <span className="poster text-3xl leading-none group-hover:underline sm:text-4xl">{team.name}</span>
          {team.league && (
            <span className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
              <LeagueLogo id={team.league.id} name={team.league.name} size={16} />
              {team.league.name}
            </span>
          )}
        </Link>
      ) : (
        <>
          <span className="photocard poster size-28 border-[3px] border-dashed text-5xl text-muted-foreground sm:size-32">?</span>
          <p className="poster text-2xl text-muted-foreground">{param === "a" ? t.pickFirst : t.pickSecond}</p>
        </>
      )}
      <SearchBox pickParam={param} placeholder={team ? t.change : t.find} className="w-full max-w-xs" />
    </div>
  );
}

// Son maçlar şeridi: rakip logosu, skor ve sonuç rengi (en yeni solda)
function RecentStrip({ matches, teamId }: { matches: TeamPageMatch[]; teamId: number }) {
  return (
    <div className="pop-scroll flex gap-1 overflow-x-auto pb-2 pt-2">
      {matches.map((m, i) => {
        const isHome = m.homeTeamId === teamId;
        const f = isHome ? m.homeScore : m.awayScore;
        const a = isHome ? m.awayScore : m.homeScore;
        const result: Result | null = f === null || a === null ? null : f > a ? "W" : f < a ? "L" : "D";
        return (
          <Link
            key={m.id}
            href={`/matches/${m.id}`}
            title={`${m.homeName} ${m.homeScore}-${m.awayScore} ${m.awayName} · ${m.competition}`}
            className={cn(
              "relative flex min-w-[40px] max-w-14 flex-1 basis-0 flex-col items-center gap-0.5 rounded-xl border-2 border-foreground px-0.5 pb-1 pt-1.5 transition-transform hover:-translate-y-1 hover:-rotate-3",
              result === "W" ? "bg-[#b9f5df]" : result === "L" ? "bg-[#ffc2dc]" : "bg-[#fff3a6]",
            )}
          >
            <TeamLogo id={isHome ? m.awayTeamId : m.homeTeamId} name={isHome ? m.awayName : m.homeName} size={24} />
            <span className="poster text-sm leading-none tabular-nums">
              {f}-{a}
            </span>
            {i === 0 && <span className="absolute -right-1 -top-1.5 size-3 rounded-full border-2 border-foreground bg-[var(--yellow)]" />}
          </Link>
        );
      })}
    </div>
  );
}

// Seçilen maçlardan öne çıkan sayılar (takım sayfasındaki verilerle aynı kaynak)
function quickFacts(matches: TeamPageMatch[], teamId: number) {
  let points = 0, cleanSheets = 0, blanks = 0, firstHalf = 0, halves = 0, scored = 0, conceded = 0, games = 0;
  let biggest: { diff: number; text: string } | null = null;
  for (const m of matches) {
    const isHome = m.homeTeamId === teamId;
    const f = isHome ? m.homeScore : m.awayScore;
    const a = isHome ? m.awayScore : m.homeScore;
    if (f === null || a === null) continue;
    games++;
    scored += f;
    conceded += a;
    points += f > a ? 3 : f === a ? 1 : 0;
    if (a === 0) cleanSheets++;
    if (f === 0) blanks++;
    const hf = isHome ? m.homeScoreHt : m.awayScoreHt;
    if (hf !== null) {
      firstHalf += hf;
      halves++;
    }
    if (f - a > (biggest?.diff ?? 0)) biggest = { diff: f - a, text: `${f}-${a} · ${isHome ? m.awayName : m.homeName}` };
  }
  return {
    games,
    pointsPerGame: games ? points / games : null,
    goalDiff: scored - conceded,
    cleanSheets,
    blanks,
    firstHalfShare: scored && halves ? firstHalf / scored : null,
    biggest: biggest?.text ?? null,
  };
}

function Fact({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-2xl border-2 border-foreground px-2 py-2 text-center", highlight ? "bg-[var(--yellow)] shadow-[3px_3px_0_var(--ink)]" : "bg-white")}>
      <div className="poster text-3xl leading-none tabular-nums">{value}</div>
      <div className="mt-1 text-xs font-bold leading-tight text-muted-foreground">{label}</div>
      {sub && <div className="mt-0.5 truncate text-[11px] font-medium text-muted-foreground">{sub}</div>}
    </div>
  );
}

type PageProps = { searchParams: Promise<Search> };

export default async function ComparePage(props: PageProps) {
  const locale = await getLocale();
  return withLocale(locale, () => render(props, locale));
}

async function render({ searchParams }: PageProps, locale: Locale) {
  const t = M[locale];
  const VENUES = venuesOf(t);
  const COMPS = compsOf(t);
  const fmt = fmtOf(locale);
  const pct = pctOf(locale);
  const sp = await searchParams;
  const venue = pick<Venue>(sp.venue, VENUES, "all");
  const comp = pick<CompFilter>(sp.comp, COMPS, "all");
  const last = LASTS.find((n) => n === sp.last) ?? "10";
  const idA = Number(sp.a);
  const idB = Number(sp.b);

  const [dataA, dataB] = await Promise.all([
    Number.isInteger(idA) && idA > 0 ? loadTeamPage(idA) : null,
    Number.isInteger(idB) && idB > 0 ? loadTeamPage(idB) : null,
  ]);
  const ready = dataA && dataB && dataA.team.id !== dataB.team.id;

  const h2hFilter = h2hFilterFromParams(sp);
  const state: Record<string, string> = { a: sp.a ?? "", b: sp.b ?? "", venue, comp, last, ...h2hFilterParams(h2hFilter) };
  const defaults: Record<string, string> = { a: "", b: "", venue: "all", comp: "all", last: "10" };
  const href = (change: Record<string, string | undefined>) => {
    const next = { ...state, ...change };
    const q = Object.entries(next)
      .filter(([k, v]) => v !== undefined && v !== (defaults[k] ?? ""))
      .map(([k, v]) => `${k}=${v}`)
      .join("&");
    return `/compare${q ? `?${q}` : ""}`;
  };

  const filter = { venue, comp, last: Number(last) };
  // Filtreye uyan son maçlar (şerit ve öne çıkan sayılar için; engine/matchup ile aynı seçim)
  const sampleOf = (matches: TeamPageMatch[], teamId: number) =>
    matches
      .filter((m) => venue === "all" || (venue === "home") === (m.homeTeamId === teamId))
      .filter((m) => compMatches(m.competitionType, comp))
      .slice(0, filter.last);

  let pa: TeamProfile | null = null;
  let pb: TeamProfile | null = null;
  if (ready) {
    pa = teamProfile(dataA.matches, dataA.team.id, filter, MATCH_TRENDS);
    pb = teamProfile(dataB.matches, dataB.team.id, filter, MATCH_TRENDS);
  }
  const h2h = ready ? await loadHeadToHead(dataA.team.id, dataB.team.id, new Date(), h2hFilter) : null;

  return (
    <main className="mx-auto w-full max-w-[84rem] space-y-9 px-4 py-8 sm:px-8 sm:py-12">
      <div>
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <p className="mt-3 text-lg text-muted-foreground">{t.intro}</p>
        <CompareTabs active="teams" className="mt-4" />
      </div>

      <div className="grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
        <TeamSlot team={dataA ? { ...dataA.team, league: dataA.league } : null} param="a" t={t} />
        <div className="flex flex-col items-center gap-2">
          <span className="poster -rotate-6 rounded-2xl border-[3px] border-foreground bg-[var(--yellow)] px-4 py-1 text-4xl shadow-[4px_4px_0_var(--ink)]">VS</span>
          {dataA && dataB && (
            <Link href={href({ a: state.b, b: state.a })} scroll={false} className="pop flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold">
              <ArrowLeftRight className="size-4" aria-hidden="true" />
              {t.swap}
            </Link>
          )}
        </div>
        <TeamSlot team={dataB ? { ...dataB.team, league: dataB.league } : null} param="b" t={t} />
      </div>

      {dataA && dataB && dataA.team.id === dataB.team.id && (
        <Card>
          <CardContent className="py-6 text-center text-muted-foreground">{t.same}</CardContent>
        </Card>
      )}

      {ready && pa && pb && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented options={LASTS.map((n) => ({ key: n, label: t.lastN(n) }))} value={last} href={(k) => href({ last: k })} />
            <Segmented options={VENUES} value={venue} href={(k) => href({ venue: k })} />
            <Segmented options={COMPS} value={comp} href={(k) => href({ comp: k })} />
          </div>

          {/* Form: her takım için sonuç karnesi, son maç şeridi ve öne çıkan sayılar */}
          <Card>
            <CardHeader className="space-y-1">
              <CardTitle className="text-xl">Form</CardTitle>
              <p className="text-sm text-muted-foreground">{t.formSub}</p>
            </CardHeader>
            <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
              {[
                { data: dataA, p: pa, pop: "var(--blue)" },
                { data: dataB, p: pb, pop: "var(--pink)" },
              ].map(({ data, p, pop }) => {
                const sample = sampleOf(data.matches, data.team.id);
                const q = quickFacts(sample, data.team.id);
                return (
                  <div
                    key={data.team.id}
                    style={{ "--pop": pop } as React.CSSProperties}
                    className="space-y-3 rounded-3xl border-[2.5px] border-foreground bg-secondary/60 p-4 shadow-[5px_5px_0_var(--pop)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="photocard size-12">
                          <TeamLogo id={data.team.id} name={data.team.name} size={32} />
                        </span>
                        <span className="poster text-2xl leading-none">{data.team.name}</span>
                      </div>
                      <div className="flex gap-1.5">
                        {(["W", "D", "L"] as const).map((r) => (
                          <span key={r} className={cn("poster flex h-9 min-w-12 items-center justify-center gap-1 rounded-full border-2 border-foreground px-2 text-lg", RESULT_TONE[r])}>
                            {p.record[r]}
                            <span className="text-xs">{t.result[r]}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                    {sample.length === 0 ? (
                      <p className="py-4 text-center text-muted-foreground">{t.noGames}</p>
                    ) : (
                      <>
                        <RecentStrip matches={sample} teamId={data.team.id} />
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <Fact label={t.ppg} value={fmt(q.pointsPerGame)} highlight />
                          <Fact label={t.gd} value={`${q.goalDiff > 0 ? "+" : ""}${q.goalDiff}`} />
                          <Fact label={t.cleanSheets} value={`${q.cleanSheets}/${q.games}`} />
                          <Fact label={t.blanks} value={`${q.blanks}/${q.games}`} />
                        </div>
                        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium text-muted-foreground">
                          {q.firstHalfShare !== null && (
                            <span>{t.firstHalf(pct(q.firstHalfShare))}</span>
                          )}
                          {q.biggest && (
                            <span>
                              {t.biggest} <strong className="text-foreground">{q.biggest}</strong>
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Ortalamalar */}
          <Card>
            <CardHeader className="space-y-1">
              <CardTitle className="text-xl">{t.avgTitle}</CardTitle>
              <p className="text-sm text-muted-foreground">{t.avgSub}</p>
            </CardHeader>
            <CardContent>
              <div className="mb-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b-2 border-foreground pb-3 sm:gap-4">
                <span className="flex items-center justify-start gap-2 font-extrabold text-home-text">
                  <TeamLogo id={dataA.team.id} name={dataA.team.name} size={24} />
                  <span className="truncate">{dataA.team.name}</span>
                </span>
                <span className="w-28 sm:w-44" />
                <span className="flex items-center justify-end gap-2 font-extrabold text-away-text">
                  <span className="truncate">{dataB.team.name}</span>
                  <TeamLogo id={dataB.team.id} name={dataB.team.name} size={24} />
                </span>
              </div>
              <div className="divide-y-2 divide-dashed divide-border">
                <CompareRow label={t.winRate} a={pa.games ? pa.record.W / pa.games : null} b={pb.games ? pb.record.W / pb.games : null} format={pct} />
                {pa.categories.map((c, i) => {
                  const cb = pb.categories[i];
                  return (
                    <div key={c.key}>
                      <CompareRow label={c.key === "goals" ? t.scored : statLabel(c.label, locale)} a={c.for} b={cb.for} format={fmt} />
                      <CompareRow
                        label={c.key === "goals" ? t.conceded : t.against(statLabel(c.label, locale))}
                        a={c.against}
                        b={cb.against}
                        format={fmt}
                        higherIsBetter={c.key === "cards" || c.key === "fouls"}
                      />
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Maç trendleri: iki takımın oranı karşılıklı çubuklarla */}
          <Card>
            <CardHeader className="space-y-1">
              <CardTitle className="text-xl">{t.trendsTitle}</CardTitle>
              <p className="text-sm text-muted-foreground">{t.trendsSub}</p>
            </CardHeader>
            <CardContent className="divide-y-2 divide-dashed divide-border">
              {pa.trends.map((tr, i) => {
                const tb = pb.trends[i];
                const cell = (x: typeof tr, side: "a" | "b") => (
                  <div className={cn("flex items-center gap-2 sm:gap-3", side === "a" && "flex-row-reverse")}>
                    <div className={cn("hidden h-4 flex-1 overflow-hidden rounded-full border-2 border-foreground bg-white sm:flex", side === "a" && "justify-end")}>
                      <div className={cn("h-full", (x.rate ?? 0) >= 0.6 ? "bg-hit-block" : "bg-[var(--lilac)]")} style={{ width: `${Math.round((x.rate ?? 0) * 100)}%` }} />
                    </div>
                    <span className={cn("flex shrink-0 items-baseline gap-1.5", side === "a" && "flex-row-reverse")}>
                      <span className={cn("poster w-14 text-2xl tabular-nums", side === "a" && "text-right", (x.rate ?? 0) >= 0.6 && "text-hit")}>{pct(x.rate)}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {x.hits}/{x.total}
                      </span>
                    </span>
                  </div>
                );
                return (
                  <div key={tr.code} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2.5 sm:gap-4">
                    {cell(tr, "a")}
                    <span className="w-28 text-center text-sm font-bold sm:w-44">{trendName(tr.code, locale)}</span>
                    {cell(tb, "b")}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {h2h && (
            <H2HCard
              h={h2h}
              home={dataA.team}
              away={dataB.team}
              // h2h/h2hn önce silinir, sonra yalnızca varsayılandan farklı olanlar yazılır
              filterHref={(f) => href({ h2h: undefined, h2hn: undefined, ...h2hFilterParams(f) })}
            />
          )}
        </>
      )}
    </main>
  );
}
