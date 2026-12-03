// src/lib/engine/squad-state.ts
// Oyuncu ve kadro durumu: bitmiş maçların oyuncu istatistikleri tarih sırasıyla "oynatılır".
// Saf fonksiyonlar; veritabanı yok.
//
// Her oyuncu için azalan ağırlıklı (yeni maç daha ağır) 90 dakika başına oranlar tutulur: gol, asist, xG, xA, şut,
// kilit pas, reyting ve ilk 11'de başladığında oynadığı süre. Az maçlı oyuncunun oranları mevki ortalamasına çekilir.
//
// Kadro gücü: bir maçta sahaya çıkan ilk 11'in hücum katkısı (xG + xA / 90) ve ortalama reytingi, takımın
// alışılmış ilk 11'ine göre ne kadar farklı. Yıldız forvet yoksa hücum katkısı düşer; skor modeli bunu öğrenir.
// Böylece sakat / cezalı oyuncunun etkisi, oyuncunun kendi geçmiş katkısıyla ölçülür.

const DECAY = 0.94; // her yeni maçta eski maçların ağırlığı (≈ son 15-20 maç belirleyici)
const PRIOR_90 = 3; // "mevki ortalaması gibi oynadığı" varsayılan 90 dakika sayısı
const TEAM_EW = 0.15; // takımın alışılmış ilk 11 değerlerinde yeni maçın ağırlığı
const MIN_KNOWN = 8; // ilk 11'den en az bu kadar oyuncunun geçmişi bilinmeli
const MIN_TEAM_OBS = 3; // takımın alışılmış ilk 11 değeri için en az gözlem

export type Pos = "G" | "D" | "M" | "F";

// Mevki ortalamaları (90 dakika başına): az veride oranlar bunlara çekilir
const POS_PRIOR: Record<Pos, { goals: number; assists: number; xg: number; xa: number; shots: number; keyPasses: number; rating: number }> = {
  G: { goals: 0, assists: 0.005, xg: 0, xa: 0.005, shots: 0, keyPasses: 0.05, rating: 6.8 },
  D: { goals: 0.04, assists: 0.05, xg: 0.05, xa: 0.05, shots: 0.6, keyPasses: 0.5, rating: 6.8 },
  M: { goals: 0.1, assists: 0.12, xg: 0.1, xa: 0.12, shots: 1.2, keyPasses: 1.2, rating: 6.8 },
  F: { goals: 0.32, assists: 0.13, xg: 0.33, xa: 0.12, shots: 2.6, keyPasses: 1.0, rating: 6.7 },
};

export const asPos = (p: string | null | undefined): Pos => (p === "G" || p === "D" || p === "M" || p === "F" ? p : "M");

export interface PlayerLine {
  playerId: number;
  teamId: number;
  position: string | null;
  starter: boolean;
  minutes: number;
  goals: number;
  assists: number;
  shots: number;
  xg: number | null;
  xa: number | null;
  keyPasses: number | null;
  rating: number | null;
}

interface Acc { num: number; den: number }
const acc = (): Acc => ({ num: 0, den: 0 });

interface PlayerState {
  pos: Pos;
  apps: number;
  starts: number;
  per90: Acc; // payda: 90 dakika birimi (bütün sayılar aynı paydayı paylaşır)
  goals: number; assists: number; shots: number;
  xg: number; xa: number; xgDen: number; // xG yalnızca verildiği maçlardan
  kp: number; kpDen: number;
  rating: Acc;
  startMin: Acc; // ilk 11'de başladığında oynadığı dakika
  lastTeam: number;
}

export interface PlayerRates {
  pos: Pos;
  apps: number;
  starts: number;
  goals90: number;
  assists90: number;
  xg90: number;
  xa90: number;
  shots90: number;
  keyPasses90: number;
  rating: number;
  startMinutes: number; // ilk 11'de başladığında ortalama dakika
  attack90: number; // xG + xA (yoksa gol + asist) / 90
}

interface TeamSquad { att: number; rating: number; n: number }

export interface SquadFeatures {
  attack: number; // log(ilk 11 hücum katkısı / alışılmış); 0 = alışılmış kadro
  rating: number; // ilk 11 ort. reyting − alışılmış
  known: 0 | 1; // kadro bilgisi kullanılabildi mi
}

export const UNKNOWN_SQUAD: SquadFeatures = { attack: 0, rating: 0, known: 0 };

export class SquadState {
  private players = new Map<number, PlayerState>();
  private teams = new Map<number, TeamSquad>();

  private player(id: number, pos: Pos, teamId: number): PlayerState {
    let p = this.players.get(id);
    if (!p) {
      p = {
        pos, apps: 0, starts: 0, per90: acc(), goals: 0, assists: 0, shots: 0, xg: 0, xa: 0, xgDen: 0, kp: 0, kpDen: 0,
        rating: acc(), startMin: acc(), lastTeam: teamId,
      };
      this.players.set(id, p);
    }
    return p;
  }

  has(playerId: number): boolean {
    return this.players.has(playerId);
  }

