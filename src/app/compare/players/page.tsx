// src/app/compare/players/page.tsx
// Oyuncu karşılaştırma: iki oyuncunun son maçlarındaki toplamları, 90 dakikada değerleri, isabet oranları ve son maç
// şeridi. Adres: /compare/players?a=12&b=34&comp=all&last=20. Oyuncular arama kutusuyla seçilir.
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { loadPlayerPage, type PlayerPageData, type PlayerPageGame } from "@/lib/player-page";
import { filterGames, type ProfileComp } from "@/lib/engine/player-profile";
import { comparePlayers, scoreboard, type CompareFormat } from "@/lib/engine/player-compare";
import { ageOn, formatEur, specificPositionName } from "@/lib/engine/player-bio";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SearchBox } from "@/components/search-box";
import { Segmented } from "@/components/segmented";
import { CompareRow } from "@/components/compare-row";
import { CompareTabs } from "@/components/compare-tabs";
import { PlayerPhoto, TeamLogo } from "@/components/entity-image";
import { cn } from "@/lib/utils";
import { statLabel } from "@/lib/stat-labels";
import { getLocale } from "@/i18n/server";
import { withLocale } from "@/i18n/context";
import { defineMessages, formatPercent, type Locale } from "@/i18n/config";

const M = defineMessages(
  {
    all: "Tüm turnuvalar", league: "Lig", europe: "Avrupa",
    metaDesc: "İki futbolcuyu gol, asist, xG, şut, pas, ikili mücadele ve savunma istatistikleriyle 90 dakika başına yan yana karşılaştır.",
    metaPair: (a: string, b: string) => `${a} – ${b} karşılaştırma`, metaTitle: "Oyuncu karşılaştır",
    age: (n: number) => `${n} yaş`, pickFirst: "Birinci oyuncuyu seç", pickSecond: "İkinci oyuncuyu seç",
    change: "Oyuncuyu değiştir", find: "Oyuncu ara",
    chip: (opp: string, min: number, g: number, a: number) => `${opp} · ${min} dk · ${g} gol, ${a} asist`,
    gShort: "G", aShort: "A",
    title: "Oyuncu karşılaştır",
    intro: "İki oyuncu seç; gol, asist, xG, şut, pas, ikili mücadele ve savunma sayılarını 90 dakika başına yan yana incele.",
    swap: "Yer değiştir", same: "Aynı oyuncuyu iki kez seçtin. Karşılaştırmak için farklı bir oyuncu seç.",
    lastN: (n: string) => `Son ${n} maç`,
    recent: "Son maçlar",
    recentSub: "Kutucukta oyuncunun o maçtaki golü ve asisti; yeşil kutucuk gol ya da asist yaptığı maç, soluk olanlar yedek başladığı maçlar.",
    noGames: "Bu filtrelere uyan maç yok.",
    stats: "İstatistikler",
    statsSub:
      "90 dakika değerleri oynanan bütün dakikalardan; isabet oranları en az 5 denemede gösterilir. Detaylı istatistikler (xG, pas, ikili) yalnızca verisi olan maçlardan hesaplanır. Renkli çubuk o satırda önde olan oyuncudur.",
    score: (a: string, sa: number, b: string, sb: number) => `${a} ${sa} satırda, ${b} ${sb} satırda önde.`,
  },
  {
    all: "All competitions", league: "League", europe: "Europe",
    metaDesc: "Compare two footballers side by side per 90 minutes: goals, assists, xG, shots, passes, duels and defending.",
    metaPair: (a: string, b: string) => `${a} vs ${b} comparison`, metaTitle: "Compare players",
    age: (n: number) => `age ${n}`, pickFirst: "Pick the first player", pickSecond: "Pick the second player",
    change: "Change player", find: "Search player",
    chip: (opp: string, min: number, g: number, a: number) => `${opp} · ${min} min · ${g} goals, ${a} assists`,
    gShort: "G", aShort: "A",
    title: "Compare players",
    intro: "Pick two players to compare their goals, assists, xG, shots, passes, duels and defending per 90 minutes side by side.",
    swap: "Swap", same: "You picked the same player twice. Pick a different player to compare.",
    lastN: (n: string) => `Last ${n} matches`,
    recent: "Recent matches",
    recentSub: "Each tile shows the player's goals and assists in that match; green tiles are matches with a goal or assist, faded ones are matches he started on the bench.",
    noGames: "No matches fit these filters.",
    stats: "Stats",
    statsSub:
      "Per 90 values use all minutes played; accuracy rates need at least 5 attempts. Detailed stats (xG, passes, duels) only use matches with data. The coloured bar marks the player ahead on that row.",
    score: (a: string, sa: number, b: string, sb: number) => `${a} leads on ${sa} rows, ${b} on ${sb}.`,
  },
);
type Tx = (typeof M)[Locale];

export const dynamic = "force-dynamic";

type Search = Partial<Record<"a" | "b" | "comp" | "last", string>>;

