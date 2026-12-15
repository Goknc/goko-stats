// Arayüz metinleri. Türkçe sözlük şablondur: İngilizce sözlük aynı anahtarların hepsini içermek zorundadır (tip denetimi).
import type { Locale } from "./config";

const tr = {
  nav: { matches: "Maçlar", trends: "Trendler", kings: "Krallık", compare: "Karşılaştır" },
  header: { home: "Gokostats ana sayfa", openMenu: "Menüyü aç", closeMenu: "Menüyü kapat" },
  search: {
    placeholder: "Takım veya oyuncu ara",
    searching: "Aranıyor…",
    noResults: "Sonuç yok",
    teams: "Takımlar",
    players: "Oyuncular",
    team: "Takım",
    positions: { G: "Kaleci", D: "Defans", M: "Orta saha", F: "Forvet" } as Record<string, string>,
  },
  footer: {
    home: "Gokostats ana sayfa",
    about: "Hakkında",
    aboutText:
      "Gokostats bir futbol istatistik sitesi. Takımların ve oyuncuların son maçlarını bir arada gösterir. Bağımsız ve ticari olmayan bir hobi projesi.",
    pages: "Sayfalar",
    search: "Ara",
    how: "Nasıl çalışır",
    howItems: [
      "Veriler Bzzoiro Sports Data'dan otomatik gelir. Sonuçlar her gün, kadrolar maç öncesi saatte bir güncellenir.",
      "Yüzdeler son maçlara dayanır. Maç sayısı, saha ve eşik sayfadan seçilir.",
      "Oyuncu ortalamaları yalnızca ilk 11 maçlarından hesaplanır.",
      "Seriler son maçtan geriye sayılır. 3 maç ve üzeri gösterilir.",
      "Skor tahmini ve gol olasılıkları geçmiş maçlarla eğitilmiş modellerden gelir.",
      "Krallıklar ve mevki kıyasları bu sezona dayanır.",
    ],
    dataNoteBefore: "Tüm veriler",
    dataNoteAfter:
      "üzerinden otomatik gelir. Doğruluğu garanti edilmez. İstatistikler yalnızca bilgi içindir.",
    legal:
      "Bu site bahis tavsiyesi vermez. Bahis bağlantısı, reklamı ya da oran bilgisi yoktur. Skor tahminleri bir modelin çıktısıdır.",
    language: "Dil",
    partial: "",
  },
  notFound: {
    title: "Sayfa bulunamadı",
    tagline: "Top direkten döndü!",
    var: "VAR incelemesi: sayfa bulunamadı",
    text: "Bu sayfa yok. Adresi kontrol et ya da aşağıdan takım veya oyuncu ara.",
    shortcuts: "Kısayollar",
    matches: "Günün maçları",
  },
  compareTabs: { label: "Karşılaştırma türü", teams: "Takımlar", players: "Oyuncular" },
  loading: { label: "Yükleniyor", titleA: "Veriler", titleB: "hazırlanıyor", text: "Maçlar hesaplanıyor. Yoğun günlerde birkaç saniye sürebilir." },
};

export type Dictionary = typeof tr;

const en: Dictionary = {
  nav: { matches: "Matches", trends: "Trends", kings: "Leaders", compare: "Compare" },
  header: { home: "Gokostats home", openMenu: "Open menu", closeMenu: "Close menu" },
  search: {
    placeholder: "Search teams or players",
    searching: "Searching…",
    noResults: "No results",
    teams: "Teams",
    players: "Players",
    team: "Team",
    positions: { G: "Goalkeeper", D: "Defender", M: "Midfielder", F: "Forward" },
  },
  footer: {
    home: "Gokostats home",
    about: "About",
    aboutText:
      "Gokostats is a football stats site. It shows teams' and players' recent matches in one place. It is an independent, non-commercial hobby project.",
    pages: "Pages",
    search: "Search",
    how: "How it works",
    howItems: [
      "Data comes from Bzzoiro Sports Data automatically. Results update daily, line-ups hourly before kick-off.",
      "Percentages are based on recent matches. You can pick the number of matches, venue and threshold.",
      "Player averages only use matches the player started.",
      "Streaks count back from the latest match. Streaks of 3 or more are shown.",
      "Score predictions and goal chances come from models trained on past matches.",
      "Leaderboards and position comparisons use this season.",
    ],
    dataNoteBefore: "All data comes from",
    dataNoteAfter:
      "automatically. Accuracy is not guaranteed. Stats are for information only.",
    legal:
      "This site does not give betting advice. There are no betting links, ads or odds. Score predictions come from a model.",
    language: "Language",
    partial: "",
  },
  notFound: {
    title: "Page not found",
    tagline: "Off the post!",
    var: "VAR check: page not found",
    text: "This page does not exist. Check the address or search for a team or player below.",
    shortcuts: "Shortcuts",
    matches: "Today's matches",
  },
  compareTabs: { label: "Comparison type", teams: "Teams", players: "Players" },
  loading: { label: "Loading", titleA: "Preparing", titleB: "the data", text: "Calculating matches. This can take a few seconds on busy days." },
};

export const DICTIONARIES: Record<Locale, Dictionary> = { tr, en };
