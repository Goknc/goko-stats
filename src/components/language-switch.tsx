"use client";
// Dil seçici: TR / EN düğmeleri (alt bilgide ve mobil menüde)
import { LOCALES, LOCALE_NAMES } from "@/i18n/config";
import { useI18n, useSetLocale } from "@/i18n/client";
import { cn } from "@/lib/utils";

export function LanguageSwitch({ className }: { className?: string }) {
  const { locale, t } = useI18n();
  const setLocale = useSetLocale();
  return (
    <div role="group" aria-label={t.footer.language} className={cn("flex w-fit gap-1 rounded-full border-2 border-white/40 p-1", className)}>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          title={LOCALE_NAMES[l]}
          aria-pressed={locale === l}
          onClick={() => locale !== l && setLocale(l)}
          className={cn(
            "poster rounded-full px-3 py-0.5 text-sm uppercase transition-colors",
            locale === l ? "bg-[var(--yellow)] text-foreground" : "text-white/80 hover:bg-white/10 hover:text-white",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
