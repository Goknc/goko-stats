// src/lib/bsd/team-extras.ts
// BSD takım istatistiğindeki ek alanları (topla oynama, xG, net fırsat, kurtarış, pas, top kapma, taç, aut)
// veritabanı sütunlarına çevirir. sync-details ve eski maçları dolduran sync-team-extras aynı eşlemeyi kullanır.
import type { BsdTeamStats } from "./types";

const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function teamExtras(s: BsdTeamStats) {
  return {
    possession: int(s.ball_possession),
    xg: num(s.expected_goals),
    bigChances: int(s.big_chances),
    saves: int(s.goalkeeper_saves),
    passes: int(s.passes),
    tackles: int(s.total_tackles),
    throwIns: int(s.throw_ins),
    goalKicks: int(s.goal_kicks),
  };
}
