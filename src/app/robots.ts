// robots.txt: bütün sayfalar taranabilir; API ve arama sonuç sayfası hariç. Site haritaları listelenir (bkz. sitemap.ts).
import type { MetadataRoute } from "next";
import { absoluteUrl, SITE_URL, SITEMAP_IDS } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/search"] },
    sitemap: SITEMAP_IDS.map((id) => absoluteUrl(`/sitemap/${id}.xml`)),
    host: SITE_URL,
  };
}
