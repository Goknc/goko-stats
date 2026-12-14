"use client";
// Şeridi sayfa yerleştikten sonra doldurur: önce sabit içerik (fallback), tarayıcı boşa çıkınca /api/ticker.
import { useEffect, useState } from "react";
import { TickerStrip } from "@/components/ticker";
import type { TickerItem } from "@/lib/ticker";
import { useI18n } from "@/i18n/client";

export function DeferredTicker({ fallback }: { fallback: TickerItem[] }) {
  const [items, setItems] = useState(fallback);
  const { locale } = useI18n();

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetch(`/api/ticker?lang=${locale}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: TickerItem[] | null) => {
          if (!cancelled && data?.length) setItems(data);
        })
        .catch(() => {});
    // Sayfa yüklendikten sonra, tarayıcı boştayken (Safari'de requestIdleCallback yok: kısa bir gecikme)
    const start = () => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(load, { timeout: 3000 });
      else setTimeout(load, 1200);
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", start);
    };
  }, [locale]);

  return <TickerStrip items={items} />;
}
