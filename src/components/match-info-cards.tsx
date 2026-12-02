// Maç sayfası bilgi kartları: hakem ve kart ortalamaları, maç öncesi ilginç bilgiler (BSD), özet videolar ve paylaşımlar.
import type { RefereeInfo, SocialItem } from "@/lib/extras";
import { Card, CardContent } from "@/components/ui/card";
import { SocialFeed } from "@/components/social-feed";
import { trCountry } from "@/lib/team-names";

const dec = (n: number | null, digits = 2) => (n === null ? "–" : n.toFixed(digits).replace(".", ","));

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border-2 border-foreground bg-secondary px-3 py-2 text-center">
      <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="poster mt-0.5 text-2xl tabular-nums">{value}</div>
    </div>
  );
}

export function RefereeCard({ referee }: { referee: RefereeInfo }) {
  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div>
          <h2 className="poster text-2xl">Hakem</h2>
          <p className="mt-1 text-lg font-bold">
            {referee.name}
            {referee.country && <span className="ml-2 text-sm font-semibold text-muted-foreground">{trCountry(referee.country)}</span>}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Sarı / maç" value={dec(referee.avgYellow)} />
          <Stat label="Kırmızı / maç" value={dec(referee.avgRed)} />
          <Stat label="Faul / maç" value={dec(referee.avgFouls, 1)} />
          <Stat label="Gol / maç" value={dec(referee.avgGoals)} />
        </div>
        <p className="text-xs text-muted-foreground">
          Ortalamalar hakemin son {referee.matches ?? "?"} maçından
          {referee.careerGames ? ` (kariyerinde ${referee.careerGames} maç)` : ""}. Kaynak: Bzzoiro Sports Data.
        </p>
      </CardContent>
    </Card>
  );
}

export function FunFactsCard({ facts }: { facts: string[] }) {
  return (
    <Card>
      <CardContent className="space-y-3 pt-6">
        <h2 className="poster text-2xl">Maç öncesi notlar</h2>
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
        <p className="text-xs text-muted-foreground">Bzzoiro Sports Data&apos;nın maç öncesi notları (İngilizce).</p>
      </CardContent>
    </Card>
  );
}

export function MatchSocialCard({ items }: { items: SocialItem[] }) {
  if (!items.length) return null;
  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <h2 className="poster text-2xl">Videolar ve paylaşımlar</h2>
        <SocialFeed items={items} />
      </CardContent>
    </Card>
  );
}
