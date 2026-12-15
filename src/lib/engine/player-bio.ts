// src/lib/engine/player-bio.ts
// Oyuncu profili gösterim yardımcıları: yaş, para, sezon sırası, mevki ve transfer türü adları, kariyer toplamı.
// Saf fonksiyonlar, veritabanı yok. Metin döndürenlerin son parametresi dil ("tr" varsayılan, "en").

export type Lang = "tr" | "en";

export function ageOn(birth: Date, now: Date): number {
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < birth.getUTCMonth() || (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}

// 1520000000 → "1,52 mr €", 32000000 → "32 mn €", 1500000 → "1,5 mn €", 850000 → "850 bin €"
// İngilizce: "€1.52bn", "€32m", "€1.5m", "€850k"
export function formatEur(n: number | null, lang: Lang = "tr"): string | null {
  if (n === null || n <= 0) return null;
  if (lang === "en") {
    const f = (x: number, d: number) => x.toLocaleString("en-GB", { maximumFractionDigits: d });
    if (n >= 1_000_000_000) return `€${f(n / 1_000_000_000, 2)}bn`;
    if (n >= 1_000_000) return `€${f(n / 1_000_000, n >= 10_000_000 ? 0 : 1)}m`;
    return `€${f(Math.round(n / 1000), 0)}k`;
  }
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} mr €`;
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `${m.toLocaleString("tr-TR", { maximumFractionDigits: m >= 10 ? 0 : 1 })} mn €`;
  }
  return `${Math.round(n / 1000).toLocaleString("tr-TR")} bin €`;
}

// Sezon adından sıralama anahtarı: "Premier League 25/26" → 2026, "MLS 2024" → 2024, "2023/2024" → 2024.
// Yıl bulunamazsa 0 (en sona).
export function seasonYear(name: string | null): number {
  if (!name) return 0;
  const full = [...name.matchAll(/\b(19|20)\d{2}\b/g)].map((m) => Number(m[0]));
  const split = name.match(/\b(\d{2})\/(\d{2})\b/);
  if (split) return 2000 + Number(split[2]);
  return full.length ? Math.max(...full) : 0;
}

const SPECIFIC_POSITIONS: Record<string, string> = {
  GK: "Kaleci",
  CB: "Stoper",
  LB: "Sol bek",
  RB: "Sağ bek",
  LWB: "Sol kanat bek",
  RWB: "Sağ kanat bek",
  DM: "Ön libero",
  CDM: "Ön libero",
  CM: "Merkez orta saha",
  AM: "Ofansif orta saha",
  CAM: "Ofansif orta saha",
  LM: "Sol orta saha",
  RM: "Sağ orta saha",
  LW: "Sol kanat",
  RW: "Sağ kanat",
  ST: "Santrfor",
  CF: "Santrfor",
  SS: "İkinci forvet",
  // BSD bazı oyuncularda yalnızca genel mevkiyi kısaltmayla verir
  DEF: "Defans",
  MID: "Orta saha",
  FWD: "Forvet",
};
const SPECIFIC_POSITIONS_EN: Record<string, string> = {
  GK: "Goalkeeper", CB: "Centre-back", LB: "Left-back", RB: "Right-back", LWB: "Left wing-back", RWB: "Right wing-back",
  DM: "Defensive midfielder", CDM: "Defensive midfielder", CM: "Central midfielder", AM: "Attacking midfielder",
  CAM: "Attacking midfielder", LM: "Left midfielder", RM: "Right midfielder", LW: "Left winger", RW: "Right winger",
  ST: "Striker", CF: "Centre-forward", SS: "Second striker", DEF: "Defender", MID: "Midfielder", FWD: "Forward",
};
export const specificPositionName = (code: string | null, lang: Lang = "tr") =>
  code ? ((lang === "en" ? SPECIFIC_POSITIONS_EN : SPECIFIC_POSITIONS)[code] ?? code) : null;

const FEET: Record<Lang, Record<string, string>> = { tr: { R: "Sağ", L: "Sol", B: "İki ayak" }, en: { R: "Right", L: "Left", B: "Both" } };
export const footName = (code: string | null, lang: Lang = "tr") => (code ? (FEET[lang][code] ?? code) : null);

const AVAILABILITY: Record<Lang, Record<string, string>> = {
  tr: { injured: "Sakat", doubtful: "Şüpheli", suspended: "Cezalı", unavailable: "Oynayamaz" },
  en: { injured: "Injured", doubtful: "Doubtful", suspended: "Suspended", unavailable: "Unavailable" },
};
// Uygunluk: "available" dışındaki durumlar uyarı olarak gösterilir
export function availabilityLabel(a: string | null, lang: Lang = "tr"): string | null {
  if (!a || a === "available") return null;
  return AVAILABILITY[lang][a] ?? a;
}

// Sakatlık / ceza türü: bilinenler Türkçe, bilinmeyen İngilizce kalır, "Unknown" gösterilmez.
// Sıra önemli: özel olanlar (kırık bilek, ameliyat) genel olanlardan (bilek) önce.
const INJURY_WORDS: [RegExp, string, string][] = [
  [/yellow_card/i, "Sarı kart cezası", "Yellow card suspension"],
  [/red_card/i, "Kırmızı kart cezası", "Red card suspension"],
  [/suspension/i, "Ceza", "Suspension"],
  [/cruciate|acl/i, "Çapraz bağ sakatlığı", "Cruciate ligament injury"],
  [/menisc/i, "Menisküs sakatlığı", "Meniscus injury"],
  [/surgery|operation/i, "Ameliyat sonrası", "Recovering from surgery"],
  [/(broken|fracture).*ankle/i, "Ayak bileği kırığı", "Broken ankle"],
  [/(broken|fracture).*(foot|toe)/i, "Ayak kırığı", "Broken foot"],
  [/(broken|fracture).*leg/i, "Bacak kırığı", "Broken leg"],
  [/(broken|fracture).*(rib|chest)/i, "Kaburga kırığı", "Broken rib"],
  [/(broken|fracture).*(wrist|hand|finger|arm)/i, "El / kol kırığı", "Broken hand / arm"],
  [/(broken|fracture).*(jaw|cheek|nose|face)/i, "Yüz kırığı", "Facial fracture"],
  [/(broken|fracture).*collarbone/i, "Köprücük kemiği kırığı", "Broken collarbone"],
  [/hamstring/i, "Arka adale sakatlığı", "Hamstring injury"],
  [/groin|adductor/i, "Kasık sakatlığı", "Groin injury"],
  [/calf/i, "Baldır sakatlığı", "Calf injury"],
  [/thigh|quadriceps/i, "Uyluk sakatlığı", "Thigh injury"],
  [/muscle/i, "Kas sakatlığı", "Muscle injury"],
  [/sprain.*ankle|ankle/i, "Ayak bileği sakatlığı", "Ankle injury"],
  [/knee/i, "Diz sakatlığı", "Knee injury"],
  [/achilles/i, "Aşil sakatlığı", "Achilles injury"],
  [/tendon/i, "Tendon sakatlığı", "Tendon injury"],
  [/ligament/i, "Bağ sakatlığı", "Ligament injury"],
  [/heel/i, "Topuk sakatlığı", "Heel injury"],
  [/foot|toe/i, "Ayak sakatlığı", "Foot injury"],
  [/leg/i, "Bacak sakatlığı", "Leg injury"],
  [/back/i, "Sırt sakatlığı", "Back injury"],
  [/shoulder/i, "Omuz sakatlığı", "Shoulder injury"],
  [/hip/i, "Kalça sakatlığı", "Hip injury"],
  [/chest|rib/i, "Göğüs sakatlığı", "Chest injury"],
  [/wrist|hand|finger|arm/i, "El / kol sakatlığı", "Hand / arm injury"],
  [/head|concussion/i, "Kafa travması", "Head injury"],
  [/fracture|broken/i, "Kırık", "Fracture"],
  [/hernia/i, "Fıtık", "Hernia"],
  [/appendic/i, "Apandisit", "Appendicitis"],
  [/stomach|gastro/i, "Mide rahatsızlığı", "Stomach problem"],
  [/illness|virus|flu|covid|sick/i, "Hastalık", "Illness"],
  [/physical discomfort|discomfort/i, "Fiziksel rahatsızlık", "Physical discomfort"],
  [/fitness/i, "Form eksikliği", "Lack of fitness"],
  [/knock/i, "Darbe", "Knock"],
];
export function injuryName(type: string | null, lang: Lang = "tr"): string | null {
  if (!type || /^unknown$/i.test(type)) return null;
  const hit = INJURY_WORDS.find(([re]) => re.test(type));
  return hit ? hit[lang === "en" ? 2 : 1] : type;
}

// BSD sakatlık dışı nedenleri de "injured" olarak işaretleyebiliyor (teknik karar, milli takım...): bunlar sakatlık
// değil, kendi etiketiyle gösterilir.
const NON_INJURY: [RegExp, string, string][] = [
  [/coach_decision|coach decision|technical/i, "Teknik karar", "Coach's decision"],
  [/club_decision|club decision/i, "Kulüp kararı", "Club decision"],
  [/not_registered|registration|not registered|unregistered/i, "Kadroya kaydedilmedi", "Not registered"],
  [/national_team|international|national team/i, "Milli takımda", "On international duty"],
  [/personal|family|bereavement/i, "Kişisel nedenler", "Personal reasons"],
  [/\brest\b|rotation|load_management/i, "Dinlendiriliyor", "Rested"],
  [/ineligible|loan_clause|parent club/i, "Oynama hakkı yok", "Ineligible"],
  [/disciplinary|left the squad|not in squad/i, "Kadro dışı", "Left out of the squad"],
];

export interface Absence {
  label: string; // kısa durum: "Sakat", "Cezalı", "Şüpheli", "Teknik karar"...
  detail: string | null; // ek bilgi: "Arka adale sakatlığı", "Sarı kart cezası"
  text: string; // tek satır gösterim
  kind: "injury" | "suspension" | "doubtful" | "other";
}

// Durum (available / injured / suspended / doubtful / unavailable) ve neden metninden tek bir okunur ifade.
// Oynayabilir durumdaysa null.
export function absence(status: string | null, reason: string | null, lang: Lang = "tr"): Absence | null {
  if (!status || status === "available") return null;
  const L = AVAILABILITY[lang];
  const otherHit = reason ? NON_INJURY.find(([re]) => re.test(reason)) : undefined;
  const other = otherHit?.[lang === "en" ? 2 : 1];
  if (other) return { label: other, detail: null, text: other, kind: "other" };
  const detail = injuryName(reason, lang);
  if (status === "suspended" || /suspension|card/i.test(reason ?? "")) {
    const d = detail && detail !== (lang === "en" ? "Suspension" : "Ceza") ? detail : null;
    return { label: L.suspended, detail: d, text: d ? `${L.suspended} · ${d}` : L.suspended, kind: "suspension" };
  }
  if (status === "doubtful") return { label: L.doubtful, detail, text: detail ? `${L.doubtful} · ${detail}` : L.doubtful, kind: "doubtful" };
  if (status === "injured") return { label: L.injured, detail, text: detail ?? L.injured, kind: "injury" };
  const label = availabilityLabel(status, lang) ?? (lang === "en" ? "Out" : "Oynamayacak");
  return { label, detail, text: detail ? `${label} · ${detail}` : label, kind: "other" };
}

// BSD transfer_type: 1 kiralık, 2 kiralıktan dönüş, 3 bonservisli
export function transferLabel(type: number | null, feeDescription: string | null, lang: Lang = "tr"): string {
  const en = lang === "en";
  if (type === 1) return en ? "Loan" : "Kiralık";
  if (type === 2) return en ? "End of loan" : "Kiralıktan dönüş";
  const fee = feeDescription && feeDescription !== "-" ? feeDescription : null;
  return fee ?? (en ? "Transfer" : "Bonservis");
}

export interface CareerRowLike {
  teamId: number;
  matches: number;
  minutes: number;
  goals: number;
  assists: number;
}

export function careerTotals(rows: CareerRowLike[], exclude: (r: CareerRowLike) => boolean = () => false) {
  return rows
    .filter((r) => !exclude(r))
    .reduce((t, r) => ({ matches: t.matches + r.matches, minutes: t.minutes + r.minutes, goals: t.goals + r.goals, assists: t.assists + r.assists }), {
      matches: 0, minutes: 0, goals: 0, assists: 0,
    });
}

// Sezonun başladığı yıl: "Premier League 25/26" → 2025, "MLS 2024" → 2024. Bulunamazsa 0.
export function seasonStartYear(name: string | null): number {
  if (!name) return 0;
  const split = name.match(/\b(\d{2})\/(\d{2})\b/);
  if (split) return 2000 + Number(split[1]);
  return seasonYear(name);
}

// Transfer bedeli etiketi. BSD transfer_type: 1 kiralık, 2 kiralıktan dönüş, 3 bonservisli.
// kind: paid = bonservis ödendi, loan = kiralık / kiralıktan dönüş, free = bedelsiz ya da bedel bilinmiyor
export function transferFee(
  type: number | null,
  feeEur: number | null,
  feeDescription: string | null,
  lang: Lang = "tr",
): { text: string; kind: "paid" | "loan" | "free" } {
  const en = lang === "en";
  const loan = en ? "Loan" : "Kiralık";
  if (type === 1) return { text: feeEur && feeEur > 0 ? `${loan} · ${formatEur(feeEur, lang)}` : loan, kind: "loan" };
  if (type === 2) return { text: en ? "End of loan" : "Kiralıktan dönüş", kind: "loan" };
  const amount = formatEur(feeEur, lang);
  if (amount) return { text: amount, kind: "paid" };
  if (feeDescription && /free/i.test(feeDescription)) return { text: en ? "Free transfer" : "Bedelsiz", kind: "free" };
  return { text: en ? "Fee undisclosed" : "Bedel açıklanmadı", kind: "free" };
}

export interface CareerSeasonLike extends CareerRowLike {
  seasonName: string | null;
  teamName: string | null;
  avgRating: number | null;
}

// Bir takımda geçirilen dönem: o takımdaki bütün sezonların toplamı
export interface CareerStint<T extends CareerSeasonLike> {
  teamId: number;
  teamName: string;
  national: boolean;
  seasons: number; // farklı sezon (başlangıç yılı) sayısı
  fromYear: number;
  toYear: number;
  matches: number;
  minutes: number;
  goals: number;
  assists: number;
  avgRating: number | null; // maç sayısıyla ağırlıklı
  rows: T[]; // en yeni sezondan eskiye
}

// Kariyer satırlarını (sezon × turnuva × takım) takım takım toplar. Sıra: en son oynadığı takım önce.
export function careerStints<T extends CareerSeasonLike>(rows: T[], nationalTeamId: number | null): CareerStint<T>[] {
  const byTeam = new Map<number, T[]>();
  for (const r of rows) {
    if (!byTeam.has(r.teamId)) byTeam.set(r.teamId, []);
    byTeam.get(r.teamId)!.push(r);
  }
  const stints = [...byTeam.entries()].map(([teamId, list]): CareerStint<T> => {
    const sorted = [...list].sort((a, b) => seasonYear(b.seasonName) - seasonYear(a.seasonName));
    const starts = sorted.map((r) => seasonStartYear(r.seasonName)).filter((y) => y > 0);
    const ends = sorted.map((r) => seasonYear(r.seasonName)).filter((y) => y > 0);
    const rated = sorted.filter((r) => r.avgRating !== null && r.matches > 0);
    const ratedMatches = rated.reduce((n, r) => n + r.matches, 0);
    const total = careerTotals(sorted);
    return {
      teamId,
      teamName: sorted.find((r) => r.teamName)?.teamName ?? "–",
      national: teamId === nationalTeamId,
      seasons: new Set(starts).size || 1,
      fromYear: starts.length ? Math.min(...starts) : 0,
      toYear: ends.length ? Math.max(...ends) : 0,
      ...total,
      avgRating: ratedMatches ? rated.reduce((n, r) => n + r.avgRating! * r.matches, 0) / ratedMatches : null,
      rows: sorted,
    };
  });
  return stints.sort((a, b) => b.toYear - a.toYear || b.fromYear - a.fromYear || b.matches - a.matches);
}
