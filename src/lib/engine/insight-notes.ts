// src/lib/engine/insight-notes.ts
// Maç içgörülerinin cümleleri: puan durumu, form, dinlenme, aralarındaki maçlar, model beklentisi ve formdaki oyuncular.
// Saf fonksiyonlar; veritabanı yok (veri lib/match-insights'ta okunur). Cümleler Türkçe ek gerektirmeyecek biçimde kurulur.
// Her fonksiyonun son parametresi dil ("tr" varsayılan, "en").

export type Lang = "tr" | "en";

export type Result = "W" | "D" | "L";

export interface TeamContext {
  name: string;
  standing: { position: number; pts: number; played: number } | null;
  recent: { gf: number; ga: number }[]; // son maçlar, en yeniden eskiye (bütün turnuvalar)
  restDays: number | null; // son maçtan bu maça gün
}

export interface Meeting {
  homeTeamId: number;
  homeScore: number;
  awayScore: number;
  date: Date;
}

export interface PlayerForm {
  name: string;
  goals: number[]; // son maçlardaki golleri, en yeniden eskiye
  assists: number[];
}

const resultOf = (gf: number, ga: number): Result => (gf > ga ? "W" : gf === ga ? "D" : "L");
const pctOf = (x: number, lang: Lang) => (lang === "tr" ? `%${Math.round(x * 100)}` : `${Math.round(x * 100)}%`);
const decOf = (x: number, lang: Lang) => (lang === "tr" ? x.toFixed(1).replace(".", ",") : x.toFixed(1));
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Baştan itibaren koşulu sağlayan maç sayısı (seri)
function streak<T>(xs: T[], ok: (x: T) => boolean): number {
  let n = 0;
  while (n < xs.length && ok(xs[n])) n++;
  return n;
}

export function formNote(t: TeamContext, lang: Lang = "tr"): string | null {
  const last = t.recent.slice(0, 5);
  if (last.length < 3) return null;
  const rs = last.map((g) => resultOf(g.gf, g.ga));
  const w = rs.filter((r) => r === "W").length;
  const d = rs.filter((r) => r === "D").length;
  const l = rs.filter((r) => r === "L").length;
  const gf = last.reduce((s, g) => s + g.gf, 0);
  const ga = last.reduce((s, g) => s + g.ga, 0);
  const en = lang === "en";
  const parts = en
    ? [w && plural(w, "win", "wins"), d && plural(d, "draw", "draws"), l && plural(l, "defeat", "defeats")].filter(Boolean).join(", ")
    : [w && `${w} galibiyet`, d && `${d} beraberlik`, l && `${l} mağlubiyet`].filter(Boolean).join(", ");
  const goals = en ? `scoring ${gf} and conceding ${ga}` : `${gf} gol attı, ${ga} gol yedi`;
  let line = en
    ? w === last.length ? `${t.name} won all of their last ${last.length} matches, ${goals}.`
      : l === last.length ? `${t.name} lost all of their last ${last.length} matches, ${goals}.`
      : `${t.name} have ${parts} in their last ${last.length} matches, ${goals}.`
    : w === last.length ? `${t.name} son ${last.length} maçının hepsini kazandı; ${goals}.`
      : l === last.length ? `${t.name} son ${last.length} maçının hepsini kaybetti; ${goals}.`
      : `${t.name} son ${last.length} maçında ${parts} aldı; ${goals}.`;
  const all = t.recent.map((g) => resultOf(g.gf, g.ga));
  const wins = streak(all, (r) => r === "W");
  const unbeaten = streak(all, (r) => r !== "L");
  const winless = streak(all, (r) => r !== "W");
  const clean = streak(t.recent, (g) => g.ga === 0);
  const blank = streak(t.recent, (g) => g.gf === 0);
  // Seri, son 5 maç cümlesinin söylediğinden uzunsa ya da onu tamamlıyorsa yazılır
  if (wins >= 3 && wins !== last.length) line += en ? ` They have won ${wins} in a row.` : ` Üst üste ${wins} maçtır kazanıyor.`;
  else if (unbeaten >= 5) line += en ? ` Unbeaten in ${unbeaten} matches.` : ` ${unbeaten} maçtır yenilmiyor.`;
  else if (winless >= 4) line += en ? ` Without a win in ${winless} matches.` : ` ${winless} maçtır kazanamıyor.`;
  if (clean >= 3) line += en ? ` No goals conceded in their last ${clean} matches.` : ` Son ${clean} maçında gol yemedi.`;
  if (blank >= 2) line += en ? ` Failed to score in their last ${blank} matches.` : ` Son ${blank} maçında gol atamadı.`;
  return line;
}

