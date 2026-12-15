// Maç detayı, takım trendleri: gruplanmış kart ızgarası (Gol · Takım bazında · Korner · Kart).
// Her kartta iki takımın karnesi: oran, eşik çizgili ilerleme çubuğu ve form şeridi.
// Tek takıma bakan trendlerde başlıkta takımın adı yazar ("Letonya kazandı"); rakibin satırı aynı olayı
// kendi açısından söyler ("Kaybetti") ve karara katılmadığı için daha sakin görünür.
import type { RateSummary, SeriesRow, TeamTrendResult } from "@/lib/analysis";
import type { LineMetric } from "@/lib/engine/line-series";
import { LineTrendCard } from "@/components/line-trend-card";
import { isDeciding } from "@/lib/engine/side";
import { sideCaption, trendTitle } from "@/lib/trend-labels";
import { Badge } from "@/components/ui/badge";
import { FormStrip } from "@/components/form-strip";
import { RatePercent } from "@/components/rate-percent";
import { TeamLogo } from "@/components/entity-image";
import { cn } from "@/lib/utils";
import { defineMessages, formatPercent, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

const M = defineMessages(
  {
    groups: { goals: "Gol", team: "Takım bazında", corners: "Korner", cards: "Kart" },
    standout: "Öne çıkan",
    threshold: "Eşik",
    noData: "Veri yok",
    lowSample: "Az maç",
  },
  {
    groups: { goals: "Goals", team: "By team", corners: "Corners", cards: "Cards" },
    standout: "Standout",
    threshold: "Threshold",
    noData: "No data",
    lowSample: "Few matches",
  },
);

interface Team {
  id: number;
  name: string;
}

interface TeamTrendGridProps {
  trends: TeamTrendResult[];
  home: Team;
  away: Team;
  series?: { home: SeriesRow[]; away: SeriesRow[] }; // verilirse merdivenli trendler yerine sayaçlı kartlar
  defaultSize?: number;
}

// Sayaçlı kartlara dönüşen merdivenli trendler (gol 3+/4+..., korner, kart, takımın golü)
const LADDER_CODES = new Set([
  "O25", "O35", "O45", "O55", "U25", "HT_O15", "H_O15", "H_O25", "A_O15", "A_O25", "C_10", "C_11", "C_12", "K_4", "K_5", "K_6",
]);
const GROUP_METRICS: Record<(typeof GROUPS)[number], LineMetric[]> = {
  goals: ["goals", "htGoals"],
  team: ["teamGoals"],
  corners: ["corners"],
  cards: ["cards"],
};

const GROUPS = ["goals", "team", "corners", "cards"] as const;
function groupOf(m: TeamTrendResult): (typeof GROUPS)[number] {
  if (m.statKey === "totalCorners") return "corners";
  if (m.statKey === "totalCards") return "cards";
  if (m.side) return "team";
  return "goals";
}

export async function TeamTrendGrid({ trends, home, away, series, defaultSize = 10 }: TeamTrendGridProps) {
  const locale = await getLocale();
  const t = M[locale];
  return (
    <div className="space-y-10">
      {GROUPS.map((group) => {
        const items = trends.filter((m) => groupOf(m) === group && !(series && LADDER_CODES.has(m.code)));
        const metrics = series ? GROUP_METRICS[group] : [];
        if (!items.length && !metrics.length) return null;
        return (
          <section key={group} className="space-y-4">
            <h3 className="poster text-xl text-foreground">{t.groups[group]}</h3>
            <div className="grid gap-x-6 gap-y-7 md:grid-cols-2 xl:grid-cols-3">
              {series &&
                metrics.map((metric) => (
                  <LineTrendCard key={metric} metric={metric} home={home} away={away} series={series} defaultSize={defaultSize} />
                ))}
              {items.map((m) => (
                <div
                  key={m.code}
                  className={cn(
                    "rounded-2xl border-2 border-foreground bg-white p-4 sm:p-5",
                    m.recommended && "bg-[#fff6c2] shadow-[5px_5px_0_var(--pink)]",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="poster text-2xl leading-none">{trendTitle(m, home.name, away.name, locale)}</span>
                    {m.recommended && <Badge>{t.standout}</Badge>}
                  </div>
                  <div className="mt-1 text-xs font-medium text-muted-foreground">{t.threshold} {formatPercent(Math.round(m.threshold * 100), locale)}</div>
                  <div className="mt-4 divide-y-2 divide-dashed divide-border">
                    <SideRow team={home} s={m.home} threshold={m.threshold} caption={sideCaption(m, "home", locale)} muted={!isDeciding(m.side, "home")} locale={locale} />
                    <SideRow team={away} s={m.away} threshold={m.threshold} caption={sideCaption(m, "away", locale)} muted={!isDeciding(m.side, "away")} locale={locale} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function SideRow({
  team, s, threshold, caption, muted, locale,
}: { team: Team; s: RateSummary; threshold: number; caption: string | null; muted: boolean; locale: Locale }) {
  const t = M[locale];
  const passes = !s.lowSample && s.rate !== null && s.rate >= threshold;
  return (
    <div className="space-y-2.5 py-4 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <TeamLogo id={team.id} name={team.name} size={28} />
          <span className="min-w-0">
            <span className="block truncate text-base font-extrabold leading-tight">{team.name}</span>
            {caption && <span className="block text-xs font-semibold leading-tight text-muted-foreground">{caption}</span>}
          </span>
        </span>
        <span className="flex shrink-0 items-baseline gap-2">
          <span className="text-sm tabular-nums text-muted-foreground">
            {s.hits}/{s.total}
          </span>
          {s.total === 0 ? (
            <span className="text-sm text-muted-foreground">{t.noData}</span>
          ) : s.lowSample ? (
            <span className="text-sm text-muted-foreground">{t.lowSample}</span>
          ) : (
            <RatePercent
              rate={s.rate}
              locale={locale}
              className={cn("poster text-3xl font-normal", !muted && passes && s.rate !== null && s.rate < 0.9 && "text-hit", muted && "!text-foreground/60 ![animation:none] ![text-shadow:none] !text-3xl")}
            />
          )}
        </span>
      </div>
      {/* Oran çubuğu: dikey çizgi eşik (karara katılmayan satırda eşik çizgisi yok) */}
      <div className="relative h-3.5 rounded-full border-2 border-foreground bg-white">
        <div
          className={cn("h-full rounded-full", muted ? "bg-foreground/25" : passes ? "bg-hit-block" : "bg-[var(--lilac)]")}
          style={{ width: `${Math.round((s.rate ?? 0) * 100)}%` }}
        />
        {!muted && (
          <div
            className="absolute -top-1.5 h-5.5 w-1 rounded-full bg-foreground"
            style={{ left: `${Math.round(threshold * 100)}%` }}
            title={`${t.threshold} ${formatPercent(Math.round(threshold * 100), locale)}`}
          />
        )}
      </div>
      <FormStrip outcomes={s.evidence.map((e) => e.outcome)} labels={s.evidence.map((e) => e.label)} size="lg" locale={locale} />
    </div>
  );
}
