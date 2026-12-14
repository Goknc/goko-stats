// Maç sayfası bilgi kartları: hakem ve kart ortalamaları, maç öncesi ilginç bilgiler (BSD), özet videolar ve paylaşımlar.
import type { RefereeInfo, SocialItem } from "@/lib/extras";
import { Card, CardContent } from "@/components/ui/card";
import { SocialFeed } from "@/components/social-feed";
import { trCountry } from "@/lib/team-names";
import { defineMessages, formatNumber } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

const M = defineMessages(
  {
    referee: "Hakem",
    yellow: "Sarı / maç",
    red: "Kırmızı / maç",
    fouls: "Faul / maç",
    goals: "Gol / maç",
    averages: (n: number | null, career: number | null) =>
      `Ortalamalar hakemin son ${n ?? "?"} maçından${career ? ` (kariyerinde ${career} maç)` : ""}. Kaynak: Bzzoiro Sports Data.`,
    facts: "Maç öncesi notlar",
    factsSource: "Bzzoiro Sports Data'nın maç öncesi notları (İngilizce).",
    social: "Videolar ve paylaşımlar",
  },
  {
    referee: "Referee",
    yellow: "Yellows / match",
    red: "Reds / match",
    fouls: "Fouls / match",
    goals: "Goals / match",
    averages: (n: number | null, career: number | null) =>
      `Averages from the referee's last ${n ?? "?"} matches${career ? ` (${career} in their career)` : ""}. Source: Bzzoiro Sports Data.`,
    facts: "Pre-match notes",
    factsSource: "Pre-match notes from Bzzoiro Sports Data.",
    social: "Videos and posts",
  },
);

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border-2 border-foreground bg-secondary px-3 py-2 text-center">
      <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="poster mt-0.5 text-2xl tabular-nums">{value}</div>
    </div>
  );
}

export async function RefereeCard({ referee }: { referee: RefereeInfo }) {
  const locale = await getLocale();
  const t = M[locale];
  const dec = (n: number | null, digits = 2) => (n === null ? "–" : formatNumber(n, locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }));
  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div>
          <h2 className="poster text-2xl">{t.referee}</h2>
          <p className="mt-1 text-lg font-bold">
            {referee.name}
            {referee.country && <span className="ml-2 text-sm font-semibold text-muted-foreground">{trCountry(referee.country, locale)}</span>}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label={t.yellow} value={dec(referee.avgYellow)} />
          <Stat label={t.red} value={dec(referee.avgRed)} />
          <Stat label={t.fouls} value={dec(referee.avgFouls, 1)} />
          <Stat label={t.goals} value={dec(referee.avgGoals)} />
        </div>
        <p className="text-xs text-muted-foreground">{t.averages(referee.matches, referee.careerGames)}</p>
      </CardContent>
    </Card>
  );
}

export async function FunFactsCard({ facts }: { facts: string[] }) {
  const t = M[await getLocale()];
  return (
    <Card>
      <CardContent className="space-y-3 pt-6">
        <h2 className="poster text-2xl">{t.facts}</h2>
        <ul className="space-y-2">
          {facts.map((f) => (
            <li key={f} className="flex gap-2">
              <span className="text-[var(--pink)]" aria-hidden="true">
                ✦
              </span>
              <span lang="en">{f}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">{t.factsSource}</p>
      </CardContent>
    </Card>
  );
}

export async function MatchSocialCard({ items }: { items: SocialItem[] }) {
  if (!items.length) return null;
  const t = M[await getLocale()];
  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <h2 className="poster text-2xl">{t.social}</h2>
        <SocialFeed items={items} />
      </CardContent>
    </Card>
  );
}
