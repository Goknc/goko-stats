"use client";
// İstemci bileşenleri için dil bağlamı: layout sunucuda sözlüğü seçip buraya verir; bileşenler useI18n() ile okur.
import { createContext, useContext } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale } from "./config";
import { DICTIONARIES, type Dictionary } from "./dictionaries";

const I18nContext = createContext<{ locale: Locale; t: Dictionary }>({ locale: DEFAULT_LOCALE, t: DICTIONARIES[DEFAULT_LOCALE] });

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <I18nContext.Provider value={{ locale, t: DICTIONARIES[locale] }}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);

// Dili değiştirir: çereze yazar (1 yıl) ve sayfayı sunucudan yeniden ister
export function useSetLocale() {
  const router = useRouter();
  return (locale: Locale) => {
    document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
}
