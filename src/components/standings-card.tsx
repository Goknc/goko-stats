// Puan durumu kartı: takımın ligindeki tablo, takımın satırı vurgulu. Uzun tablolarda takımın çevresi gösterilir,
// tamamı "Tüm tablo" ile açılır. Form harfleri (W/D/L) G/B/M olarak.
import Link from "next/link";
import type { TeamStanding, StandingRow } from "@/lib/extras";
import { Card, CardContent } from "@/components/ui/card";
import { LeagueLogo, TeamLogo } from "@/components/entity-image";
import { trLeague, trTeam } from "@/lib/team-names";
import { cn } from "@/lib/utils";
import { getLocale } from "@/i18n/server";
import { defineMessages, type Locale } from "@/i18n/config";

const M = defineMessages(
  {
    team: "Takım", p: "O", w: "G", d: "B", l: "M", goals: "Gol", gd: "Av", pts: "P", form: "Form",
    title: "Puan durumu", place: (pos: number, pts: number) => `${pos}. sıra · ${pts} puan`,
    all: (n: number) => `Tüm tablo (${n} takım)`,
    note: "O: oynadığı maç, Av: averaj, P: puan. Soldaki mavi şerit üst tura ya da Avrupa'ya gidenleri, pembe şerit küme düşenleri gösterir.",
  },
  {
    team: "Team", p: "P", w: "W", d: "D", l: "L", goals: "Goals", gd: "GD", pts: "Pts", form: "Form",
    title: "Standings", place: (pos: number, pts: number) => `${ordinal(pos)} · ${pts} pts`,
    all: (n: number) => `Full table (${n} teams)`,
    note: "P: played, GD: goal difference, Pts: points. The blue stripe on the left marks teams going through or into Europe, the pink stripe marks relegation.",
  },
);
function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${s}`;
}

const FORM: Record<string, { tr: string; tone: string }> = {
  W: { tr: "G", tone: "bg-hit-block text-white" },
  D: { tr: "B", tone: "bg-secondary text-foreground" },
  L: { tr: "M", tone: "bg-miss-block text-white" },
};
const AROUND = 3; // takımın üstünde ve altında gösterilen sıra sayısı

// Bölge rengi (Şampiyonlar Ligi, küme düşme...): satırın sol kenarında ince şerit
const zoneTone = (type: string | null) =>
  type === "relegation" ? "border-l-[var(--pink)]" : type === "qualification" || type === "playoff" ? "border-l-[var(--blue)]" : "border-l-transparent";

function Rows({ rows, teamId, locale }: { rows: StandingRow[]; teamId: number; locale: Locale }) {
  const cell = "py-2 pl-3 text-right tabular-nums";
  return (
    <>
      {rows.map((r) => (
        <tr key={r.teamId} className={cn("border-t border-border", r.teamId === teamId && "bg-[var(--yellow)]/60 font-bold")}>
          <td className={cn("border-l-4 py-2 pl-2 pr-2 tabular-nums", zoneTone(r.zoneType))} title={r.zone ?? undefined}>
            {r.position}
          </td>
          <td className="py-2">
            <Link href={`/teams/${r.teamId}`} className="flex items-center gap-2 hover:text-primary">
              <TeamLogo id={r.teamId} name={r.teamName} size={20} />
              <span className="truncate">{trTeam(r.teamName, locale)}</span>
            </Link>
          </td>
          <td className={cell}>{r.played}</td>
          <td className={cn(cell, "hidden sm:table-cell")}>{r.won}</td>
          <td className={cn(cell, "hidden sm:table-cell")}>{r.drawn}</td>
          <td className={cn(cell, "hidden sm:table-cell")}>{r.lost}</td>
          <td className={cn(cell, "hidden sm:table-cell")}>
            {r.gf}:{r.ga}
          </td>
          <td className={cell}>{r.gf - r.ga > 0 ? `+${r.gf - r.ga}` : r.gf - r.ga}</td>
          <td className={cn(cell, "font-bold")}>{r.pts}</td>
          <td className="hidden py-2 pl-3 md:table-cell">
            <span className="flex justify-end gap-0.5">
              {(r.form ?? "").split("").map((c, i) => (
                <span key={i} className={cn("inline-flex size-5 items-center justify-center rounded text-[11px] font-bold", FORM[c]?.tone ?? "bg-secondary")}>
                  {FORM[c] ? (locale === "en" ? c : FORM[c].tr) : c}
                </span>
              ))}
            </span>
          </td>
        </tr>
      ))}
    </>
  );
}

export async function StandingsCard({ standing, teamId }: { standing: TeamStanding; teamId: number }) {
  const locale = await getLocale();
  const t = M[locale];
  const { rows, team } = standing;
  const idx = rows.findIndex((r) => r.teamId === teamId);
  const start = Math.max(0, Math.min(idx - AROUND, rows.length - (AROUND * 2 + 1)));
  const window = rows.length > AROUND * 2 + 3 ? rows.slice(start, start + AROUND * 2 + 1) : rows;
  const league = trLeague(standing.leagueName, locale);
  const head = (
    <thead>
      <tr className="text-left text-xs text-muted-foreground">
        <th className="py-2 pl-3 font-normal">#</th>
        <th className="py-2 font-normal">{t.team}</th>
        <th className="py-2 pl-3 text-right font-normal">{t.p}</th>
        <th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">{t.w}</th>
        <th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">{t.d}</th>
        <th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">{t.l}</th>
        <th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">{t.goals}</th>
        <th className="py-2 pl-3 text-right font-normal">{t.gd}</th>
        <th className="py-2 pl-3 text-right font-normal">{t.pts}</th>
        <th className="hidden py-2 pl-3 text-right font-normal md:table-cell">{t.form}</th>
      </tr>
    </thead>
  );
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="poster text-2xl">{t.title}</h2>
          <span className="flex items-center gap-2 font-bold">
            <LeagueLogo id={standing.leagueId} name={league} size={20} />
            {league}
            {standing.groupName && ` · ${standing.groupName}`}
          </span>
          <span className="marker ml-auto -rotate-2 rounded-full bg-[var(--yellow)] px-3 text-xl">
            {t.place(team.position, team.pts)}
          </span>
        </div>
        <div className="pop-scroll overflow-x-auto">
          <table className="w-full text-sm">
            {head}
            <tbody>
              <Rows rows={window} teamId={teamId} locale={locale} />
            </tbody>
          </table>
        </div>
        {window.length < rows.length && (
          <details className="mt-3">
            <summary className="cursor-pointer font-bold hover:text-primary">{t.all(rows.length)}</summary>
            <div className="pop-scroll mt-2 overflow-x-auto">
              <table className="w-full text-sm">
                {head}
                <tbody>
                  <Rows rows={rows} teamId={teamId} locale={locale} />
                </tbody>
              </table>
            </div>
          </details>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          {t.note}
        </p>
      </CardContent>
    </Card>
  );
}