const compsOf = (t: Tx): { key: ProfileComp; label: string }[] => [
  { key: "all", label: t.all },
  { key: "league", label: t.league },
  { key: "europe", label: t.europe },
];
const LASTS = ["10", "20", "40"] as const;
const POSITIONS: Record<string, string> = { G: "Kaleci", D: "Defans", M: "Orta saha", F: "Forvet" };

const idOf = (v: string | undefined) => (v && /^\d+$/.test(v) ? Number(v) : null);

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const locale = await getLocale();
  const t = M[locale];
  const sp = await searchParams;
  const [a, b] = await withLocale(locale, () =>
    Promise.all([idOf(sp.a), idOf(sp.b)].map((id) => (id ? loadPlayerPage(id) : null))),
  );
  const base = { description: t.metaDesc, alternates: { canonical: "/compare/players" } };
  if (a && b) return { ...base, title: { absolute: `${t.metaPair(a.player.name, b.player.name)} · Gokostats` } };
  return { ...base, title: { absolute: `${t.metaTitle} · Gokostats` } };
}

const dec = (n: number, digits: number, locale: Locale) => (locale === "en" ? n.toFixed(digits) : n.toFixed(digits).replace(".", ","));
const formattersOf = (locale: Locale): Record<CompareFormat, (n: number | null) => string> => ({
  int: (n) => (n === null ? "–" : String(Math.round(n))),
  dec1: (n) => (n === null ? "–" : dec(n, 1, locale)),
  dec2: (n) => (n === null ? "–" : dec(n, 2, locale)),
  pct: (n) => (n === null ? "–" : formatPercent(Math.round(n * 100), locale)),
});

function PlayerSlot({ data, param, locale }: { data: PlayerPageData | null; param: "a" | "b"; locale: Locale }) {
  const t = M[locale];
  const pop = param === "a" ? "var(--blue)" : "var(--pink)";
  const age = data?.profile.dateOfBirth ? ageOn(data.profile.dateOfBirth, new Date()) : null;
  const value = data ? formatEur(data.profile.marketValueEur, locale) : null;
  const general = data ? POSITIONS[data.player.position ?? ""] : undefined;
  const pos = data ? (specificPositionName(data.profile.specificPosition, locale) ?? (general ? statLabel(general, locale) : null)) : null;
  return (
    <div
      style={{ "--pop": pop } as React.CSSProperties}
      className="flex flex-col items-center gap-3 rounded-3xl border-[2.5px] border-foreground bg-card p-5 text-center shadow-[6px_6px_0_var(--pop)]"
    >
      {data ? (
        <Link href={`/players/${data.player.id}`} className="group flex flex-col items-center gap-2">
          <span className={cn("photocard size-28 overflow-hidden border-[3px] transition-transform group-hover:rotate-0 sm:size-32", param === "a" ? "-rotate-3" : "rotate-3")}>
            <PlayerPhoto id={data.player.id} name={data.player.name} size={128} className="size-full object-cover" />
          </span>
          <span className="poster text-3xl leading-none group-hover:underline sm:text-4xl">{data.player.name}</span>
          <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm font-semibold text-muted-foreground">
            {data.team && (
              <span className="flex items-center gap-1.5">
                <TeamLogo id={data.team.id} name={data.team.name} size={16} />
                {data.team.name}
              </span>
            )}
            {pos && <span>{pos}</span>}
            {age !== null && <span>{t.age(age)}</span>}
            {value && <span>{value}</span>}
          </span>
        </Link>
      ) : (
        <>
          <span className="photocard poster size-28 border-[3px] border-dashed text-5xl text-muted-foreground sm:size-32">?</span>
          <p className="poster text-2xl text-muted-foreground">{param === "a" ? t.pickFirst : t.pickSecond}</p>
        </>
      )}
      <SearchBox pickParam={param} pickKind="player" placeholder={data ? t.change : t.find} className="w-full max-w-xs" />
    </div>
  );
}

