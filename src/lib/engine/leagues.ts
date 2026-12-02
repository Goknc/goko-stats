// src/lib/engine/leagues.ts
// Aynı ligin farklı turnuva id'leri tek lig sayılır.
// Meksika: Apertura (19) ve Clausura (20) aynı lig, sezonun iki yarısı.
const LEAGUE_ALIASES: Record<number, number> = { 20: 19 };

export const canonicalLeagueId = (leagueId: number) => LEAGUE_ALIASES[leagueId] ?? leagueId;
// Milli takım turnuvaları (BSD lig id'leri): Dünya Kupası ve elemeleri, Uluslar Ligi, kıta şampiyonaları.
// Bu turnuvalardaki takımlar milli takım sayılır: oyuncu tablosundaki "yalnızca milli takım" seçimi ve
// tahmini kadroda "o arada kadroya çağrılanlar" kuralı buna dayanır.
export const NATIONAL_TEAM_LEAGUES: ReadonlySet<number> = new Set([27, 30, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69]);
export const isNationalTeamLeague = (leagueId: number) => NATIONAL_TEAM_LEAGUES.has(canonicalLeagueId(leagueId));

// Avrupa sezonunun başı: 1 Temmuz (Temmuz öncesindeysek geçen yılın 1 Temmuz'u), "YYYY-MM-DD"
export function seasonStartDate(now: Date = new Date()): string {
  const year = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  return `${year}-07-01`;
}

// Güncel sezon koşulu (matches m, seasons se takma adlarıyla). Milli takım turnuvalarının BSD sezonu takvim yılı
// ("World Cup 2026", elemeleri 2025 sonbaharında oynanan "World Cup Qualification 2026"): bunlardan yalnızca
// kulüp sezonunun başından sonraki maçlar sayılır, yoksa yazın Dünya Kupası ve geçen yılın elemeleri "bu sezon"a girer.
// Takvim yılıyla oynanan kulüp ligleri (Brezilya, MLS, Libertadores) olduğu gibi kalır. Değerler sabit, girdi yok.
export function currentSeasonSql(now: Date = new Date()): string {
  return `se."isCurrent" AND (m."leagueId" NOT IN (${[...NATIONAL_TEAM_LEAGUES].join(",")}) OR m."eventDate" >= '${seasonStartDate(now)}')`;
}
