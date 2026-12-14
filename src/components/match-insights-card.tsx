// Maç içgörüleri kartı: kısa yorumlar, iki takımın gol atabilecek ve asist yapabilecek oyuncuları (olasılıkla),
// önemli eksikler. Olasılıklar eğitilmiş oyuncu modelinden (lib/match-insights).
import Link from "next/link";
import type { MatchInsights, PlayerPick, TeamInsights } from "@/lib/match-insights";
import type { LineupSource } from "@/lib/lineup";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlayerPhoto, TeamLogo } from "@/components/entity-image";
import { defineMessages, formatPercent, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

const M = defineMessages(
  {
    sources: {
      CONFIRMED: "kesin ilk 11",
      PREDICTED: "tahmini ilk 11",
      PREVIOUS: "önceki maçın ilk 11'i",
      ESTIMATED: "tahmini ilk 11",
      SQUAD: "kadro listesi",
      NONE: "kadro yok",
    } as Record<LineupSource, string>,
    canScore: "Gol atabilir",
    canAssist: "Asist yapabilir",
    noData: "Bu takımın ilk 11'i için yeterli oyuncu verisi yok.",
    missing: "Önemli eksikler",
    share: (p: string) => `hücum payı ${p}`,
    title: "Maç içgörüleri",
    intro: "Form, puan durumu ve aralarındaki maçlardan öne çıkanlar ile skor modelinin beklentisi.",
    players:
      "Oyuncu olasılıkları, 110 bini aşkın oyuncu-maç satırıyla eğitilmiş bir modelden gelir: takımın bu maçtaki gol beklentisi, oyuncunun son maçlardaki xG, xA, şut ve kilit pas oranları ile ilk 11'deki payı. Yüzde, oyuncunun ilk 11'de başlarsa en az bir gol ya da asist yapma olasılığıdır.",
    notConfirmed: " Kadrolar kesinleşmedi; kesin kadro açıklanınca tahminler güncellenir.",
    noAdvice: "Bahis tavsiyesi değildir.",
  },
  {
    sources: {
      CONFIRMED: "confirmed XI",
      PREDICTED: "predicted XI",
      PREVIOUS: "previous match's XI",
      ESTIMATED: "predicted XI",
      SQUAD: "squad list",
      NONE: "no squad",
    },
    canScore: "Could score",
    canAssist: "Could assist",
    noData: "Not enough player data for this team's starting XI.",
    missing: "Key absences",
    share: (p: string) => `attack share ${p}`,
    title: "Match insights",
    intro: "Highlights from form, the table and previous meetings, plus what the score model expects.",
    players:
      "Player probabilities come from a model trained on more than 110,000 player-match rows: the team's expected goals in this match and the player's recent xG, xA, shot and key-pass rates and share within the starting XI. The percentage is the chance of at least one goal (or assist) if the player starts.",
    notConfirmed: " Line-ups are not confirmed yet; predictions update once the official XIs are out.",
    noAdvice: "Not betting advice.",
  },
);
type T = (typeof M)["tr"];

function PickRow({ p, value, tone, locale }: { p: PlayerPick; value: number; tone: string; locale: Locale }) {
  const pct = (x: number) => formatPercent(Math.round(x * 100), locale);
  return (
    <li>
      <Link href={`/players/${p.id}`} className="group flex items-center gap-2.5">
        <span className="photocard shrink-0 overflow-hidden">
          <PlayerPhoto id={p.id} name={p.name} size={34} className="size-[34px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold group-hover:underline">{p.name}</span>
          <span className="mt-1 block h-2 overflow-hidden rounded-full border border-foreground bg-white">
            <span className="block h-full" style={{ width: `${Math.min(100, value * 100 * 1.6)}%`, background: tone }} />
          </span>
        </span>
        <span className="poster w-14 text-right text-2xl tabular-nums">{pct(value)}</span>
      </Link>
    </li>
  );
}

function TeamColumn({ t, tone, tx, locale }: { t: TeamInsights; tone: string; tx: T; locale: Locale }) {
  const pct = (x: number) => formatPercent(Math.round(x * 100), locale);
  return (
    <div className="space-y-4 rounded-2xl border-2 border-foreground bg-secondary/40 p-4">
      <div className="flex items-center gap-2">
        <TeamLogo id={t.teamId} name={t.name} size={28} />
        <h3 className="poster truncate text-2xl">{t.name}</h3>
        <span className="ml-auto shrink-0 text-xs font-semibold text-muted-foreground">{tx.sources[t.source]}</span>
      </div>
      {t.scorers.length > 0 ? (
        <>
          <div>
            <div className="marker text-xl leading-none text-[var(--purple)]">{tx.canScore}</div>
            <ul className="mt-2 space-y-2">
              {t.scorers.map((p) => (
                <PickRow key={p.id} p={p} value={p.goal} tone={tone} locale={locale} />
              ))}
            </ul>
          </div>
          <div>
            <div className="marker text-xl leading-none text-[var(--purple)]">{tx.canAssist}</div>
            <ul className="mt-2 space-y-2">
              {t.assisters.slice(0, 3).map((p) => (
                <PickRow key={p.id} p={p} value={p.assist} tone={tone} locale={locale} />
              ))}
            </ul>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{tx.noData}</p>
      )}
      {t.missing.length > 0 && (
        <div>
          <div className="text-sm font-bold">{tx.missing}</div>
          <ul className="mt-1 space-y-1 text-sm">
            {t.missing.slice(0, 4).map((m) => (
              <li key={m.id} className="flex items-baseline gap-2">
                <Link href={`/players/${m.id}`} className="font-semibold hover:underline">
                  {m.name}
                </Link>
                <span className="truncate text-xs text-muted-foreground">{m.reason}</span>
                <span className="ml-auto shrink-0 text-xs font-bold tabular-nums">{tx.share(pct(m.share))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export async function MatchInsightsCard({ insights }: { insights: MatchInsights }) {
  const locale = await getLocale();
  const t = M[locale];
  const hasPlayers = insights.home.scorers.length > 0 || insights.away.scorers.length > 0;
  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl">{t.title}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {t.intro}
          {hasPlayers && (
            <>
              {" "}
              {t.players}
              {!insights.confirmed && t.notConfirmed}
            </>
          )}{" "}
          {t.noAdvice}
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {insights.sections.length > 0 && (
          <div className="grid gap-4 lg:grid-cols-3">
            {insights.sections.map((sec, i) => (
              <section
                key={sec.title}
                style={{ "--pop": ["var(--blue)", "var(--purple)", "var(--pink)"][i % 3] } as React.CSSProperties}
                className="rounded-2xl border-2 border-foreground bg-white p-4 shadow-[4px_4px_0_var(--pop)]"
              >
                <h3 className="poster mb-2 w-fit -rotate-1 rounded-full bg-[var(--yellow)] px-3 py-0.5 text-lg">{sec.title}</h3>
                <ul className="space-y-2 text-[0.95rem] leading-snug">
                  {sec.items.map((n) => (
                    <li key={n} className="flex gap-2">
                      <span className="text-[var(--pink)]" aria-hidden="true">
                        ✦
                      </span>
                      <span>{n}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
        {hasPlayers && (
          <div className="grid gap-4 lg:grid-cols-2">
            <TeamColumn t={insights.home} tone="var(--blue)" tx={t} locale={locale} />
            <TeamColumn t={insights.away} tone="var(--pink)" tx={t} locale={locale} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
