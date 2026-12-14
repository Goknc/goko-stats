// Oyuncu sayfası: kariyer (takım takım toplamlar) ve transfer geçmişi (zaman çizelgesi).
import { ArrowRight } from "lucide-react";
import type { CareerRow, TransferRow } from "@/lib/player-page";
import { careerStints, formatEur, transferFee, type CareerStint } from "@/lib/engine/player-bio";
import { trTeam } from "@/lib/team-names";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TeamLogo } from "@/components/entity-image";
import { cn } from "@/lib/utils";
import { getLocale } from "@/i18n/server";
import { defineMessages, formatNumber, INTL_LOCALE, type Locale } from "@/i18n/config";

const num = (n: number, locale: Locale) => formatNumber(n, locale);
const rating = (n: number | null, locale: Locale) => (n === null ? "–" : locale === "en" ? n.toFixed(2) : n.toFixed(2).replace(".", ","));

const M = defineMessages(
  {
    national: "Milli takım", seasons: (n: number) => `${n} sezon`, matches: "Maç", goals: "Gol", assists: "Asist", minutes: "Dakika",
    avgRating: "Ort. puan", showSeasons: (n: number) => `Sezon sezon göster (${n})`, hide: "Gizle", season: "Sezon", rating: "Puan",
    career: "Kariyer",
    careerSub: (m: string, g: string, a: string) => `Oynadığı her takımdaki toplamları. Kulüp kariyeri: ${m} maç, ${g} gol, ${a} asist.`,
    transfers: "Transferler", moves: (n: number) => `${n} hareket`, totalFee: (f: string) => ` · toplam bonservis ${f}`,
  },
  {
    national: "National team", seasons: (n: number) => `${n} season${n === 1 ? "" : "s"}`, matches: "Apps", goals: "Goals", assists: "Assists",
    minutes: "Minutes", avgRating: "Avg rating", showSeasons: (n: number) => `Season by season (${n})`, hide: "Hide", season: "Season",
    rating: "Rating", career: "Career",
    careerSub: (m: string, g: string, a: string) => `Totals at every team he has played for. Club career: ${m} apps, ${g} goals, ${a} assists.`,
    transfers: "Transfers", moves: (n: number) => `${n} move${n === 1 ? "" : "s"}`, totalFee: (f: string) => ` · total fees ${f}`,
  },
);

function StintStat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("rounded-xl border-2 border-foreground px-2 py-1.5 text-center", strong ? "bg-[var(--yellow)]" : "bg-white")}>
      <div className="poster text-2xl leading-none tabular-nums">{value}</div>
      <div className="mt-0.5 text-[11px] font-bold text-muted-foreground">{label}</div>
    </div>
  );
}

