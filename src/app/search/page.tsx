// src/app/search/page.tsx
// Arama sonuçları: /search?q=... — takımlar ve oyuncular ayrı listelerde.
import Link from "next/link";
import { MIN_QUERY, normalizeQuery, search } from "@/lib/search";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlayerPhoto, TeamLogo } from "@/components/entity-image";
import { SearchBox } from "@/components/search-box";
import { statLabel } from "@/lib/stat-labels";
import { getLocale } from "@/i18n/server";
import { withLocale } from "@/i18n/context";
import { defineMessages } from "@/i18n/config";

const M = defineMessages(
  {
    title: "Ara", searchFor: (q: string) => `"${q}" araması`, tooShort: (n: number) => `Takım veya oyuncu adından en az ${n} harf yaz.`,
    found: (q: string, t: number, p: number) => `"${q}" için ${t} takım, ${p} oyuncu`,
    teams: "Takımlar", noTeams: "Takım bulunamadı.", players: "Oyuncular", noPlayers: "Oyuncu bulunamadı.",
  },
  {
    title: "Search", searchFor: (q: string) => `Search: "${q}"`, tooShort: (n: number) => `Type at least ${n} letters of a team or player name.`,
    found: (q: string, t: number, p: number) => `${t} team${t === 1 ? "" : "s"}, ${p} player${p === 1 ? "" : "s"} for "${q}"`,
    teams: "Teams", noTeams: "No teams found.", players: "Players", noPlayers: "No players found.",
  },
);

export const dynamic = "force-dynamic";

const POSITIONS: Record<string, string> = { G: "Kaleci", D: "Defans", M: "Orta saha", F: "Forvet" };

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const t = M[await getLocale()];
  const q = normalizeQuery((await searchParams).q);
  // Arama sonuç sayfaları dizine eklenmez (robots.txt de taramayı kapatır)
  return { title: { absolute: `${q ? t.searchFor(q) : t.title} · Gokostats` }, robots: { index: false, follow: true } };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const locale = await getLocale();
  const t = M[locale];
  const q = normalizeQuery((await searchParams).q);
  const { teams, players } =
    q.length >= MIN_QUERY ? await withLocale(locale, () => search(q, "all", 30)) : { teams: [], players: [] };

  return (
    <main className="mx-auto w-full max-w-5xl space-y-9 px-4 py-8 sm:px-8 sm:py-12">
      <h1 className="text-2xl font-bold">{t.title}</h1>
      <SearchBox className="max-w-xl" autoFocus />

      {q.length < MIN_QUERY ? (
        <p className="text-muted-foreground">{t.tooShort(MIN_QUERY)}</p>
      ) : (
        <>
          <p className="text-muted-foreground">
            {t.found(q, teams.length, players.length)}
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t.teams}</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border p-0">
                {teams.length === 0 && <p className="px-6 pb-4 text-sm text-muted-foreground">{t.noTeams}</p>}
                {teams.map((tm) => (
                  <Link key={tm.id} href={`/teams/${tm.id}`} className="flex items-center gap-3 px-6 py-2.5 hover:bg-muted/50">
                    <TeamLogo id={tm.id} name={tm.name} size={28} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{tm.name}</span>
                      {tm.league && <span className="block truncate text-xs text-muted-foreground">{tm.league}</span>}
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t.players}</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border p-0">
                {players.length === 0 && <p className="px-6 pb-4 text-sm text-muted-foreground">{t.noPlayers}</p>}
                {players.map((p) => (
                  <Link key={p.id} href={`/players/${p.id}`} className="flex items-center gap-3 px-6 py-2.5 hover:bg-muted/50">
                    <PlayerPhoto id={p.id} name={p.name} size={32} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[p.team, p.position && POSITIONS[p.position] && statLabel(POSITIONS[p.position], locale)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </main>
  );
}
