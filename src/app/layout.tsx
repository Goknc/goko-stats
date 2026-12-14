import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { SiteFooter } from "@/components/site-footer";
import { DeferredTicker } from "@/components/deferred-ticker";
import { tickerFallback } from "@/lib/ticker";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { JsonLd } from "@/components/json-ld";
import { I18nProvider } from "@/i18n/client";
import { getLocale } from "@/i18n/server";
// Font (Outfit) projenin içinden (npm paketi): build sırasında Google Fonts'a bağlanmaya gerek kalmaz
import "@fontsource-variable/outfit";
import "@fontsource/anton";
import "@fontsource-variable/caveat";
import "./globals.css";

const META = {
  tr: {
    description: SITE_DESCRIPTION,
    keywords: ["futbol istatistikleri", "maç analizi", "skor tahmini", "takım formu", "oyuncu istatistikleri", "xG", "karşılaştırma"],
    ogLocale: "tr_TR",
  },
  en: {
    description:
      "Football stats and match analysis: team and player trends, form tables, score predictions, goal and assist chances, team and player comparisons.",
    keywords: ["football stats", "match analysis", "score prediction", "team form", "player stats", "xG", "comparison"],
    ogLocale: "en_GB",
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const m = META[await getLocale()];
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
    description: m.description,
    applicationName: SITE_NAME,
    keywords: [...m.keywords],
    openGraph: { type: "website", siteName: SITE_NAME, locale: m.ogLocale, description: m.description },
    twitter: { card: "summary_large_image" },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    formatDetection: { telephone: false },
  };
}

// Arama motorları için site bilgisi (yapılandırılmış veri)
const siteJsonLd = (locale: "tr" | "en") => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: locale === "en" ? "en-GB" : "tr-TR",
  description: META[locale].description,
  potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/search?q={search_term_string}`, "query-input": "required name=search_term_string" },
});

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html lang={locale} className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <JsonLd data={siteJsonLd(locale)} />
        <I18nProvider locale={locale}>
          <Suspense fallback={null}>
            <AppHeader ticker={<DeferredTicker fallback={tickerFallback(locale)} />} />
          </Suspense>
          <div className="flex-1">{children}</div>
          <SiteFooter />
        </I18nProvider>
      </body>
    </html>
  );
}
