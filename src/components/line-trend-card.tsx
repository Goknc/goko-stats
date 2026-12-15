// Maç detayı, sayaçlı takım kartı: tek kartta bir sayı (toplam gol, ilk yarı golü, takımın golü, korner, kart).
// Çizgi artı/eksi ile, yön (en az / en fazla) ve maç sayısı düğmelerle değişir; iki takımın oranı anında yeniden hesaplanır.
"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { LINE_METRICS, lineResult, type LineDir, type LineMetric, type LineResult } from "@/lib/engine/line-series";
import type { SeriesRow } from "@/lib/analysis";
import { FormStrip } from "@/components/form-strip";
import { RatePercent } from "@/components/rate-percent";
import { TeamLogo } from "@/components/entity-image";
import { useI18n } from "@/i18n/client";
import { defineMessages, formatPercent, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

const SIZES = [5, 10, 15, 20] as const;

const M = defineMessages(
  {
    titles: { goals: "Toplam gol", htGoals: "İlk yarı golü", teamGoals: "Takımın golü", corners: "Toplam korner", cards: "Toplam kart" },
    over: "En az", under: "En fazla",
    lower: "Azalt", raise: "Artır",
    last: (n: number) => `Son ${n}`,
    matches: "Maç sayısı",
    noData: "Veri yok", lowSample: "Az maç",
    threshold: "Eşik",
    standout: "Öne çıkan",
  },
  {
    titles: { goals: "Total goals", htGoals: "First-half goals", teamGoals: "Team goals", corners: "Total corners", cards: "Total cards" },
    over: "At least", under: "At most",
    lower: "Lower", raise: "Raise",
    last: (n: number) => `Last ${n}`,
    matches: "Matches",
    noData: "No data", lowSample: "Few matches",
    threshold: "Threshold",
    standout: "Standout",
  },
);

interface Team {
  id: number;
  name: string;
}

interface LineTrendCardProps {
  metric: LineMetric;
  home: Team;
  away: Team;
  series: { home: SeriesRow[]; away: SeriesRow[] };
  defaultSize: number;
}

const lineText = (line: number, dir: LineDir) => (dir === "over" ? `${line}+` : `≤${line}`);
const passes = (r: LineResult, threshold: number) => !r.lowSample && r.rate !== null && r.rate >= threshold;

export function LineTrendCard({ metric, home, away, series, defaultSize }: LineTrendCardProps) {
  const { locale } = useI18n();
  const t = M[locale];
  const def = LINE_METRICS.find((m) => m.key === metric)!;
  const [line, setLine] = useState(def.line);
  const [dir, setDir] = useState<LineDir>("over");
  const [size, setSize] = useState<number>(SIZES.includes(defaultSize as (typeof SIZES)[number]) ? defaultSize : 10);

  const homeR = lineResult(series.home, metric, line, dir, size);
  const awayR = lineResult(series.away, metric, line, dir, size);
  const standout = passes(homeR, def.threshold) && passes(awayR, def.threshold);
  const step = "flex size-7 items-center justify-center rounded-full transition-colors hover:bg-secondary disabled:opacity-30";

  return (
    <div className={cn("rounded-2xl border-2 border-foreground bg-white p-4 sm:p-5", standout && "bg-[#fff6c2] shadow-[5px_5px_0_var(--pink)]")}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="poster text-2xl leading-none">
          {t.titles[metric]} {lineText(line, dir)}
        </span>
        {standout && <span className="rounded-full bg-foreground px-2 py-0.5 text-xs font-bold text-white">{t.standout}</span>}
      </div>

      {/* Ayarlar: çizgi, yön, maç sayısı */}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <div className="flex items-center gap-1 rounded-full border-2 border-foreground bg-white px-1 py-0.5">
          <button type="button" className={step} onClick={() => setLine((l) => l - 1)} disabled={line <= def.min} aria-label={t.lower}>
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span className="poster w-9 text-center text-lg leading-none tabular-nums">{lineText(line, dir)}</span>
          <button type="button" className={step} onClick={() => setLine((l) => l + 1)} disabled={line >= def.max} aria-label={t.raise}>
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
        <Pills options={[{ key: "over", label: t.over }, { key: "under", label: t.under }]} value={dir} onChange={setDir} />
        <Pills options={SIZES.map((n) => ({ key: n, label: t.last(n) }))} value={size} onChange={setSize} label={t.matches} />
      </div>
      <div className="mt-1.5 text-xs font-medium text-muted-foreground">
        {t.threshold} {formatPercent(Math.round(def.threshold * 100), locale)}
      </div>

      <div className="mt-3 divide-y-2 divide-dashed divide-border">
        <SideRow team={home} r={homeR} threshold={def.threshold} labels={series.home.slice(0, size).map((s) => s.label)} locale={locale} />
        <SideRow team={away} r={awayR} threshold={def.threshold} labels={series.away.slice(0, size).map((s) => s.label)} locale={locale} />
      </div>
    </div>
  );
}

function Pills<T extends string | number>({
  options, value, onChange, label,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  label?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full border-2 border-foreground bg-white p-0.5">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold transition-colors",
            value === o.key ? "bg-foreground text-white" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SideRow({ team, r, threshold, labels, locale }: { team: Team; r: LineResult; threshold: number; labels: string[]; locale: Locale }) {
  const t = M[locale];
  const ok = passes(r, threshold);
  return (
    <div className="space-y-2.5 py-4 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <TeamLogo id={team.id} name={team.name} size={28} />
          <span className="truncate text-base font-extrabold leading-tight">{team.name}</span>
        </span>
        <span className="flex shrink-0 items-baseline gap-2">
          <span className="text-sm tabular-nums text-muted-foreground">
            {r.hits}/{r.total}
          </span>
          {r.total === 0 ? (
            <span className="text-sm text-muted-foreground">{t.noData}</span>
          ) : r.lowSample ? (
            <span className="text-sm text-muted-foreground">{t.lowSample}</span>
          ) : (
            <RatePercent rate={r.rate} locale={locale} className={cn("poster text-3xl font-normal", ok && r.rate !== null && r.rate < 0.9 && "text-hit")} />
          )}
        </span>
      </div>
      <div className="relative h-3.5 rounded-full border-2 border-foreground bg-white">
        <div className={cn("h-full rounded-full", ok ? "bg-hit-block" : "bg-[var(--lilac)]")} style={{ width: `${Math.round((r.rate ?? 0) * 100)}%` }} />
        <div className="absolute -top-1.5 h-5.5 w-1 rounded-full bg-foreground" style={{ left: `${Math.round(threshold * 100)}%` }} />
      </div>
      <FormStrip outcomes={r.outcomes} labels={labels} size="lg" locale={locale} />
    </div>
  );
}
