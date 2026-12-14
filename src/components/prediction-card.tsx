// Maç detayı: skor tahmini (eğitilmiş model, yetersiz veride Poisson). Ondalıklı beklenen gol gösterilmez; tam sayı skor ve yüzdeler.
import type { MatchPrediction } from "@/lib/prediction";
import type { Tier, TierRecord } from "@/lib/engine/ratings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { defineMessages, formatNumber, formatPercent, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

const width = (x: number) => `${x * 100}%`;

const M = defineMessages(
  {
    title: "Skor tahmini",
    trained:
      "Bu skorlar, yaklaşık 54 bin geçmiş maçla eğitilmiş bir istatistik modelinin tahminidir; bahis tavsiyesi değildir. Model iki takımın güç farkına (Elo), benzer güçteki rakiplere karşı attıkları ve yedikleri gollere, son dönemdeki gol, şut ve xG ortalamalarına, iç saha ve deplasman formuna, dinlenme sürelerine ve aralarındaki maçlara bakar.",
    squadAware:
      " Bu maçta iki takımın ilk 11'i de hesaba katıldı: eksik oyuncuların ve kadro değişikliklerinin etkisi, oyuncuların geçmiş katkısıyla ölçülür.",
    trainedTail: "Futbolda tek bir skoru bilmek zordur; sonuç ve gol olasılıkları daha anlamlı bir fikir verir.",
    poisson: (home: string, hg: number, away: string, ag: number, h2h: number) =>
      `Bu skorlar bir istatistik modelinin (Poisson) tahminidir; bahis tavsiyesi değildir. Model ${home} takımının son ${hg}, ${away} takımının son ${ag} maçındaki gollere rakip gücünü hesaba katarak bakar${h2h > 0 ? ` ve aralarındaki ${h2h} maçı da değerlendirir` : ""}.`,
    lowSample: "Takımlardan birinin yeterli maçı olmadığı için tahmin büyük ölçüde lig ortalamasına dayanıyor.",
    likely: "Olası skorlar",
    finished: (h: number, a: number) => `Maç ${h}-${a} bitti`,
    draw: "Beraberlik",
    over25: "3+ gol",
    under25: "En fazla 2 gol",
    btts: "İki takım da gol atar",
    noBtts: "En az biri gol atamaz",
    similar: "Benzer rakiplere karşı",
    tiers: { top: "üst", mid: "orta", bottom: "alt" } as Record<Tier, string>,
    tiersIntro: "Turnuvadaki takımlar güçlerine göre üst, orta ve alt olmak üzere üç gruba ayrılır.",
    sameTier: (h: string, a: string, tier: string) => `${h} ve ${a} ${tier} grupta yer alıyor.`,
    diffTier: (h: string, ht: string, a: string, at: string) => `${h} ${ht} grupta, ${a} ${at} grupta yer alıyor.`,
    tiersTail: "Bu tablo yalnızca bilgi verir; model her maçta rakibin gücünü ayrıca hesaba katar.",
    h2hEffect: (h: string, he: string, a: string, ae: string) => `Aralarındaki maçların etkisi: ${h} için gol beklentisi ${he}, ${a} için ${ae}.`,
    unchanged: "değişmedi",
    up: (d: string) => `${d} arttı`,
    down: (d: string) => `${d} azaldı`,
    vsTier: (team: string, tier: string, opp: string) => `${team}, ${tier} gruptaki rakiplere karşı (${opp} gibi)`,
    noGames: "Bu dönemde maç yok",
    games: (n: number) => `${n} maç`,
    record: (w: number, d: number, l: number) => `${w}G ${d}B ${l}M`,
    perMatch: (gf: string, ga: string) => `Maç başına ${gf} gol attı, ${ga} gol yedi`,
  },
  {
    title: "Score prediction",
    trained:
      "These scores are predictions from a statistical model trained on about 54,000 past matches; they are not betting advice. The model looks at the strength gap between the teams (Elo), goals scored and conceded against similar opponents, recent goal, shot and xG averages, home and away form, rest days and previous meetings.",
    squadAware:
      " Both starting line-ups were taken into account for this match: the effect of missing players and squad changes is measured by the players' past contributions.",
    trainedTail: "Predicting an exact score in football is hard; the result and goal probabilities are more meaningful.",
    poisson: (home: string, hg: number, away: string, ag: number, h2h: number) =>
      `These scores are predictions from a statistical (Poisson) model; they are not betting advice. The model looks at goals in ${home}'s last ${hg} and ${away}'s last ${ag} matches, adjusted for opponent strength${h2h > 0 ? `, and also considers their ${h2h} previous meetings` : ""}.`,
    lowSample: "One of the teams has too few matches, so the prediction relies heavily on the league average.",
    likely: "Likely scores",
    finished: (h: number, a: number) => `Finished ${h}-${a}`,
    draw: "Draw",
    over25: "3+ goals",
    under25: "2 goals or fewer",
    btts: "Both teams score",
    noBtts: "At least one fails to score",
    similar: "Against similar opponents",
    tiers: { top: "top", mid: "middle", bottom: "bottom" },
    tiersIntro: "Teams in the competition are split into three groups by strength: top, middle and bottom.",
    sameTier: (h: string, a: string, tier: string) => `${h} and ${a} are both in the ${tier} group.`,
    diffTier: (h: string, ht: string, a: string, at: string) => `${h} are in the ${ht} group, ${a} in the ${at} group.`,
    tiersTail: "This table is for information only; the model accounts for opponent strength separately in every match.",
    h2hEffect: (h: string, he: string, a: string, ae: string) => `Effect of previous meetings: expected goals ${he} for ${h}, ${ae} for ${a}.`,
    unchanged: "unchanged",
    up: (d: string) => `up ${d}`,
    down: (d: string) => `down ${d}`,
    vsTier: (team: string, tier: string, opp: string) => `${team} against ${tier}-group opponents (like ${opp})`,
    noGames: "No matches in this period",
    games: (n: number) => `${n} ${n === 1 ? "match" : "matches"}`,
    record: (w: number, d: number, l: number) => `${w}W ${d}D ${l}L`,
    perMatch: (gf: string, ga: string) => `Scored ${gf}, conceded ${ga} per match`,
  },
);
type T = (typeof M)["tr"];

