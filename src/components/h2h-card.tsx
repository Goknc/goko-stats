// Maç detayı: aralarındaki maçlar kartı. Bakış açısı ev sahibi (A).
// Saha (tümü / A evinde / B evinde) ve maç sayısı (son 5 / 10 / 20 / tümü) adres çubuğundan seçilir; özet seçilen maçlardan.
import { H2H_LAST_OPTIONS, type H2HFilter, type H2HSummary, type Streak } from "@/lib/engine/h2h";
import { H2H_PLAYER_MIN_GAMES, type H2HPlayers, type H2HPlayerSummary } from "@/lib/engine/h2h-players";
import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Segmented } from "@/components/segmented";
import { TeamLogo } from "@/components/entity-image";
import { cn } from "@/lib/utils";
import { defineMessages, formatNumber, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

const M = defineMessages(
  {
    title: "Aralarındaki maçlar",
    allComps: "tüm turnuvalar",
    atHome: (team: string) => `${team} evinde`,
    lastOf: (n: number, total: number) => `Son ${n} maç (toplam ${total})`,
    matches: (n: number) => `${n} maç`,
    all: "Tümü",
    last: (k: string) => `Son ${k}`,
    noneForFilter: "Bu seçime uyan karşılaşma yok.",
    none: "Bu iki takımın kayıtlı bir karşılaşması yok.",
    draws: "Beraberlik",
    goalsPerMatch: "Maç başına gol",
    btts: "İki takım da gol attı",
    over25: "3+ gol",
    record: (w: number, d: number, l: number) => `${w}G ${d}B ${l}M`,
    playersTitle: "Bu eşleşmede öne çıkan oyuncular",
    playersNote: (n: number, min: number) => `Son ${n} karşılaşmanın en az ${min} tanesinde gol ya da asist`,
    noPlayers: "Bu eşleşmede öne çıkan oyuncu yok.",
    noneShort: "Öne çıkan yok",
    goals: (n: number) => `${n} gol`,
    assists: (n: number) => `${n} asist`,
    played: (games: number, of: number) => ` · ${of} maçın ${games} tanesinde oynadı`,
  },
  {
    title: "Head to head",
    allComps: "all competitions",
    atHome: (team: string) => `${team} at home`,
    lastOf: (n: number, total: number) => `Last ${n} matches (${total} in total)`,
    matches: (n: number) => `${n} ${n === 1 ? "match" : "matches"}`,
    all: "All",
    last: (k: string) => `Last ${k}`,
    noneForFilter: "No meetings match this selection.",
    none: "These two teams have no recorded meetings.",
    draws: "Draws",
    goalsPerMatch: "Goals per match",
    btts: "Both teams scored",
    over25: "3+ goals",
    record: (w: number, d: number, l: number) => `${w}W ${d}D ${l}L`,
    playersTitle: "Standout players in this fixture",
    playersNote: (n: number, min: number) => `Scored or assisted in at least ${min} of the last ${n} meetings`,
    noPlayers: "No standout players in this fixture.",
    noneShort: "None",
    goals: (n: number) => `${n} ${n === 1 ? "goal" : "goals"}`,
    assists: (n: number) => `${n} ${n === 1 ? "assist" : "assists"}`,
    played: (games: number, of: number) => ` · played in ${games} of ${of}`,
  },
);
type T = (typeof M)["tr"];

const GOAL_LABELS = {
  tr: { over25: "3+ gol", under25: "en fazla 2 gol", btts: "iki takım da gol attı", noBtts: "en az bir takım gol atamadı" },
  en: { over25: "3+ goals", under25: "2 goals or fewer", btts: "both teams scored", noBtts: "at least one team failed to score" },
} as const;

// Seriyi cümleye çevirir. "venue" serileri A'nın iç saha maçlarıdır (B için deplasman), "away" serileri B'nin evindeki maçlar.
export function streakText(s: Streak, a: string, b: string, locale: Locale = "tr"): string {
  const n = s.length;
  if (locale === "en") return streakTextEn(s, a, b);
  if (s.kind in GOAL_LABELS.tr) {
    const label = GOAL_LABELS.tr[s.kind as keyof typeof GOAL_LABELS.tr];
    if (s.scope === "all") return `Son ${n} karşılaşmada ${label}`;
    return `${s.scope === "venue" ? a : b} evindeki son ${n} karşılaşmada ${label}`;
  }
  if (s.scope === "all") {
    switch (s.kind) {
      case "wins": return `Son ${n} karşılaşmayı ${a} kazandı`;
      case "unbeaten": return `${a} son ${n} karşılaşmada yenilmedi`;
      case "losses": return `Son ${n} karşılaşmayı ${b} kazandı`;
      case "winless": return `${b} son ${n} karşılaşmada yenilmedi`;
    }
  }
  if (s.scope === "away") {
    switch (s.kind) {
      case "wins": return `${a} deplasmanda son ${n} karşılaşmayı kazandı`;
      case "unbeaten": return `${a} deplasmanda son ${n} karşılaşmada yenilmedi`;
      case "losses": return `${b} evinde son ${n} karşılaşmayı kazandı`;
      case "winless": return `${b} evinde son ${n} karşılaşmada yenilmedi`;
    }
  }
  switch (s.kind) {
    case "wins": return `${a} evinde son ${n} karşılaşmayı kazandı`;
    case "unbeaten": return `${a} evinde son ${n} karşılaşmada yenilmedi`;
    case "losses": return `${b} deplasmanda son ${n} karşılaşmayı kazandı`;
    case "winless": return `${b} deplasmanda son ${n} karşılaşmada yenilmedi`;
  }
  return "";
}

function streakTextEn(s: Streak, a: string, b: string): string {
  const n = s.length;
  if (s.kind in GOAL_LABELS.en) {
    const label = GOAL_LABELS.en[s.kind as keyof typeof GOAL_LABELS.en];
    if (s.scope === "all") return `${label.charAt(0).toUpperCase()}${label.slice(1)} in the last ${n} meetings`;
    return `${label.charAt(0).toUpperCase()}${label.slice(1)} in the last ${n} meetings at ${s.scope === "venue" ? a : b}`;
  }
  const where = s.scope === "all" ? "" : s.scope === "away" ? " away" : " at home";
  const bWhere = s.scope === "all" ? "" : s.scope === "away" ? " at home" : " away";
  switch (s.kind) {
    case "wins": return `${a} won the last ${n} meetings${where}`;
    case "unbeaten": return `${a} unbeaten in the last ${n} meetings${where}`;
    case "losses": return `${b} won the last ${n} meetings${bWhere}`;
    case "winless": return `${b} unbeaten in the last ${n} meetings${bWhere}`;
  }
  return "";
}

interface H2HCardProps {
  h: H2HSummary;
  home: { id: number; name: string };
  away: { id: number; name: string };
  players?: H2HPlayers | null; // oyuncu verisi yoksa bölüm görünmez
  filterHref?: (f: H2HFilter) => string; // verilirse saha ve maç sayısı seçicileri görünür
}

const LAST_KEYS = [...H2H_LAST_OPTIONS.map(String), "all"] as const;
type LastKey = (typeof LAST_KEYS)[number];

export async function H2HCard({ h, home, away, players, filterHref }: H2HCardProps) {
  const locale = await getLocale();
  const t = M[locale];
  const n = h.all.total;
  const nameOf = (id: number) => (id === home.id ? home.name : away.name);
  const pct = (x: number) => (n ? (x / n) * 100 : 0);
  const { filter } = h;
  const lastKey = (filter.last === null ? "all" : String(filter.last)) as LastKey;
  const venueText = filter.venue === "home" ? t.atHome(home.name) : filter.venue === "away" ? t.atHome(away.name) : t.allComps;
  const sampleText = filter.last !== null && h.available > n ? t.lastOf(n, h.available) : t.matches(n);

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-row flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-xl">{t.title}</CardTitle>
          <span className="text-sm font-medium text-muted-foreground">{n ? `${sampleText} · ${venueText}` : ""}</span>
        </div>
        {filterHref && h.oldest && (
          <div className="flex flex-wrap gap-2">
            <Segmented
              options={[
                { key: "all", label: t.all },
                { key: "home", label: t.atHome(home.name) },
                { key: "away", label: t.atHome(away.name) },
              ]}
              value={filter.venue}
              href={(venue) => filterHref({ ...filter, venue })}
            />
            <Segmented
              options={LAST_KEYS.map((k) => ({ key: k, label: k === "all" ? t.all : t.last(k) }))}
              value={lastKey}
              href={(k) => filterHref({ ...filter, last: k === "all" ? null : Number(k) })}
            />
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-5">
        {n === 0 ? (
          <p className="text-muted-foreground">
            {h.oldest ? t.noneForFilter : t.none}
          </p>
        ) : (
          <>
            {/* Karne */}
            <div className="space-y-2">
              <div className="grid grid-cols-3 text-center">
                <div>
                  <div className="poster text-5xl leading-none tabular-nums text-home-text">{h.all.wins}</div>
                  <div className="mt-1 truncate text-sm font-bold">{home.name}</div>
                </div>
                <div>
                  <div className="poster text-5xl leading-none tabular-nums">{h.all.draws}</div>
                  <div className="mt-1 text-sm font-bold">{t.draws}</div>
                </div>
                <div>
                  <div className="poster text-5xl leading-none tabular-nums text-away-text">{h.all.losses}</div>
                  <div className="mt-1 truncate text-sm font-bold">{away.name}</div>
                </div>
              </div>
              <div className="flex h-4 overflow-hidden rounded-full border-2 border-foreground bg-secondary" aria-hidden="true">
                <div className="bg-home" style={{ width: `${pct(h.all.wins)}%` }} />
                <div className="bg-[var(--yellow)]" style={{ width: `${pct(h.all.draws)}%` }} />
                <div className="bg-away" style={{ width: `${pct(h.all.losses)}%` }} />
              </div>
            </div>

            {/* Özet sayılar */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label={t.goalsPerMatch} value={formatNumber((h.goalsFor + h.goalsAgainst) / n, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} />
              <Stat label={t.btts} value={`${h.btts}/${n}`} />
              <Stat label={t.over25} value={`${h.over25}/${n}`} />
              {filter.venue === "away" ? (
                // B'nin evindeki karne, B'nin gözünden
                <Stat label={t.atHome(away.name)} value={t.record(h.all.losses, h.all.draws, h.all.wins)} />
              ) : (
                <Stat
                  label={t.atHome(home.name)}
                  value={h.venue.total ? t.record(h.venue.wins, h.venue.draws, h.venue.losses) : "–"}
                />
              )}
            </div>

            {/* Seriler */}
            {h.streaks.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {h.streaks.map((s) => (
                  <li key={`${s.scope}-${s.kind}`} className="rounded-full border-2 border-foreground bg-[var(--yellow)] px-3 py-0.5 text-sm font-bold">
                    {streakText(s, home.name, away.name, locale)}
                  </li>
                ))}
              </ul>
            )}

            {/* Son karşılaşmalar */}
            <ul className="divide-y-2 divide-dashed divide-border">
              {h.games.map((g) => {
                // Kazanan takımın adı karnedeki rengiyle (ev sahibi mavi, rakip kırmızı); beraberlikte renk yok
                const winner = g.result === "W" ? home.id : g.result === "L" ? away.id : null;
                const teamName = (id: number) => (
                  <span
                    className={cn(
                      id === winner && "font-bold",
                      id === winner && (id === home.id ? "text-home-text" : "text-away-text"),
                    )}
                  >
                    {nameOf(id)}
                  </span>
                );
                return (
                  <li key={g.match.id}>
                    <Link href={`/matches/${g.match.id}`} className="grid grid-cols-[4.5rem_1fr] items-center gap-3 rounded-lg px-1 py-2 transition-colors hover:bg-[var(--yellow)]">
                    <span className="text-sm tabular-nums text-muted-foreground">{formatDate(g.match.eventDate, locale, { day: "2-digit", month: "2-digit", year: "2-digit" })}</span>
                    <span className="min-w-0">
                      <span className="block truncate">
                        {teamName(g.match.homeTeamId)}{" "}
                        <strong className="tabular-nums">
                          {g.match.homeScore}-{g.match.awayScore}
                        </strong>{" "}
                        {teamName(g.match.awayTeamId)}
                      </span>
                      {g.match.competition && (
                        <span className="block truncate text-xs text-muted-foreground">{g.match.competition}</span>
                      )}
                    </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {players && <H2HPlayersSection p={players} home={home} away={away} t={t} />}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border-2 border-foreground bg-secondary px-3 py-2">
      <div className="truncate text-xs font-semibold text-muted-foreground">{label}</div>
      <div className="poster text-2xl tabular-nums">{value}</div>
    </div>
  );
}

// Bu eşleşmede gol / asistiyle öne çıkan, hâlâ takımda olan oyuncular
function H2HPlayersSection({
  p, home, away, t,
}: { p: H2HPlayers; home: { id: number; name: string }; away: { id: number; name: string }; t: T }) {
  const empty = p.home.length === 0 && p.away.length === 0;
  return (
    <div className="space-y-2 border-t-2 border-dashed border-border pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="poster text-xl">{t.playersTitle}</h3>
        <span className="text-xs text-muted-foreground">
          {t.playersNote(p.matches, H2H_PLAYER_MIN_GAMES)}
        </span>
      </div>
      {empty ? (
        <p className="text-sm text-muted-foreground">{t.noPlayers}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <PlayerList team={home} players={p.home} matches={p.matches} t={t} />
          <PlayerList team={away} players={p.away} matches={p.matches} t={t} />
        </div>
      )}
    </div>
  );
}

function PlayerList({
  team, players, matches, t,
}: { team: { id: number; name: string }; players: H2HPlayerSummary[]; matches: number; t: T }) {
  return (
    <div className="rounded-2xl border-2 border-foreground bg-secondary px-3 py-2">
      <div className="mb-1 flex items-center gap-1.5 truncate text-sm font-bold">
        <TeamLogo id={team.id} name={team.name} size={18} />
        {team.name}
      </div>
      {players.length === 0 ? (
        <p className="py-1 text-sm text-muted-foreground">{t.noneShort}</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {players.map((pl) => (
            <li key={pl.playerId} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
              <Link href={`/players/${pl.playerId}`} className="min-w-0 truncate font-semibold hover:text-primary">
                {pl.name}
              </Link>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                <span className="font-semibold text-foreground">
                  {[pl.goals ? t.goals(pl.goals) : null, pl.assists ? t.assists(pl.assists) : null].filter(Boolean).join(" · ")}
                </span>
                <span className="text-xs">{t.played(pl.games, matches)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