export function standingNote(h: TeamContext, a: TeamContext, lang: Lang = "tr"): string | null {
  if (!h.standing || !a.standing) return null;
  const gap = Math.abs(h.standing.pts - a.standing.pts);
  const lead = h.standing.pts > a.standing.pts ? h.name : a.name;
  if (lang === "en") {
    const tailEn = gap === 0 ? "The teams are level on points." : `${lead} are ${plural(gap, "point", "points")} ahead.`;
    return `In the table, ${h.name} are ${ordinal(h.standing.position)} (${plural(h.standing.pts, "pt", "pts")}) and ${a.name} are ${ordinal(a.standing.position)} (${plural(a.standing.pts, "pt", "pts")}). ${tailEn}`;
  }
  const tail = gap === 0 ? "İki takım puanca eşit." : `${lead} ${gap} puan önde.`;
  return `Puan durumunda ${h.name} ${h.standing.position}. sırada (${h.standing.pts} puan), ${a.name} ${a.standing.position}. sırada (${a.standing.pts} puan). ${tail}`;
}

// 1st, 2nd, 3rd, 11th...
const ordinal = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${s}`;
};

export function restNote(h: TeamContext, a: TeamContext, lang: Lang = "tr"): string | null {
  if (h.restDays === null || a.restDays === null) return null;
  const diff = Math.abs(h.restDays - a.restDays);
  if (diff < 2 || Math.min(h.restDays, a.restDays) > 5) return null;
  const tired = h.restDays < a.restDays ? h : a;
  const fresh = tired === h ? a : h;
  if (lang === "en")
    return `${tired.name} have had only ${plural(tired.restDays!, "day", "days")} of rest since their last match; ${fresh.name} come in with ${plural(fresh.restDays!, "day", "days")}.`;
  return `${tired.name} son maçından bu yana yalnızca ${tired.restDays} gün dinlendi; ${fresh.name} ise ${fresh.restDays} gün dinlenmiş olarak çıkıyor.`;
}

export function h2hNote(meetings: Meeting[], homeId: number, homeName: string, awayName: string, lang: Lang = "tr"): string | null {
  const last = meetings.slice(0, 5);
  if (!last.length) return null;
  let hw = 0, aw = 0, d = 0, goals = 0;
  for (const m of last) {
    const hg = m.homeTeamId === homeId ? m.homeScore : m.awayScore;
    const ag = m.homeTeamId === homeId ? m.awayScore : m.homeScore;
    goals += m.homeScore + m.awayScore;
    if (hg > ag) hw++;
    else if (hg < ag) aw++;
    else d++;
  }
  const first = last[0];
  const fh = first.homeTeamId === homeId ? homeName : awayName;
  const fa = first.homeTeamId === homeId ? awayName : homeName;
  const when = first.date.toLocaleDateString(lang === "tr" ? "tr-TR" : "en-GB", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric" });
  const n = last.length;
  if (lang === "en") {
    const scope = n === 1 ? "their only meeting" : `all of their last ${n} meetings`;
    const tallyEn =
      hw === n ? `${homeName} won ${scope}`
      : aw === n ? `${awayName} won ${scope}`
      : d === n ? `all of their last ${n} meetings ended in a draw`
      : `in their last ${n} meetings, ${[hw && `${homeName} won ${hw}`, aw && `${awayName} won ${aw}`].filter(Boolean).join(", ")}${d ? `, ${plural(d, "draw", "draws")}` : ""}`;
    const sentence = tallyEn.charAt(0).toUpperCase() + tallyEn.slice(1);
    return `${sentence}; ${decOf(goals / n, lang)} goals per match. Last meeting: ${fh} ${first.homeScore}-${first.awayScore} ${fa} (${when}).`;
  }
  const tally =
    hw === n ? `${n === 1 ? "tek maçı" : `son ${n} maçın hepsini`} ${homeName} kazandı`
    : aw === n ? `${n === 1 ? "tek maçı" : `son ${n} maçın hepsini`} ${awayName} kazandı`
    : d === n ? `son ${n} maçın hepsi berabere bitti`
    : `son ${n} maçta ${[hw && `${homeName} ${hw}`, aw && `${awayName} ${aw}`].filter(Boolean).join(", ")} galibiyet aldı${d ? `, ${d} maç berabere bitti` : ""}`;
  return `Aralarındaki ${tally}; maç başına ${decOf(goals / n, lang)} gol. Son karşılaşma: ${fh} ${first.homeScore}-${first.awayScore} ${fa} (${when}).`;
}

export function modelNotes(
  p: { lambdaHome: number; lambdaAway: number; homeWin: number; draw: number; awayWin: number; over25: number; btts: number },
  homeName: string,
  awayName: string,
  lang: Lang = "tr",
): string[] {
  const pct = (x: number) => pctOf(x, lang);
  const dec = (x: number) => decOf(x, lang);
  const notes: string[] = [];
  const favP = Math.max(p.homeWin, p.awayWin);
  const fav = p.homeWin > p.awayWin ? homeName : awayName;
  if (lang === "en") {
    if (favP >= 0.55) notes.push(`The model sees ${fav} as clear favourites (${pct(favP)}).`);
    else if (Math.abs(p.homeWin - p.awayWin) < 0.08) notes.push(`The model sees the teams as evenly matched; draw probability ${pct(p.draw)}.`);
    else notes.push(`The model has ${fav} slightly ahead (${pct(favP)}); draw probability ${pct(p.draw)}.`);
    notes.push(`Expected goals: ${homeName} ${dec(p.lambdaHome)}, ${awayName} ${dec(p.lambdaAway)}.`);
    notes.push(`Clean sheet probability: ${homeName} ${pct(Math.exp(-p.lambdaAway))}, ${awayName} ${pct(Math.exp(-p.lambdaHome))}.`);
    if (p.over25 >= 0.6) notes.push(`A high-scoring match is expected: 3+ goals ${pct(p.over25)}, both teams to score ${pct(p.btts)}.`);
    else if (p.over25 <= 0.4) notes.push(`A low-scoring match is expected: 2 goals or fewer ${pct(1 - p.over25)}.`);
    else notes.push(`3+ goals ${pct(p.over25)}, both teams to score ${pct(p.btts)}.`);
    return notes;
  }
  if (favP >= 0.55) notes.push(`Model ${fav} tarafını açık favori görüyor (${pct(favP)}).`);
  else if (Math.abs(p.homeWin - p.awayWin) < 0.08) notes.push(`Model iki takımı birbirine yakın görüyor; beraberlik olasılığı ${pct(p.draw)}.`);
  else notes.push(`Model ${fav} tarafını hafif önde görüyor (${pct(favP)}); beraberlik olasılığı ${pct(p.draw)}.`);
  notes.push(`Beklenen gol: ${homeName} ${dec(p.lambdaHome)}, ${awayName} ${dec(p.lambdaAway)}.`);
  // Gol yememe: rakibin hiç gol atamama olasılığı (Poisson yaklaşımı)
  notes.push(`Gol yememe olasılığı: ${homeName} ${pct(Math.exp(-p.lambdaAway))}, ${awayName} ${pct(Math.exp(-p.lambdaHome))}.`);
  if (p.over25 >= 0.6) notes.push(`Gollü bir maç bekleniyor: 3+ gol olasılığı ${pct(p.over25)}, iki takımın da gol atma olasılığı ${pct(p.btts)}.`);
  else if (p.over25 <= 0.4) notes.push(`Az gollü bir maç bekleniyor: en fazla 2 gol olasılığı ${pct(1 - p.over25)}.`);
  else notes.push(`3+ gol olasılığı ${pct(p.over25)}, iki takımın da gol atma olasılığı ${pct(p.btts)}.`);
  return notes;
}

// Formdaki oyuncular: son 5 maçta 3+ gol ya da asist, ya da üst üste 3+ maç gol
export function playerFormNotes(players: PlayerForm[], max = 4, lang: Lang = "tr"): string[] {
  const en = lang === "en";
  const scored: { score: number; text: string }[] = [];
  for (const p of players) {
    const g5 = p.goals.slice(0, 5).reduce((s, x) => s + x, 0);
    const a5 = p.assists.slice(0, 5).reduce((s, x) => s + x, 0);
    const run = streak(p.goals, (g) => g > 0);
    const n = Math.min(5, p.goals.length);
    if (run >= 3)
      scored.push({ score: 10 + run, text: en ? `${p.name} has scored in each of their last ${run} matches.` : `${p.name} son ${run} maçının hepsinde gol attı.` });
    else if (g5 >= 3)
      scored.push({
        score: g5 + a5 * 0.5,
        text: en
          ? `${p.name} has ${plural(g5, "goal", "goals")}${a5 ? ` and ${plural(a5, "assist", "assists")}` : ""} in their last ${n} matches.`
          : `${p.name} son ${n} maçında ${g5} gol attı${a5 ? `, ${a5} asist yaptı` : ""}.`,
      });
    else if (a5 >= 3)
      scored.push({ score: a5 * 0.8, text: en ? `${p.name} has ${plural(a5, "assist", "assists")} in their last ${n} matches.` : `${p.name} son ${n} maçında ${a5} asist yaptı.` });
  }
  return scored.sort((x, y) => y.score - x.score).slice(0, max).map((x) => x.text);
}
