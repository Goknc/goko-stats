// Puan durumu kartı: takımın ligindeki tablo, takımın satırı vurgulu. Uzun tablolarda takımın çevresi gösterilir,
// tamamı "Tüm tablo" ile açılır. Form harfleri (W/D/L) G/B/M olarak.
import Link from "next/link";
import type { TeamStanding, StandingRow } from "@/lib/extras";
import { Card, CardContent } from "@/components/ui/card";
import { LeagueLogo, TeamLogo } from "@/components/entity-image";
import { trLeague, trTeam } from "@/lib/team-names";
import { cn } from "@/lib/utils";

const FORM: Record<string, { label: string; tone: string }> = {
  W: { label: "G", tone: "bg-hit-block text-white" },
  D: { label: "B", tone: "bg-secondary text-foreground" },
  L: { label: "M", tone: "bg-miss-block text-white" },
};
const AROUND = 3; // takımın üstünde ve altında gösterilen sıra sayısı

// Bölge rengi (Şampiyonlar Ligi, küme düşme...): satırın sol kenarında ince şerit
const zoneTone = (type: string | null) =>
  type === "relegation" ? "border-l-[var(--pink)]" : type === "qualification" || type === "playoff" ? "border-l-[var(--blue)]" : "border-l-transparent";

function Rows({ rows, teamId }: { rows: StandingRow[]; teamId: number }) {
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
              <span className="truncate">{trTeam(r.teamName)}</span>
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
                  {FORM[c]?.label ?? c}
                </span>
              ))}
            </span>
          </td>
        </tr>
      ))}
    </>
  );
}

export function StandingsCard({ standing, teamId }: { standing: TeamStanding; teamId: number }) {
  const { rows, team } = standing;
  const idx = rows.findIndex((r) => r.teamId === teamId);
  const start = Math.max(0, Math.min(idx - AROUND, rows.length - (AROUND * 2 + 1)));
  const window = rows.length > AROUND * 2 + 3 ? rows.slice(start, start + AROUND * 2 + 1) : rows;
  const league = trLeague(standing.leagueName);
  const head = (
    <thead>
      <tr className="text-left text-xs text-muted-foreground">
        <th className="py-2 pl-3 font-normal">#</th>
        <th className="py-2 font-normal">Takım</th>
        <th className="py-2 pl-3 text-right font-normal">O</th>
        <th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">G</th>
        <th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">B</th>
        <th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">M</th>
        <th className="hidden py-2 pl-3 text-right font-normal sm:table-cell">Gol</th>
        <th className="py-2 pl-3 text-right font-normal">Av</th>
        <th className="py-2 pl-3 text-right font-normal">P</th>
        <th className="hidden py-2 pl-3 text-right font-normal md:table-cell">Form</th>
      </tr>
    </thead>
  );
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="poster text-2xl">Puan durumu</h2>
          <span className="flex items-center gap-2 font-bold">
            <LeagueLogo id={standing.leagueId} name={league} size={20} />
            {league}
            {standing.groupName && ` · ${standing.groupName}`}
          </span>
          <span className="marker ml-auto -rotate-2 rounded-full bg-[var(--yellow)] px-3 text-xl">
            {team.position}. sıra · {team.pts} puan
          </span>
        </div>
        <div className="pop-scroll overflow-x-auto">
          <table className="w-full text-sm">
            {head}
            <tbody>
              <Rows rows={window} teamId={teamId} />
            </tbody>
          </table>
        </div>
        {window.length < rows.length && (
          <details className="mt-3">
            <summary className="cursor-pointer font-bold hover:text-primary">Tüm tablo ({rows.length} takım)</summary>
            <div className="pop-scroll mt-2 overflow-x-auto">
              <table className="w-full text-sm">
                {head}
                <tbody>
                  <Rows rows={rows} teamId={teamId} />
                </tbody>
              </table>
            </div>
          </details>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          O: oynadığı maç, Av: averaj, P: puan. Soldaki mavi şerit üst tura ya da Avrupa&apos;ya gidenleri, pembe şerit küme düşenleri gösterir.
        </p>
      </CardContent>
    </Card>
  );
}
