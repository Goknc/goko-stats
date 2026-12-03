// Dil ayarları: Türkçe varsayılan, İngilizce ikinci dil (çeviri kademeli; çevrilmemiş sayfalar Türkçe kalır).
// Seçim "lang" çerezinde durur; adresler değişmez.
export const LOCALES = ["tr", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "tr";
export const LOCALE_COOKIE = "lang";
export const LOCALE_NAMES: Record<Locale, string> = { tr: "Türkçe", en: "English" };

export const isLocale = (v: string | undefined | null): v is Locale => !!v && (LOCALES as readonly string[]).includes(v);
