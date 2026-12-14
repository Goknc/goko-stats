// İstek içindeki hesapların dili (yalnızca sunucu). Önbelleğe giren hesaplar metin üretir (takım adları, sakatlık
// açıklaması, içgörü cümleleri); sayfa hesabı withLocale(locale, ...) içinde başlatır, alt fonksiyonlar currentLocale()
// ile okur. Önbellek anahtarları da dile göre ayrılır (bkz. lib/ttl-cache). Bağlam yoksa Türkçe.
// İstemci bileşenlerinin de kullandığı modüller bunu içe aktarmaz; onlar dili parametre olarak alır.
import { AsyncLocalStorage } from "node:async_hooks";
import { DEFAULT_LOCALE, type Locale, type Messages } from "./config";

const store = new AsyncLocalStorage<Locale>();

export const withLocale = <T,>(locale: Locale, fn: () => T): T => store.run(locale, fn);
export const currentLocale = (): Locale => store.getStore() ?? DEFAULT_LOCALE;
// Bir metin paketinin bağlamdaki dildeki hali
export const messagesFor = <T,>(messages: Messages<T>): T => messages[currentLocale()];
