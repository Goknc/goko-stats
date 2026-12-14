// src/lib/shared-cache.ts
// Sunucular arası ortak önbellek: Vercel'de her yeni sunucu örneği bellek önbelleğiyle (ttl-cache) boş başlar,
// ağır analizler (günün trendleri 20 sn+) her örnekte baştan hesaplanırdı. Next'in veri önbelleği (unstable_cache)
// bütün örneklerin paylaştığı bir depoda saklar. Önce bellek, sonra ortak depo, en son hesap.
//
// unstable_cache sonucu JSON olarak sakladığı için tarihler metne döner: kendimiz işaretleyip geri çeviriyoruz.
// Next dışında (script, test) unstable_cache çalışmaz; orada doğrudan hesaplanır.
import { unstable_cache } from "next/cache";
import { cached, localeKey } from "./ttl-cache";

const DATE_TAG = "\u0000date:";

export function encode(value: unknown): string {
  return JSON.stringify(value, function (key, v) {
    const raw = (this as Record<string, unknown>)[key];
    if (raw instanceof Date) return DATE_TAG + raw.toISOString();
    return typeof v === "bigint" ? Number(v) : v;
  });
}

export function decode<T>(text: string): T {
  return JSON.parse(text, (_k, v) => (typeof v === "string" && v.startsWith(DATE_TAG) ? new Date(v.slice(DATE_TAG.length)) : v)) as T;
}

export function sharedCached<T>(key: string, ttlMs: number, compute: () => Promise<T>): Promise<T> {
  return cached(key, ttlMs, async () => {
    const stored = unstable_cache(async () => encode(await compute()), ["shared", localeKey(key)], { revalidate: Math.max(1, Math.round(ttlMs / 1000)) });
    let text: string;
    try {
      text = await stored();
    } catch (e) {
      // Next çalışma ortamı yoksa (script / test) ortak depo kullanılamaz
      if (e instanceof Error && /incrementalCache|static generation store|invariant/i.test(e.message)) return compute();
      throw e;
    }
    return decode<T>(text);
  });
}
