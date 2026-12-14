// Maç detayı, oyuncu eşik tablosu: iki takımın ilk 11'i alt alta, seçilen istatistikte son N maçı kutucuk kutucuk.
// Kutucukta o maçtaki değer; eşiği geçtiyse yeşil, geçemediyse kırmızı, veri yoksa gri. En soldaki kutucuk en son maçtır.
// İstatistik, maç sayısı, eşik ve filtreler sayfa yenilenmeden değişir (hesap engine/player-board).
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { BOARD_SIZES, BOARD_STATS, boardRow, type BoardFilter, type BoardStat } from "@/lib/engine/player-board";
import type { BoardPlayer } from "@/lib/player-board";
import { PlayerPhoto, TeamLogo } from "@/components/entity-image";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { statLabel as statName } from "@/lib/stat-labels";
import { useI18n } from "@/i18n/client";
import { defineMessages, formatPercent } from "@/i18n/config";

const M = defineMessages(
  {
    positions: { G: "KL", D: "DF", M: "OS", F: "FV" } as Record<string, string>,
    stat: "İstatistik",
    matchCount: "Maç sayısı",
    last: (n: number) => `Son ${n}`,
    threshold: "Eşik",
    lower: "Eşiği azalt",
    raise: "Eşiği artır",
    venue: "Saha",
    all: "Tümü",
    home: "Evinde",
    away: "Deplasmanda",
    team: "Takım",
    both: "İki takım",
    nationalOnly: "Yalnızca milli takım",
    startsOnly: "Yalnızca ilk 11",
    help: (stat: string, line: number, national: boolean) =>
      `Kutucukta oyuncunun o maçtaki ${stat.toLocaleLowerCase("tr")} sayısı: ${line}+ ise yeşil, değilse kırmızı. En soldaki en son maç; ${national ? "yalnızca milli takım maçları" : "kulüp ve milli takım maçları birlikte"}, süre aldığı maçlar sayılır. Gri kutucukta o maç için veri yok.`,
    player: "Oyuncu",
    lastN: (n: number) => `Son ${n} maç`,
    hits: "Tutan",
    cell: (date: string, home: boolean, opp: string, score: string, min: number, started: boolean, national: boolean) =>
      `${date} · ${home ? "ev" : "dep"} · ${opp} ${score} · ${min} dk${started ? "" : " (yedekten)"}${national ? " · milli" : ""}`,
    noData: "Veri yok",
    empty: "Bu seçimde gösterilecek oyuncu yok.",
    dashed: "Kesik çizgili kutucuk: oyuncu o maça yedekten girdi.",
  },
  {
    positions: { G: "GK", D: "DF", M: "MF", F: "FW" },
    stat: "Stat",
    matchCount: "Matches",
    last: (n: number) => `Last ${n}`,
    threshold: "Threshold",
    lower: "Lower threshold",
    raise: "Raise threshold",
    venue: "Venue",
    all: "All",
    home: "Home",
    away: "Away",
    team: "Team",
    both: "Both teams",
    nationalOnly: "National team only",
    startsOnly: "Starts only",
    help: (stat: string, line: number, national: boolean) =>
      `Each box shows the player's ${stat.toLowerCase()} in that match: green if ${line}+, red otherwise. Leftmost is the latest match; ${national ? "national team matches only" : "club and national team matches together"}, counting matches where they played. Grey means no data for that match.`,
    player: "Player",
    lastN: (n: number) => `Last ${n} matches`,
    hits: "Hits",
    cell: (date: string, home: boolean, opp: string, score: string, min: number, started: boolean, national: boolean) =>
      `${date} · ${home ? "home" : "away"} · ${opp} ${score} · ${min} min${started ? "" : " (sub)"}${national ? " · national" : ""}`,
    noData: "No data",
    empty: "No players to show for this selection.",
    dashed: "Dashed box: the player came off the bench in that match.",
  },
);

function Pills<T extends string | number>({
  options, value, onChange, label,
}: {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-fit flex-wrap rounded-full border-2 border-foreground bg-white p-1 text-sm shadow-[3px_3px_0_var(--ink)]">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "whitespace-nowrap rounded-full px-3 py-1 font-bold transition-colors",
            value === o.key ? "bg-foreground text-white" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-2 rounded-full border-2 border-foreground bg-white px-3 py-1 text-sm font-bold shadow-[3px_3px_0_var(--ink)] has-[:checked]:bg-[var(--yellow)]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--ink)]" />
      {children}
    </label>
  );
}

interface PlayerBoardProps {
  home: { id: number; name: string };
  away: { id: number; name: string };
  players: BoardPlayer[];
  national: boolean; // milli maç: "yalnızca milli takım" seçimi açık başlar
}

