// Dil ayarları: Türkçe varsayılan, İngilizce ikinci dil. Seçim "lang" çerezinde durur; adresler değişmez.
export const LOCALES = ["tr", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "tr";
export const LOCALE_COOKIE = "lang";
export const LOCALE_NAMES: Record<Locale, string> = { tr: "Türkçe", en: "English" };
// Tarih ve sayı biçimi (Intl)
export const INTL_LOCALE: Record<Locale, string> = { tr: "tr-TR", en: "en-GB" };

export const isLocale = (v: string | undefined | null): v is Locale => !!v && (LOCALES as readonly string[]).includes(v);

// Bir bileşenin / modülün metin paketi: Türkçe şablon, İngilizce aynı anahtarların hepsini içermek zorunda (tip denetimi).
// Kullanım: const M = defineMessages({ title: "Trendler", lastN: (n: number) => `Son ${n} maç` }, { title: "Trends", lastN: ... });
//           const t = M[locale];
export type Messages<T> = Record<Locale, T>;
export const defineMessages = <T,>(tr: T, en: NoInfer<T>): Messages<T> => ({ tr, en });

// Sayı biçimi: 1.234 (tr) / 1,234 (en)
export const formatNumber = (n: number, locale: Locale, options?: Intl.NumberFormatOptions) =>
  n.toLocaleString(INTL_LOCALE[locale], options);

// Yüzde yazımı: %60 (tr) / 60% (en)
export const formatPercent = (n: number, locale: Locale) => (locale === "tr" ? `%${n}` : `${n}%`);

// Sıra yazımı: 2. (tr) / 2nd (en)
export function formatOrdinal(n: number, locale: Locale): string {
  if (locale === "tr") return `${n}.`;
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}
