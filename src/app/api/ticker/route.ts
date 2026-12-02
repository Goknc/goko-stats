// Kayan şeridin içeriği (bkz. components/deferred-ticker). lib/ticker 10 dakika önbellekte tutar.
import { tickerItems } from "@/lib/ticker";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await tickerItems(), { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