// Son maçlar: her kutucukta gol ve asist (en yeni solda); ilk 11 dışı maçlar soluk
function GameStrip({ games, t }: { games: PlayerPageGame[]; t: Tx }) {
  return (
    <div className="pop-scroll flex gap-1 overflow-x-auto pb-2 pt-1">
      {games.map((g) => {
        const ga = g.stats.goals + g.stats.assists;
        return (
          <Link
            key={g.matchId}
            href={`/matches/${g.matchId}`}
            title={t.chip(g.opponentName, g.minutes, g.stats.goals, g.stats.assists)}
            className={cn(
              "flex w-11 shrink-0 flex-col items-center gap-0.5 rounded-xl border-2 border-foreground py-1",
              ga > 0 ? "bg-hit-block text-white" : "bg-white",
              !g.started && "opacity-60",
            )}
          >
            <TeamLogo id={g.opponentId} name={g.opponentName} size={20} />
            <span className="poster text-xs leading-none tabular-nums">
              {g.stats.goals}{t.gShort} {g.stats.assists}{t.aShort}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

type PageProps = { searchParams: Promise<Search> };

export default async function ComparePlayersPage(props: PageProps) {
  const locale = await getLocale();
  return withLocale(locale, () => render(props, locale));
}

async function render({ searchParams }: PageProps, locale: Locale) {
  const t = M[locale];
  const COMPS = compsOf(t);
  const formatters = formattersOf(locale);
  const sp = await searchParams;
  const comp = COMPS.find((c) => c.key === sp.comp)?.key ?? "all";
  const last = LASTS.find((n) => n === sp.last) ?? "20";
  const [dataA, dataB] = await Promise.all([idOf(sp.a), idOf(sp.b)].map((id) => (id ? loadPlayerPage(id) : null)));
  const ready = dataA && dataB && dataA.player.id !== dataB.player.id;

  const state: Record<string, string> = { a: sp.a ?? "", b: sp.b ?? "", comp, last };
  const defaults: Record<string, string> = { a: "", b: "", comp: "all", last: "20" };
  const href = (change: Record<string, string>) => {
    const next = { ...state, ...change };
    const q = Object.entries(next)
      .filter(([k, v]) => v !== (defaults[k] ?? ""))
      .map(([k, v]) => `${k}=${v}`)
      .join("&");
    return `/compare/players${q ? `?${q}` : ""}`;
  };

  const filter = { venue: "all" as const, comp, last: Number(last) };
  const gamesA = dataA ? filterGames(dataA.games, filter) : [];
  const gamesB = dataB ? filterGames(dataB.games, filter) : [];
  const keeper = dataA?.player.position === "G" || dataB?.player.position === "G";
  const groups = ready ? comparePlayers(gamesA, gamesB, { goalkeeper: keeper }) : [];
  const score = scoreboard(groups);

  return (
    <main className="mx-auto w-full max-w-[84rem] space-y-9 px-4 py-8 sm:px-8 sm:py-12">
      <div>
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          {t.intro}
        </p>
        <CompareTabs active="players" className="mt-4" />
      </div>

      <div className="grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
        <PlayerSlot data={dataA} param="a" locale={locale} />
        <div className="flex flex-col items-center gap-2">
          <span className="poster -rotate-6 rounded-2xl border-[3px] border-foreground bg-[var(--yellow)] px-4 py-1 text-4xl shadow-[4px_4px_0_var(--ink)]">VS</span>
          {dataA && dataB && (
            <Link href={href({ a: state.b, b: state.a })} scroll={false} className="pop flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold">
              <ArrowLeftRight className="size-4" aria-hidden="true" />
              {t.swap}
            </Link>
          )}
        </div>
        <PlayerSlot data={dataB} param="b" locale={locale} />
      </div>

      {dataA && dataB && dataA.player.id === dataB.player.id && (
        <Card>
          <CardContent className="py-6 text-center text-muted-foreground">{t.same}</CardContent>
        </Card>
      )}

      {ready && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented options={LASTS.map((n) => ({ key: n, label: t.lastN(n) }))} value={last} href={(k) => href({ last: k })} />
            <Segmented options={COMPS} value={comp} href={(k) => href({ comp: k })} />
          </div>

          {/* Son maçlar */}
          <Card>
            <CardHeader className="space-y-1">
              <CardTitle className="text-xl">{t.recent}</CardTitle>
              <p className="text-sm text-muted-foreground">{t.recentSub}</p>
            </CardHeader>
            <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
              {[
                { d: dataA, g: gamesA, pop: "var(--blue)" },
                { d: dataB, g: gamesB, pop: "var(--pink)" },
              ].map(({ d, g, pop }) => (
                <div key={d.player.id} style={{ "--pop": pop } as React.CSSProperties} className="space-y-2 rounded-3xl border-[2.5px] border-foreground bg-secondary/60 p-4 shadow-[5px_5px_0_var(--pop)]">
                  <div className="poster text-2xl leading-none">{d.player.name}</div>
                  {g.length ? <GameStrip games={g} t={t} /> : <p className="py-4 text-center text-muted-foreground">{t.noGames}</p>}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Karşılaştırma tablosu */}
          <Card>
            <CardHeader className="space-y-1">
              <CardTitle className="text-xl">{t.stats}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {t.statsSub}
              </p>
              {score.a + score.b > 0 && (
                <p className="pt-1 font-bold">
                  {t.score(dataA.player.name, score.a, dataB.player.name, score.b)}
                </p>
              )}
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b-2 border-foreground pb-3 sm:gap-4">
                <span className="truncate font-extrabold text-home-text">{dataA.player.name}</span>
                <span className="w-28 sm:w-44" />
                <span className="truncate text-right font-extrabold text-away-text">{dataB.player.name}</span>
              </div>
              {groups.map((g) => (
                <section key={g.title}>
                  <h2 className="poster mb-1 w-fit -rotate-1 rounded-full bg-[var(--yellow)] px-3 py-0.5 text-lg">{statLabel(g.title, locale)}</h2>
                  <div className="divide-y-2 divide-dashed divide-border">
                    {g.rows.map((r) => (
                      <CompareRow key={r.label} label={statLabel(r.label, locale)} a={r.a} b={r.b} format={formatters[r.format]} higherIsBetter={r.better === null ? null : r.better === "high"} />
                    ))}
                  </div>
                </section>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </main>
  );
}