interface PredictionCardProps {
  p: MatchPrediction;
  homeName: string;
  awayName: string;
  actual?: { home: number; away: number } | null; // maç bittiyse gerçek skor
}

export async function PredictionCard({ p, homeName, awayName, actual }: PredictionCardProps) {
  const locale = await getLocale();
  const t = M[locale];
  const pct = (x: number) => formatPercent(Math.round(x * 100), locale);
  const { prediction: pr } = p;
  const hit = actual && actual.home === pr.mostLikely.home && actual.away === pr.mostLikely.away;
  const sameTier = p.tiers.home && p.tiers.home === p.tiers.away;

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl">{t.title}</CardTitle>
        {p.source === "trained" ? (
          <p className="text-sm text-muted-foreground">
            {t.trained}
            {p.squadAware ? t.squadAware : ""} {t.trainedTail}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">{t.poisson(homeName, p.home.games, awayName, p.away.games, p.h2h.games)}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-5">
        {p.lowSample && (
          <p className="rounded-2xl border-2 border-foreground bg-secondary px-3 py-2 text-sm font-medium">
            {t.lowSample}
          </p>
        )}

        {/* Olası skorlar: en olası olan büyük, diğerleri yanında */}
        <div>
          <div className="marker text-2xl leading-none text-[var(--purple)]">{t.likely}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-baseline gap-3">
              <span className="poster text-7xl leading-none tabular-nums text-foreground [text-shadow:4px_4px_0_var(--yellow)]">
                {pr.mostLikely.home}-{pr.mostLikely.away}
              </span>
              <span className="text-sm font-semibold text-muted-foreground">{pct(pr.mostLikely.p)}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {pr.topScores.slice(1).map((s) => (
                <div key={`${s.home}-${s.away}`} className="rounded-2xl border-2 border-foreground bg-secondary px-4 py-1.5 text-center">
                  <div className="poster text-2xl tabular-nums">
                    {s.home}-{s.away}
                  </div>
                  <div className="text-xs font-medium text-muted-foreground">{pct(s.p)}</div>
                </div>
              ))}
            </div>
          </div>
          {actual && (
            <div className={hit ? "mt-2 text-sm font-bold text-hit" : "mt-2 text-sm font-medium text-muted-foreground"}>
              {t.finished(actual.home, actual.away)}
              {hit ? " ✓" : ""}
            </div>
          )}
        </div>

        {/* Sonuç olasılıkları */}
        <div className="space-y-1.5">
          <div className="poster flex h-11 overflow-hidden rounded-full border-[2.5px] border-foreground text-lg shadow-[4px_4px_0_var(--ink)]">
            <div className="flex items-center justify-center bg-home text-white" style={{ width: width(pr.homeWin) }}>
              {pr.homeWin >= 0.12 && pct(pr.homeWin)}
            </div>
            <div className="flex items-center justify-center border-x-2 border-foreground bg-[var(--yellow)]" style={{ width: width(pr.draw) }}>
              {pr.draw >= 0.12 && pct(pr.draw)}
            </div>
            <div className="flex items-center justify-center bg-away text-white" style={{ width: width(pr.awayWin) }}>
              {pr.awayWin >= 0.12 && pct(pr.awayWin)}
            </div>
          </div>
          <div className="grid grid-cols-3 pt-1 text-sm font-bold">
            <span className="truncate">{homeName}</span>
            <span className="text-center">{t.draw}</span>
            <span className="truncate text-right">{awayName}</span>
          </div>
        </div>

        {/* Gol olasılıkları */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Prob label={t.over25} value={pct(pr.over25)} />
          <Prob label={t.under25} value={pct(1 - pr.over25)} />
          <Prob label={t.btts} value={pct(pr.btts)} />
          <Prob label={t.noBtts} value={pct(1 - pr.btts)} />
        </div>

        {/* Benzer rakiplere karşı */}
        {p.tiers.home && p.tiers.away && (
          <div className="space-y-2">
            <h3 className="poster text-xl text-foreground">{t.similar}</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <TierLine team={homeName} rec={p.tiers.homeVsAwayTier} opponent={awayName} t={t} locale={locale} />
              <TierLine team={awayName} rec={p.tiers.awayVsHomeTier} opponent={homeName} t={t} locale={locale} />
            </div>
            <p className="text-xs text-muted-foreground">
              {t.tiersIntro}{" "}
              {sameTier
                ? t.sameTier(homeName, awayName, t.tiers[p.tiers.home])
                : t.diffTier(homeName, t.tiers[p.tiers.home], awayName, t.tiers[p.tiers.away])}{" "}
              {t.tiersTail}
            </p>
          </div>
        )}

        {/* Aralarındaki maçların etkisi (yalnızca Poisson modelinde; eğitilmiş model bunu kendi özelliği olarak kullanır) */}
        {p.source === "poisson" && p.h2h.games > 0 && (
          <p className="text-sm text-muted-foreground">
            {t.h2hEffect(homeName, effect(p.h2h.home, t, locale), awayName, effect(p.h2h.away, t, locale))}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function effect(k: number, t: T, locale: Locale): string {
  const d = Math.round((k - 1) * 100);
  return d === 0 ? t.unchanged : d > 0 ? t.up(formatPercent(d, locale)) : t.down(formatPercent(-d, locale));
}

function TierLine({ team, rec, opponent, t, locale }: { team: string; rec: TierRecord; opponent: string; t: T; locale: Locale }) {
  const dec = (x: number) => formatNumber(x, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <div className="rounded-2xl border-2 border-foreground bg-secondary px-3 py-2 text-sm">
      <div className="text-xs font-medium text-muted-foreground">
        {t.vsTier(team, t.tiers[rec.tier], opponent)}
      </div>
      {rec.games === 0 ? (
        <div className="text-muted-foreground">{t.noGames}</div>
      ) : (
        <div className="flex flex-wrap items-baseline gap-x-3 font-semibold tabular-nums">
          <span>{t.games(rec.games)}</span>
          <span>{t.record(rec.wins, rec.draws, rec.losses)}</span>
          <span className="text-muted-foreground">{t.perMatch(dec(rec.scored / rec.games), dec(rec.conceded / rec.games))}</span>
        </div>
      )}
    </div>
  );
}

// Etiket tek satırda kalır (uzun olanlar için küçük punto), kutu ortalı
function Prob({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border-2 border-foreground bg-secondary px-1.5 py-2.5 text-center">
      <div className="whitespace-nowrap text-[0.7rem] font-bold leading-tight tracking-tight text-muted-foreground min-[420px]:text-xs">{label}</div>
      <div className="poster mt-0.5 text-4xl leading-tight tabular-nums">{value}</div>
    </div>
  );
}