function Stint({ s, locale }: { s: CareerStint<CareerRow>; locale: Locale }) {
  const t = M[locale];
  const years = s.fromYear === s.toYear ? String(s.toYear || "") : `${s.fromYear}–${s.toYear}`;
  return (
    <li className="rounded-2xl border-2 border-foreground bg-secondary/60 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="photocard size-14">
          <TeamLogo id={s.teamId} name={s.teamName} size={38} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="poster truncate text-2xl leading-none">{s.teamName}</span>
            {s.national && <span className="rounded-full border-2 border-foreground bg-[var(--lilac)] px-2 text-xs font-bold">{t.national}</span>}
          </div>
          <div className="mt-1 text-sm font-semibold text-muted-foreground">
            {t.seasons(s.seasons)}{years && ` · ${years}`}
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
        <StintStat label={t.matches} value={num(s.matches, locale)} />
        <StintStat label={t.goals} value={num(s.goals, locale)} strong={s.goals > 0} />
        <StintStat label={t.assists} value={num(s.assists, locale)} strong={s.assists > 0} />
        <StintStat label={t.minutes} value={num(s.minutes, locale)} />
        <StintStat label={t.avgRating} value={rating(s.avgRating, locale)} />
      </div>
      {s.rows.length > 1 && (
        <details className="group mt-2">
          <summary className="cursor-pointer text-sm font-bold text-muted-foreground hover:text-foreground">
            <span className="group-open:hidden">{t.showSeasons(s.rows.length)}</span>
            <span className="hidden group-open:inline">{t.hide}</span>
          </summary>
          <div className="pop-scroll mt-2 overflow-x-auto">
            <table className="w-full whitespace-nowrap text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-3 font-bold">{t.season}</th>
                  <th className="py-1.5 pr-3 text-right font-bold">{t.matches}</th>
                  <th className="py-1.5 pr-3 text-right font-bold">{t.minutes}</th>
                  <th className="py-1.5 pr-3 text-right font-bold">{t.goals}</th>
                  <th className="py-1.5 pr-3 text-right font-bold">{t.assists}</th>
                  <th className="py-1.5 text-right font-bold">{t.rating}</th>
                </tr>
              </thead>
              <tbody>
                {s.rows.map((r) => (
                  <tr key={`${r.seasonId}-${r.teamId}`} className="border-t border-foreground/15">
                    <td className="max-w-64 truncate py-1.5 pr-3" title={r.seasonName ?? undefined}>
                      {r.seasonName ?? r.leagueName ?? "–"}
                    </td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{r.matches}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums text-muted-foreground">{num(r.minutes, locale)}</td>
                    <td className={cn("py-1.5 pr-3 text-right tabular-nums", r.goals ? "font-bold" : "text-muted-foreground/50")}>{r.goals}</td>
                    <td className={cn("py-1.5 pr-3 text-right tabular-nums", r.assists ? "font-bold" : "text-muted-foreground/50")}>{r.assists}</td>
                    <td className="py-1.5 text-right tabular-nums">{rating(r.avgRating, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </li>
  );
}

export async function CareerCard({ rows, nationalTeamId, className }: { rows: CareerRow[]; nationalTeamId: number | null; className?: string }) {
  const locale = await getLocale();
  const t = M[locale];
  const stints = careerStints(
    rows.map((r) => ({ ...r, teamName: trTeam(r.teamName, locale) })),
    nationalTeamId,
  );
  const clubs = stints.filter((s) => !s.national);
  const sum = (key: "matches" | "goals" | "assists") => clubs.reduce((n, s) => n + s[key], 0);
  return (
    <Card className={className}>
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl">{t.career}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {t.careerSub(num(sum("matches"), locale), num(sum("goals"), locale), num(sum("assists"), locale))}
        </p>
      </CardHeader>
      <CardContent>
        <ul className="pop-scroll max-h-[38rem] space-y-3 overflow-y-auto pr-2">
          {stints.map((s) => (
            <Stint key={s.teamId} s={s} locale={locale} />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export async function TransfersCard({ transfers }: { transfers: TransferRow[] }) {
  const locale = await getLocale();
  const t = M[locale];
  const total = transfers.reduce((n, t) => n + (t.transferType === 3 || t.transferType === null ? (t.feeEur ?? 0) : 0), 0);
  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl">{t.transfers}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {t.moves(transfers.length)}{total > 0 && t.totalFee(formatEur(total, locale) ?? "")}
        </p>
      </CardHeader>
      <CardContent>
        {/* Zaman çizelgesi: solda dikey çizgi, her transfer bir durak */}
        <ol className="pop-scroll relative max-h-[38rem] space-y-4 overflow-y-auto pb-1 pl-6 pr-2 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-0.5 before:bg-foreground/25">
          {transfers.map((t) => {
            const fee = transferFee(t.transferType, t.feeEur, t.feeDescription, locale);
            return (
              <li key={t.id} className="relative">
                <span
                  className={cn(
                    "absolute -left-6 top-1.5 size-4 rounded-full border-2 border-foreground",
                    fee.kind === "paid" ? "bg-[var(--yellow)]" : fee.kind === "loan" ? "bg-[var(--lilac)]" : "bg-white",
                  )}
                  aria-hidden="true"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold tabular-nums text-muted-foreground">
                    {t.date.toLocaleDateString(INTL_LOCALE[locale], { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" })}
                  </span>
                  <span
                    className={cn(
                      "rounded-full border-2 border-foreground px-2.5 py-0.5 text-xs font-bold",
                      fee.kind === "paid" ? "bg-[var(--yellow)] shadow-[2px_2px_0_var(--ink)]" : fee.kind === "loan" ? "bg-[var(--lilac)]" : "bg-white",
                    )}
                  >
                    {fee.text}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    {t.fromTeamId !== null && <TeamLogo id={t.fromTeamId} name={t.fromTeamName ?? ""} size={22} />}
                    {trTeam(t.fromTeamName, locale) ?? "–"}
                  </span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  <span className="flex items-center gap-1.5">
                    {t.toTeamId !== null && <TeamLogo id={t.toTeamId} name={t.toTeamName ?? ""} size={22} />}
                    {trTeam(t.toTeamName, locale) ?? "–"}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
