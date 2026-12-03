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
      "Gokostats, takımların ve oyuncuların son maçlarındaki istatistikleri bir araya getiren bir futbol istatistik sitesidir. Futbol verisine ve veri analizine duyulan ilgiyle, proje amaçlı geliştirilmiş bağımsız ve ticari olmayan bir çalışmadır.",
    pages: "Sayfalar",
    search: "Ara",
    how: "Nasıl çalışır",
    howItems: [
      "Veriler Bzzoiro Sports Data API'si üzerinden otomatik çekilir: maç sonuçları ve istatistikler her gün, kadrolar maç öncesinde saatte bir güncellenir.",
      "Yüzdeler takımın ve oyuncunun son maçlarına dayanır; maç sayısı, saha, turnuva ve eşik sayfadan seçilebilir.",
      "Oyuncu ortalamaları ve oranları yalnızca ilk 11'de başladığı maçlardan hesaplanır.",
      "Seriler oyuncunun son maçından geriye doğru sayılır; 3 maç ve üzeri seriler gösterilir.",
      "Skor tahmini ve gol / asist olasılıkları geçmiş maçlarla eğitilmiş istatistik modellerinden gelir; kadrolar biliniyorsa eksik oyuncular hesaba katılır.",
      "Mevki kıyaslamaları ve krallıklar güncel sezona dayanır; ortalamalarda en az maç şartı aranır.",
    ],
    dataNoteBefore: "Tüm veriler",
    dataNoteAfter:
      "API'si aracılığıyla çekilir ve otomatik olarak işlenir; doğruluğu ve güncelliği garanti edilmez. İstatistikler geçmiş maçlara dayanır ve yalnızca bilgilendirme amaçlıdır.",
    legal:
      "Bu sitedeki hiçbir içerik bahis ya da şans oyunu tavsiyesi değildir ve bahse teşvik amacı taşımaz; sitede bahis bağlantısı, reklamı veya oran bilgisi yer almaz. Skor tahminleri istatistiksel model çıktısıdır.",
    language: "Dil",
    partial: "",
  },
  notFound: {
    title: "Sayfa bulunamadı",
    tagline: "Top direkten döndü!",
    var: "VAR incelemesi: sayfa bulunamadı",
    text: "Aradığın sayfa yok, taşınmış ya da hiç oynanmamış bir maç olabilir. Adresi kontrol et ya da aşağıdan bir takım veya oyuncu ara.",
    shortcuts: "Kısayollar",
    matches: "Günün maçları",
  },
  compareTabs: { label: "Karşılaştırma türü", teams: "Takımlar", players: "Oyuncular" },
  loading: { label: "Yükleniyor", titleA: "Veriler", titleB: "hazırlanıyor", text: "Maçlar ve son form hesaplanıyor; yoğun günlerde birkaç saniye sürebilir." },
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
      "Gokostats is a football statistics site that brings together teams' and players' numbers from their recent matches. It is an independent, non-commercial project built out of interest in football data and data analysis.",
    pages: "Pages",
    search: "Search",
    how: "How it works",
    howItems: [
      "Data is pulled automatically from the Bzzoiro Sports Data API: results and statistics daily, lineups hourly before kick-off.",
      "Percentages are based on a team's or player's recent matches; sample size, venue, competition and threshold can be chosen on each page.",
      "Player averages and rates only use matches the player started.",
      "Streaks are counted back from the player's latest match; streaks of 3 or more matches are shown.",
      "Score predictions and goal / assist probabilities come from statistical models trained on past matches; when lineups are known, missing players are taken into account.",
      "Position benchmarks and leaderboards cover the current season, with a minimum number of matches.",
    ],
    dataNoteBefore: "All data is pulled through the",
    dataNoteAfter:
      "API and processed automatically; accuracy and timeliness are not guaranteed. Statistics are based on past matches and are for information only.",
    legal:
      "Nothing on this site is betting or gambling advice, and it is not meant to encourage betting; the site has no betting links, adverts or odds. Score predictions are statistical model output.",
    language: "Language",
    partial: "The English version is in progress; some pages are still in Turkish.",
  },
  notFound: {
    title: "Page not found",
    tagline: "Off the post!",
    var: "VAR check: page not found",
    text: "The page you are looking for doesn't exist, has moved, or is a match that was never played. Check the address or search for a team or player below.",
    shortcuts: "Shortcuts",
    matches: "Today's matches",
  },
  compareTabs: { label: "Comparison type", teams: "Teams", players: "Players" },
  loading: { label: "Loading", titleA: "Preparing", titleB: "the data", text: "Calculating matches and recent form; this can take a few seconds on busy days." },
};

export const DICTIONARIES: Record<Locale, Dictionary> = { tr, en };
