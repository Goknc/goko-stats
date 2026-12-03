// Maç içgörüleri kartı: kısa yorumlar, iki takımın gol atabilecek ve asist yapabilecek oyuncuları (olasılıkla),
// önemli eksikler. Olasılıklar eğitilmiş oyuncu modelinden (lib/match-insights).
import Link from "next/link";
import type { MatchInsights, PlayerPick, TeamInsights } from "@/lib/match-insights";
import type { LineupSource } from "@/lib/lineup";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlayerPhoto, TeamLogo } from "@/components/entity-image";

const pct = (x: number) => `%${Math.round(x * 100)}`;

const SOURCE_NOTE: Record<LineupSource, string> = {
  CONFIRMED: "kesin ilk 11",
  PREDICTED: "tahmini ilk 11",
  PREVIOUS: "önceki maçın ilk 11'i",
  ESTIMATED: "tahmini ilk 11",
  SQUAD: "kadro listesi",
  NONE: "kadro yok",
};

function PickRow({ p, value, tone }: { p: PlayerPick; value: number; tone: string }) {
  return (
    <li>
      <Link href={`/players/${p.id}`} className="group flex items-center gap-2.5">
        <span className="photocard shrink-0 overflow-hidden">
          <PlayerPhoto id={p.id} name={p.name} size={34} className="size-[34px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold group-hover:underline">{p.name}</span>
          <span className="mt-1 block h-2 overflow-hidden rounded-full border border-foreground bg-white">
            <span className="block h-full" style={{ width: `${Math.min(100, value * 100 * 1.6)}%`, background: tone }} />
          </span>
        </span>
        <span className="poster w-14 text-right text-2xl tabular-nums">{pct(value)}</span>
      </Link>
    </li>
  );
}

function TeamColumn({ t, tone }: { t: TeamInsights; tone: string }) {
  return (
    <div className="space-y-4 rounded-2xl border-2 border-foreground bg-secondary/40 p-4">
      <div className="flex items-center gap-2">
        <TeamLogo id={t.teamId} name={t.name} size={28} />
        <h3 className="poster truncate text-2xl">{t.name}</h3>
        <span className="ml-auto shrink-0 text-xs font-semibold text-muted-foreground">{SOURCE_NOTE[t.source]}</span>
      </div>
      {t.scorers.length > 0 ? (
        <>
          <div>
            <div className="marker text-xl leading-none text-[var(--purple)]">Gol atabilir</div>
            <ul className="mt-2 space-y-2">
              {t.scorers.map((p) => (
                <PickRow key={p.id} p={p} value={p.goal} tone={tone} />
              ))}
            </ul>
          </div>
          <div>
            <div className="marker text-xl leading-none text-[var(--purple)]">Asist yapabilir</div>
            <ul className="mt-2 space-y-2">
              {t.assisters.slice(0, 3).map((p) => (
                <PickRow key={p.id} p={p} value={p.assist} tone={tone} />
              ))}
            </ul>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Bu takımın ilk 11&apos;i için yeterli oyuncu verisi yok.</p>
      )}
      {t.missing.length > 0 && (
        <div>
          <div className="text-sm font-bold">Önemli eksikler</div>
          <ul className="mt-1 space-y-1 text-sm">
            {t.missing.slice(0, 4).map((m) => (
              <li key={m.id} className="flex items-baseline gap-2">
                <Link href={`/players/${m.id}`} className="font-semibold hover:underline">
                  {m.name}
                </Link>
                <span className="truncate text-xs text-muted-foreground">{m.reason}</span>
                <span className="ml-auto shrink-0 text-xs font-bold tabular-nums">hücumun {pct(m.share)}&apos;i</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function MatchInsightsCard({ insights }: { insights: MatchInsights }) {
  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl">Maç içgörüleri</CardTitle>
        <p className="text-sm text-muted-foreground">
          Oyuncu olasılıkları, 110 bini aşkın oyuncu-maç satırıyla eğitilmiş bir modelden gelir: takımın bu maçtaki gol beklentisi,
          oyuncunun son maçlardaki xG, xA, şut ve kilit pas oranları ile ilk 11&apos;deki payı. Yüzde, oyuncunun ilk 11&apos;de başlarsa en az bir gol
          ya da asist yapma olasılığıdır; bahis tavsiyesi değildir.
          {!insights.confirmed && " Kadrolar kesinleşmedi; kesin kadro açıklanınca tahminler güncellenir."}
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {insights.notes.length > 0 && (
          <ul className="space-y-2">
            {insights.notes.map((n) => (
              <li key={n} className="flex gap-2">
                <span className="text-[var(--pink)]" aria-hidden="true">
                  ✦
                </span>
                <span>{n}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          <TeamColumn t={insights.home} tone="var(--blue)" />
          <TeamColumn t={insights.away} tone="var(--pink)" />
        </div>
      </CardContent>
    </Card>
  );
}
