// src/lib/status.ts
// BSD durum değerlerini ekran etiketine çevirir
const LABELS = {
  tr: { notstarted: "", inprogress: "Canlı", finished: "Bitti", postponed: "Ertelendi", cancelled: "İptal", canceled: "İptal", unresolved: "Sonuç yok" },
  en: { notstarted: "", inprogress: "Live", finished: "FT", postponed: "Postponed", cancelled: "Cancelled", canceled: "Cancelled", unresolved: "No result" },
} as Record<"tr" | "en", Record<string, string>>;

// Bilinmeyen durum olduğu gibi döner (cancelled ve canceled aynı durum, iki yazımla geliyor)
export function statusLabel(status: string, locale: "tr" | "en" = "tr"): string {
  return LABELS[locale][status] ?? status;
}
