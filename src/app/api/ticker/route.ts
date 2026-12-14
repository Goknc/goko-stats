// Kayan şeridin içeriği (bkz. components/deferred-ticker). lib/ticker 10 dakika önbellekte tutar.
// Dil adreste (?lang=en): yanıt CDN'de önbelleğe alındığı için çerezden okunmaz, diller karışmasın.
import { tickerItems } from "@/lib/ticker";
import { isLocale } from "@/i18n/config";
import { withLocale } from "@/i18n/context";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const lang = new URL(request.url).searchParams.get("lang");
  const locale = isLocale(lang) ? lang : "tr";
  const items = await withLocale(locale, () => tickerItems());
  return Response.json(items, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
