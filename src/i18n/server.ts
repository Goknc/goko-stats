// Sunucuda geçerli dil ve sözlük (çerezden). Sunucu bileşenleri ve generateMetadata kullanır.
import { cache } from "react";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale, type Messages } from "./config";
import { DICTIONARIES, type Dictionary } from "./dictionaries";

export const getLocale = cache(async (): Promise<Locale> => {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
});

export async function getDictionary(): Promise<Dictionary> {
  return DICTIONARIES[await getLocale()];
}

// Bir metin paketinin geçerli dildeki hali
export async function getMessages<T>(messages: Messages<T>): Promise<T> {
  return messages[await getLocale()];
}
