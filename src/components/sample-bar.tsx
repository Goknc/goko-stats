// Analiz ayarı çubuğu: son 10/15/20 maç · takım ve oyuncu form türü · öne çıkma eşiği.
// Seçimler adres çubuğuna yazılır (?n=20&team=all&player=venue&esik=70) ve yalnızca bu sayfaya uygulanır.
import Link from "next/link";
import { isDefaultSample, THRESHOLD_OPTIONS, type SampleMode, type SampleSettings } from "@/lib/app-settings";
import { cn } from "@/lib/utils";
import { defineMessages, formatPercent, type Locale } from "@/i18n/config";

const M = defineMessages(
  {
    venue: "İç / Dış saha",
    all: "Genel",
    last: (n: number) => `Son ${n}`,
    defaultThreshold: "Varsayılan",
    form: "Form",
    teams: "Takımlar",
    players: "Oyuncular",
    threshold: "Eşik",
    custom: "Özel seçim",
    reset: "Varsayılana dön",
    defaults: "Varsayılan ayarlar seçili",
    helpDefault:
      "Eşik, bir istatistiğin öne çıkması için son maçlarda en az hangi oranda gerçekleşmesi gerektiğini belirler. Varsayılan ayarda her istatistik kendi eşiğini kullanır (%50–70); buradan hepsi için tek bir eşik seçebilirsin.",
    helpCustom: (t: number) => `Bütün istatistiklerde tek eşik uygulanıyor: son maçların en az %${t} kadarında gerçekleşenler öne çıkıyor.`,
  },
  {
    venue: "Home / Away",
    all: "All",
    last: (n: number) => `Last ${n}`,
    defaultThreshold: "Default",
    form: "Form",
    teams: "Teams",
    players: "Players",
    threshold: "Threshold",
    custom: "Custom",
    reset: "Back to default",
    defaults: "Default settings",
    helpDefault:
      "The threshold sets how often a stat must have happened in recent matches to stand out. By default each stat uses its own threshold (50–70%); here you can pick a single threshold for all of them.",
    helpCustom: (t: number) => `One threshold applies to every stat: those that happened in at least ${t}% of recent matches stand out.`,
  },
);

export const SAMPLE_SIZE_OPTIONS = [10, 15, 20] as const;

interface SampleBarProps {
  value: SampleSettings; // bu sayfada kullanılan
  defaults: SampleSettings;
  hrefFor: (next: SampleSettings) => string;
  modes?: boolean; // takım / oyuncu form türü seçicileri (maç detayı); kapalıysa yalnızca maç sayısı ve eşik
  locale?: Locale;
}

export function Segment<T extends string | number>({
  label, options, current, href,
}: { label: string; options: { value: T; text: string }[]; current: T; href: (v: T) => string }) {
  return (
    // Mobilde etiket üstte, seçenekler altında (etiketler hizalı kalır); geniş ekranda yan yana
    <div className="flex flex-col items-start gap-1 text-sm sm:flex-row sm:items-center sm:gap-2">
      <span className="poster text-base">{label}</span>
      <div className="flex flex-wrap rounded-2xl border-2 border-foreground bg-white p-1 shadow-[3px_3px_0_var(--ink)] sm:rounded-3xl">
        {options.map((o) => (
          <Link
            key={o.value}
            href={href(o.value)}
            scroll={false}
            className={cn(
              "rounded-full px-2.5 py-1 font-bold whitespace-nowrap transition-colors sm:px-3.5",
              current === o.value ? "bg-foreground text-white" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.text}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function SampleBar({ value, defaults, hrefFor, modes = true, locale = "tr" }: SampleBarProps) {
  const t = M[locale];
  const MODES: { value: SampleMode; text: string }[] = [
    { value: "venue", text: t.venue },
    { value: "all", text: t.all },
  ];
  const custom = !isDefaultSample(value, defaults);
  const sizes = SAMPLE_SIZE_OPTIONS.map((n) => ({ value: n as number, text: t.last(n) }));
  if (!SAMPLE_SIZE_OPTIONS.includes(value.size as (typeof SAMPLE_SIZE_OPTIONS)[number])) sizes.push({ value: value.size, text: t.last(value.size) });
  // 0 = varsayılan (her istatistiğin kendi eşiği)
  const thresholds = [{ value: 0, text: t.defaultThreshold }, ...THRESHOLD_OPTIONS.map((x) => ({ value: x as number, text: formatPercent(x, locale) }))];

  return (
    <div className="space-y-3 rounded-3xl border-[2.5px] border-foreground bg-[var(--lilac)] px-4 py-3 shadow-[5px_5px_0_var(--ink)]">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Segment label={t.form} options={sizes} current={value.size} href={(size) => hrefFor({ ...value, size })} />
        {modes && (
          <>
            <Segment label={t.teams} options={MODES} current={value.teamMode} href={(teamMode) => hrefFor({ ...value, teamMode })} />
            <Segment label={t.players} options={MODES} current={value.playerMode} href={(playerMode) => hrefFor({ ...value, playerMode })} />
          </>
        )}
        <Segment
          label={t.threshold}
          options={thresholds}
          current={value.threshold ?? 0}
          href={(x) => hrefFor({ ...value, threshold: x === 0 ? null : x })}
        />
        <div className="ml-auto flex items-center gap-3 text-sm">
          {custom ? (
            <>
              <span className="rounded-full border-2 border-foreground bg-[var(--yellow)] px-2.5 py-0.5 text-xs font-bold">{t.custom}</span>
              <Link href={hrefFor(defaults)} scroll={false} className="font-bold underline hover:text-primary">
                {t.reset}
              </Link>
            </>
          ) : (
            <span className="marker text-xl">{t.defaults}</span>
          )}
        </div>
      </div>
      <p className="text-sm font-medium text-foreground/75">
        {value.threshold === null ? t.helpDefault : t.helpCustom(value.threshold)}
      </p>
    </div>
  );
}
