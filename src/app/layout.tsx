import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { SiteFooter } from "@/components/site-footer";
import { DeferredTicker } from "@/components/deferred-ticker";
import { TICKER_FALLBACK } from "@/lib/ticker";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { JsonLd } from "@/components/json-ld";
import { I18nProvider } from "@/i18n/client";
import { getLocale } from "@/i18n/server";
// Font (Outfit) projenin içinden (npm paketi): build sırasında Google Fonts'a bağlanmaya gerek kalmaz
import "@fontsource-variable/outfit";
import "@fontsource/anton";
import "@fontsource-variable/caveat";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["futbol istatistikleri", "maç analizi", "skor tahmini", "takım formu", "oyuncu istatistikleri", "xG", "karşılaştırma"],
  openGraph: { type: "website", siteName: SITE_NAME, locale: "tr_TR", description: SITE_DESCRIPTION },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  formatDetection: { telephone: false },
};

// Arama motorları için site bilgisi (yapılandırılmış veri)
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: "tr-TR",
  description: SITE_DESCRIPTION,
  potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/search?q={search_term_string}`, "query-input": "required name=search_term_string" },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html lang={locale} className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <JsonLd data={SITE_JSON_LD} />
        <I18nProvider locale={locale}>
          <Suspense fallback={null}>
            <AppHeader ticker={<DeferredTicker fallback={TICKER_FALLBACK} />} />
          </Suspense>
          <div className="flex-1">{children}</div>
          <SiteFooter />
        </I18nProvider>
      </body>
    </html>
  );
}
