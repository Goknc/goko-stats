// Sayfa yüklenirken (sunucu veriyi hazırlarken) görünen ekran: logodaki üç sütun sırayla zıplar.
// Bütün sayfalar için ortak; üst menü ve şerit yerinde kalır.
import { getDictionary } from "@/i18n/server";

export default async function Loading() {
  const t = await getDictionary();
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-[92rem] flex-col items-center justify-center gap-6 px-4 py-16" aria-busy="true">
      <div className="pop flex items-end gap-2.5 rounded-3xl bg-white px-8 pb-6 pt-8" role="status" aria-label={t.loading.label}>
        {["h-10", "h-16", "h-24"].map((h, i) => (
          <span
            key={h}
            className={`loading-bar w-6 origin-bottom rounded-md border-[2.5px] border-[var(--ink)] bg-[var(--yellow)] ${h}`}
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
      <p className="poster text-3xl">
        {t.loading.titleA} <span className="text-[var(--pink)]">{t.loading.titleB}</span>
      </p>
      <p className="max-w-md text-center text-sm text-muted-foreground">{t.loading.text}</p>
    </main>
  );
}