export function PlayerBoard({ home, away, players, national }: PlayerBoardProps) {
  const { locale } = useI18n();
  const t = M[locale];
  const [stat, setStat] = useState<BoardStat>("shotsTotal");
  const [line, setLine] = useState(1);
  const [size, setSize] = useState<number>(10);
  const [venue, setVenue] = useState<BoardFilter["venue"]>("all");
  const [nationalOnly, setNationalOnly] = useState(national);
  const [startsOnly, setStartsOnly] = useState(false);
  const [side, setSide] = useState<"both" | "home" | "away">("both");

  const pickStat = (key: BoardStat) => {
    setStat(key);
    setLine(BOARD_STATS.find((s) => s.key === key)!.line);
  };

  const rows = useMemo(() => {
    const filter: BoardFilter = { stat, line, size, venue, nationalOnly, startsOnly };
    return players
      .filter((p) => p.starter && (side === "both" || p.side === side))
      .map((p) => ({ player: p, row: boardRow(p.games, filter) }))
      .sort(
        (a, b) =>
          (b.row.rate ?? -1) - (a.row.rate ?? -1) || b.row.total - a.row.total || a.player.name.localeCompare(b.player.name, "tr"),
      );
  }, [players, stat, line, size, venue, nationalOnly, startsOnly, side]);

  const statLabel = statName(BOARD_STATS.find((s) => s.key === stat)!.label, locale);
  const teamOf = (p: BoardPlayer) => (p.side === "home" ? home : away);

  return (
    <div className="space-y-5">
      {/* İstatistik */}
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t.stat}>
        {BOARD_STATS.map((s) => (
          <button
            key={s.key}
            type="button"
            role="radio"
            aria-checked={stat === s.key}
            onClick={() => pickStat(s.key)}
            className={cn(
              "rounded-full border-2 border-foreground px-3 py-0.5 text-sm font-bold transition-transform hover:-translate-y-0.5",
              stat === s.key ? "bg-foreground text-white" : "bg-white",
            )}
          >
            {statName(s.label, locale)}
          </button>
        ))}
      </div>

      {/* Maç sayısı, eşik, saha, takım ve seçimler */}
      <div className="flex flex-wrap items-center gap-3">
        <Pills label={t.matchCount} options={BOARD_SIZES.map((n) => ({ key: n, label: t.last(n) }))} value={size} onChange={setSize} />
        <div className="flex items-center rounded-full border-2 border-foreground bg-white p-1 shadow-[3px_3px_0_var(--ink)]" aria-label={t.threshold}>
          <button type="button" onClick={() => setLine((l) => Math.max(1, l - 1))} aria-label={t.lower} className="rounded-full p-1 hover:bg-secondary">
            <Minus className="size-4" />
          </button>
          <span className="poster min-w-14 text-center text-lg tabular-nums">{line}+</span>
          <button type="button" onClick={() => setLine((l) => l + 1)} aria-label={t.raise} className="rounded-full p-1 hover:bg-secondary">
            <Plus className="size-4" />
          </button>
        </div>
        <Pills
          label={t.venue}
          options={[{ key: "all", label: t.all }, { key: "home", label: t.home }, { key: "away", label: t.away }] as const}
          value={venue}
          onChange={setVenue}
        />
        <Pills
          label={t.team}
          options={[{ key: "both", label: t.both }, { key: "home", label: home.name }, { key: "away", label: away.name }] as const}
          value={side}
          onChange={setSide}
        />
        <Check checked={nationalOnly} onChange={setNationalOnly}>{t.nationalOnly}</Check>
        <Check checked={startsOnly} onChange={setStartsOnly}>{t.startsOnly}</Check>
      </div>

      <p className="text-sm text-muted-foreground">{t.help(statLabel, line, nationalOnly)}</p>

      {/* Tablo: dar ekranda kutucuklar yana kayar */}
      <div className="overflow-x-auto rounded-2xl border-2 border-foreground bg-white">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-foreground bg-secondary/70 text-left">
              <th className="px-3 py-2 font-bold">{t.player}</th>
              <th className="px-2 py-2 font-bold">{t.lastN(size)}</th>
              <th className="px-3 py-2 text-right font-bold">{t.hits}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ player: p, row }) => (
              <tr key={p.id} className="border-b border-foreground/15 last:border-0">
                <td className="px-3 py-2">
                  <Link href={`/players/${p.id}`} className="flex min-w-40 items-center gap-2 hover:text-primary">
                    <span className="relative shrink-0">
                      <PlayerPhoto id={p.id} name={p.name} size={34} />
                      <span className="absolute -bottom-1 -right-1">
                        <TeamLogo id={teamOf(p).id} name={teamOf(p).name} size={16} />
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="block max-w-44 truncate font-bold">{p.name}</span>
                      <span className="text-xs font-semibold text-muted-foreground">
                        {p.jerseyNumber !== null && `#${p.jerseyNumber} · `}
                        {(p.position && t.positions[p.position]) ?? "–"}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="px-2 py-2">
                  <div className="flex gap-1">
                    {row.cells.map((c) => (
                      <span
                        key={c.game.matchId}
                        title={t.cell(formatDate(c.game.date, locale, { day: "numeric", month: "short", year: "2-digit" }), c.game.isHome, c.game.opponentName, c.game.score, c.game.minutes, c.game.started, c.game.national)}
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-foreground font-black tabular-nums",
                          c.hit === null ? "bg-secondary text-muted-foreground" : c.hit ? "bg-[var(--hit-block)] text-white" : "bg-[var(--miss-block)] text-white",
                          !c.game.started && "border-dashed",
                        )}
                      >
                        {c.value ?? "–"}
                      </span>
                    ))}
                    {Array.from({ length: Math.max(0, size - row.cells.length) }, (_, i) => (
                      <span key={`empty-${i}`} aria-hidden="true" className="size-8 shrink-0 rounded-lg border-2 border-dashed border-foreground/25" />
                    ))}
                  </div>
                </td>
                <td className="px-3 py-2 text-right">
                  {row.total === 0 ? (
                    <span className="text-muted-foreground">{t.noData}</span>
                  ) : (
                    <span className="flex items-center justify-end gap-2 whitespace-nowrap">
                      <span className="tabular-nums text-muted-foreground">
                        {row.hits}/{row.total}
                      </span>
                      <span
                        className={cn(
                          "poster rounded-lg border-2 border-foreground px-1.5 text-base tabular-nums",
                          row.rate! >= 0.7 ? "bg-[var(--hit-block)] text-white" : row.rate! >= 0.4 ? "bg-[var(--yellow)]" : "bg-white",
                        )}
                      >
                        {formatPercent(Math.round(row.rate! * 100), locale)}
                      </span>
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                  {t.empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{t.dashed}</p>
    </div>
  );
}