  rates(playerId: number, position?: string | null): PlayerRates {
    const p = this.players.get(playerId);
    const pos = p?.pos ?? asPos(position);
    const pr = POS_PRIOR[pos];
    const d = (p?.per90.den ?? 0) + PRIOR_90;
    const rate = (sum: number, prior: number, den = p?.per90.den ?? 0) => (sum + prior * PRIOR_90) / (den + PRIOR_90);
    const xg90 = rate(p?.xg ?? 0, pr.xg, p?.xgDen ?? 0);
    const xa90 = rate(p?.xa ?? 0, pr.xa, p?.xgDen ?? 0);
    const goals90 = ((p?.goals ?? 0) + pr.goals * PRIOR_90) / d;
    const assists90 = ((p?.assists ?? 0) + pr.assists * PRIOR_90) / d;
    // Hücum katkısı: xG verisi yeterliyse xG + xA, değilse gol + asist
    const attack90 = (p?.xgDen ?? 0) >= 2 ? xg90 + xa90 : goals90 + assists90;
    return {
      pos,
      apps: p?.apps ?? 0,
      starts: p?.starts ?? 0,
      goals90,
      assists90,
      xg90,
      xa90,
      shots90: ((p?.shots ?? 0) + pr.shots * PRIOR_90) / d,
      keyPasses90: rate(p?.kp ?? 0, pr.keyPasses, p?.kpDen ?? 0),
      rating: ((p?.rating.num ?? 0) + pr.rating * 2) / ((p?.rating.den ?? 0) + 2),
      startMinutes: ((p?.startMin.num ?? 0) + 78 * 2) / ((p?.startMin.den ?? 0) + 2),
      attack90,
    };
  }

  // İlk 11'in değerleri (yalnızca geçmişi bilinen oyuncular)
  private elevenValue(starters: number[]): { att: number; rating: number; known: number } {
    let att = 0;
    let rating = 0;
    let known = 0;
    for (const id of starters) {
      if (!this.players.has(id)) continue;
      const r = this.rates(id);
      att += r.attack90;
      rating += r.rating;
      known++;
    }
    // Bilinmeyen oyuncular bilinenlerin ortalamasıyla doldurulur (11 kişilik ölçek)
    return known ? { att: (att / known) * 11, rating: rating / known, known } : { att: 0, rating: 0, known: 0 };
  }

  squadFeatures(teamId: number, starters: number[] | null | undefined): SquadFeatures {
    if (!starters || starters.length < 10) return UNKNOWN_SQUAD;
    const t = this.teams.get(teamId);
    if (!t || t.n < MIN_TEAM_OBS) return UNKNOWN_SQUAD;
    const v = this.elevenValue(starters);
    if (v.known < MIN_KNOWN) return UNKNOWN_SQUAD;
    return { attack: Math.log((v.att + 0.3) / (t.att + 0.3)), rating: v.rating - t.rating, known: 1 };
  }

  // Bir maçın oyuncu satırları (iki takım birlikte). Önce takımın alışılmış ilk 11 değeri (maç öncesi oyuncu
  // değerleriyle), sonra oyuncular güncellenir.
  update(lines: PlayerLine[]) {
    const byTeam = new Map<number, PlayerLine[]>();
    for (const l of lines) byTeam.set(l.teamId, [...(byTeam.get(l.teamId) ?? []), l]);
    for (const [teamId, ls] of byTeam) {
      const starters = ls.filter((l) => l.starter).map((l) => l.playerId);
      if (starters.length < 10) continue;
      const v = this.elevenValue(starters);
      if (v.known < MIN_KNOWN) continue;
      const t = this.teams.get(teamId);
      if (!t) this.teams.set(teamId, { att: v.att, rating: v.rating, n: 1 });
      else {
        t.att += TEAM_EW * (v.att - t.att);
        t.rating += TEAM_EW * (v.rating - t.rating);
        t.n++;
      }
    }
    for (const l of lines) {
      if (l.minutes <= 0) continue;
      const p = this.player(l.playerId, asPos(l.position), l.teamId);
      if (l.position) p.pos = asPos(l.position);
      const u = l.minutes / 90;
      const decay = (x: number) => x * DECAY;
      p.per90.den = decay(p.per90.den) + u;
      p.goals = decay(p.goals) + l.goals;
      p.assists = decay(p.assists) + l.assists;
      p.shots = decay(p.shots) + l.shots;
      if (l.xg !== null) {
        p.xg = decay(p.xg) + l.xg;
        p.xa = decay(p.xa) + (l.xa ?? 0);
        p.xgDen = decay(p.xgDen) + u;
      }
      if (l.keyPasses !== null) {
        p.kp = decay(p.kp) + l.keyPasses;
        p.kpDen = decay(p.kpDen) + u;
      }
      if (l.rating !== null && l.minutes >= 20) {
        p.rating.num = decay(p.rating.num) + l.rating;
        p.rating.den = decay(p.rating.den) + 1;
      }
      if (l.starter) {
        p.startMin.num = decay(p.startMin.num) + l.minutes;
        p.startMin.den = decay(p.startMin.den) + 1;
        p.starts++;
      }
      p.apps++;
      p.lastTeam = l.teamId;
    }
  }
}

// Takım xG'si: oyuncuların xG toplamı (oyuncu xG'si yoksa null)
export function teamXg(lines: PlayerLine[], teamId: number): number | null {
  const ls = lines.filter((l) => l.teamId === teamId && l.minutes > 0);
  if (ls.length < 8 || ls.some((l) => l.xg === null && l.minutes >= 30)) return null;
  return ls.reduce((s, l) => s + (l.xg ?? 0), 0);
}
