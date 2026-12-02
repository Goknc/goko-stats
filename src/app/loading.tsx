// Sayfa yüklenirken (sunucu veriyi hazırlarken) görünen ekran: logodaki üç sütun sırayla zıplar.
// Bütün sayfalar için ortak; üst menü ve şerit yerinde kalır.
export default function Loading() {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-[92rem] flex-col items-center justify-center gap-6 px-4 py-16" aria-busy="true">
      <div className="pop flex items-end gap-2.5 rounded-3xl bg-white px-8 pb-6 pt-8" role="status" aria-label="Yükleniyor">
        {["h-10", "h-16", "h-24"].map((h, i) => (
          <span
            key={h}
            className={`loading-bar w-6 origin-bottom rounded-md border-[2.5px] border-[var(--ink)] bg-[var(--yellow)] ${h}`}
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
      <p className="poster text-3xl">
        Veriler <span className="text-[var(--pink)]">hazırlanıyor</span>
      </p>
      <p className="max-w-md text-center text-sm text-muted-foreground">
        Maçlar ve son form hesaplanıyor; yoğun günlerde birkaç saniye sürebilir.
      </p>
    </main>
  );
}
