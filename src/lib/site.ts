// src/lib/site.ts
// Sitenin tam adresi (sitemap, canonical, paylaşım görselleri ve yapılandırılmış veri için).
// Sıra: NEXT_PUBLIC_SITE_URL (kendi alan adı) → Vercel'in üretim adresi → yerel geliştirme.
export const SITE_NAME = "Gokostats";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/$/, "");

export const absoluteUrl = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

export const SITE_DESCRIPTION =
  "Futbol istatistikleri ve maç analizi: takım ve oyuncu trendleri, form tabloları, skor tahmini, gol ve asist olasılıkları, takım ve oyuncu karşılaştırma.";

// Site haritası parçaları (app/sitemap.ts üretir, app/robots.ts listeler)
export const SITEMAP_IDS = ["pages", "teams", "players", "matches"] as const;
