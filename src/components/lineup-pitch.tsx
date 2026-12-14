// Maç detayı: iki takımın ilk 11'i sahada mevki mevki, altında yedekler ve maç öncesi eksikler.
// Başlıktaki etiket kadronun kaynağını söyler: kesin ilk 11, tahmini ilk 11 ya da son maçın ilk 11'i.
// Her oyuncunun altında seçilen istatistikte son 5/10 maçı kutucuk kutucuk (en soldaki en son maç):
// eşiğe ulaştıysa yeşil, ulaşamadıysa kırmızı, veri yoksa gri. İstatistik, eşik ve filtreler iki takım için ortak.
"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";
import type { LineupPlayer, LineupSource, TeamLineup } from "@/lib/lineup";
import type { BoardPlayer } from "@/lib/player-board";
import { pitchRows } from "@/lib/engine/lineup-pick";
import { BOARD_STATS, boardRow, type BoardFilter, type BoardRow, type BoardStat } from "@/lib/engine/player-board";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlayerPhoto, TeamLogo } from "@/components/entity-image";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { statLabel } from "@/lib/stat-labels";
import { useI18n } from "@/i18n/client";
import { defineMessages, type Locale } from "@/i18n/config";

const M = defineMessages(
  {
    sources: { CONFIRMED: "Kesin ilk 11", PREDICTED: "Tahmini ilk 11", PREVIOUS: "Son maçın ilk 11'i", ESTIMATED: "Tahmini ilk 11", SQUAD: "Tahmini ilk 11" },
    notePredicted: "Maç öncesi tahmini kadro; kadro açıklanınca kesin ilk 11 ile güncellenir.",
    notePrevious: (m: string | undefined) => `Kadro henüz açıklanmadı; takımın bir önceki maçındaki ilk 11 gösteriliyor: ${m}.`,
    noteEstimated: (n: number) => `Kadro henüz açıklanmadı; takımın son ${n} maçında en sık ilk 11 başlayan oyunculardan oluşturuldu.`,
    noteSquad: "Bu takımın maç verisi olmadığı için kadro listesinden oluşturuldu.",
    positions: { G: "KL", D: "DF", M: "OS", F: "FV" } as Record<string, string>,
    noCells: "Bu oyuncunun seçilen maçlarda verisi yok",
    cell: (date: string, home: boolean, opp: string, score: string, min: number, started: boolean) =>
      `${date} · ${home ? "ev" : "dep"} · ${opp} ${score} · ${min} dk${started ? "" : " (yedekten)"}`,
    noSquad: "Bu maç için henüz kadro verisi yok.",
    bench: "Yedekler",
    benchHits: (n: number) => `Son ${n} maçta eşiğe ulaştığı maç`,
    missing: "Eksikler",
    title: "Kadrolar",
    helpData:
      "İlk 11 sahada mevkisine göre dizili. İstatistik ve eşik seç; oyuncunun altındaki kutucuklar o istatistikte son maçlarını gösterir (en soldaki en son maç): eşiğe ulaştıysa yeşil, ulaşamadıysa kırmızı.",
    helpPlain: "İlk 11 sahada mevkisine göre dizili; oyuncuya tıklayınca sayfası açılır.",
    stat: "İstatistik",
    threshold: "Eşik",
    lower: "Eşiği azalt",
    raise: "Eşiği artır",
    matchCount: "Maç sayısı",
    last: (n: number) => `Son ${n}`,
    venue: "Saha",
    all: "Tümü",
    home: "Evinde",
    away: "Deplasmanda",
    startsOnly: "Yalnızca ilk 11",
    nationalOnly: "Yalnızca milli takım",
  },
  {
    sources: { CONFIRMED: "Confirmed XI", PREDICTED: "Predicted XI", PREVIOUS: "Last match's XI", ESTIMATED: "Predicted XI", SQUAD: "Predicted XI" },
    notePredicted: "Predicted line-up before the match; it updates with the confirmed XI once announced.",
    notePrevious: (m: string | undefined) => `Line-up not announced yet; showing the starting XI from the team's previous match: ${m}.`,
    noteEstimated: (n: number) => `Line-up not announced yet; built from the players who started most often in the team's last ${n} matches.`,
    noteSquad: "Built from the squad list because there is no match data for this team.",
    positions: { G: "GK", D: "DF", M: "MF", F: "FW" },
    noCells: "No data for this player in the selected matches",
    cell: (date: string, home: boolean, opp: string, score: string, min: number, started: boolean) =>
      `${date} · ${home ? "home" : "away"} · ${opp} ${score} · ${min} min${started ? "" : " (sub)"}`,
    noSquad: "No line-up data for this match yet.",
    bench: "Substitutes",
    benchHits: (n: number) => `Matches reaching the threshold in the last ${n}`,
    missing: "Absences",
    title: "Line-ups",
    helpData:
      "Starting XIs laid out by position. Pick a stat and threshold; the boxes under each player show their recent matches for that stat (leftmost is the latest): green if they reached the threshold, red if not.",
    helpPlain: "Starting XIs laid out by position; click a player to open their page.",
    stat: "Stat",
    threshold: "Threshold",
    lower: "Lower threshold",
    raise: "Raise threshold",
    matchCount: "Matches",
    last: (n: number) => `Last ${n}`,
    venue: "Venue",
    all: "All",
    home: "Home",
    away: "Away",
    startsOnly: "Starts only",
    nationalOnly: "National team only",
  },
);
type T = (typeof M)["tr"];

const SOURCE_CLASS: Record<Exclude<LineupSource, "NONE">, string> = {
  CONFIRMED: "bg-[#b9f5df]",
  PREDICTED: "bg-[var(--yellow)]",
  PREVIOUS: "bg-[#cfe0ff]",
  ESTIMATED: "bg-[var(--yellow)]",
  SQUAD: "bg-[var(--yellow)]",
};

function sourceNote(l: TeamLineup, t: T): string | null {
  if (l.source === "PREDICTED") return t.notePredicted;
  if (l.source === "PREVIOUS") return t.notePrevious(l.previousMatch);
  if (l.source === "ESTIMATED") return t.noteEstimated(l.basedOn);
  if (l.source === "SQUAD") return t.noteSquad;
  return null;
}

const shortDay = (d: number, locale: Locale) => formatDate(d, locale, { day: "numeric", month: "short", year: "2-digit" });

// "Kylian Mbappé" → "Mbappé", "Virgil van Dijk" → "van Dijk"
function shortName(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length <= 1) return name;
  const particles = new Set(["van", "von", "de", "da", "di", "del", "der", "den", "dos", "le", "la", "el", "al", "bin", "ter", "ten"]);
  let start = words.length - 1;
  while (start > 1 && particles.has(words[start - 1].toLocaleLowerCase("tr"))) start--;
  return words.slice(start).join(" ");
}

const cellColor = (hit: boolean | null) =>
  hit === null ? "bg-secondary text-muted-foreground" : hit ? "bg-[var(--hit-block)] text-white" : "bg-[var(--miss-block)] text-white";

const CELL = "size-[14px] rounded-[3px] text-[9px] sm:size-[18px] sm:rounded-[4px] sm:text-[11px]";

// Oyuncunun son maçları: 5'erli satırlar, en soldaki en son maç. Verisi az ya da hiç olmayan oyuncuda boş yerler
// gösterilir; böylece bütün kutular aynı boyda kalır ve saha hizası kaymaz.
function Squares({ row, size }: { row: BoardRow | null; size: number }) {
  const { locale } = useI18n();
  const t = M[locale];
  const cells = row?.cells ?? [];
  return (
    <span
      title={cells.length ? undefined : t.noCells}
      className="mt-1 grid grid-cols-5 gap-[2px] rounded-lg border-[1.5px] border-foreground bg-white p-1 sm:p-[5px]"
    >
      {cells.map((c) => (
        <span
          key={c.game.matchId}
          title={t.cell(shortDay(c.game.date, locale), c.game.isHome, c.game.opponentName, c.game.score, c.game.minutes, c.game.started)}
          className={cn("flex items-center justify-center font-black leading-none tabular-nums", CELL, cellColor(c.hit))}
        >
          {c.value ?? "–"}
        </span>
      ))}
      {Array.from({ length: Math.max(0, size - cells.length) }, (_, i) => (
        <span key={`empty-${i}`} aria-hidden="true" className={cn("border border-dashed border-foreground/25", CELL)} />
      ))}
    </span>
  );
}

// Hatlar: hepsi en geniş hat kadar genişlikte bir iç kutuda, kendi içinde ortalı. Dar ekranda 5 kişilik hat sığmazsa saha
// yana kayar; kaydırma ortadan başlar ki az kişili hatlar (forvet, kaleci) ekranın ortasında görünsün.
function PitchRows({ rows, render }: { rows: LineupPlayer[][]; render: (p: LineupPlayer) => React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);
  return (
    <div ref={ref} className="relative overflow-x-auto px-1 pb-4 pt-5 sm:px-3">
      <div className="flex w-max min-w-full flex-col gap-4 sm:gap-5">
        {rows.map(
          (row, i) =>
            row.length > 0 && (
              <div key={i} className="flex items-start justify-center gap-1.5 sm:justify-evenly sm:gap-1">
                {row.map(render)}
              </div>
            ),
        )}
      </div>
    </div>
  );
}

function PitchPlayer({ p, row, size }: { p: LineupPlayer; row: BoardRow | null; size: number | null }) {
  return (
    <Link href={`/players/${p.id}`} title={p.injury ? `${p.name} · ${p.injury}` : p.name} className="group flex w-[5.6rem] flex-col items-center sm:w-[7rem]">
      <span className="relative">
        <span className="photocard overflow-hidden border-2 shadow-[2px_2px_0_var(--ink)] transition-transform group-hover:-translate-y-1 group-hover:-rotate-6">
          <PlayerPhoto id={p.id} name={p.name} size={52} className="size-11 sm:size-[52px]" />
        </span>
        {p.jerseyNumber !== null && (
          <span className="poster absolute -bottom-1 -left-2 flex h-5 min-w-5 items-center justify-center rounded-full border-[1.5px] border-foreground bg-[var(--yellow)] px-1 text-xs leading-none">
            {p.jerseyNumber}
          </span>
        )}
        {p.injury && (
          <span className="absolute -right-1.5 -top-1 flex size-4 items-center justify-center rounded-full border-[1.5px] border-foreground bg-[var(--miss-block)] text-[10px] font-black leading-none text-white">
            !
          </span>
        )}
      </span>
      <span className="mt-1 max-w-full truncate rounded-full border-[1.5px] border-foreground bg-white px-1.5 text-[11px] font-bold leading-snug sm:text-xs">
        {shortName(p.name)}
      </span>
      {size !== null && <Squares row={row} size={size} />}
    </Link>
  );
}

type Shared = Omit<BoardFilter, "size"> & { size: number | null }; // size null: oyuncu verisi yok, kutucuk gösterilmez

function TeamPitch({
  team, lineup, board, shared,
}: {
  team: { id: number; name: string };
  lineup: TeamLineup;
  board: Map<number, BoardPlayer>;
  shared: Shared;
}) {
  const { locale } = useI18n();
  const t = M[locale];
  const rowOf = (id: number): BoardRow | null => {
    const p = board.get(id);
    if (!p || shared.size === null) return null;
    return boardRow(p.games, { ...shared, size: shared.size });
  };

  const header = (
    <div className="flex flex-wrap items-center gap-2.5">
      <TeamLogo id={team.id} name={team.name} size={32} />
      <Link href={`/teams/${team.id}`} className="poster text-2xl leading-none hover:underline">
        {team.name}
      </Link>
      {lineup.source !== "NONE" && (
        <span className={cn("rounded-full border-2 border-foreground px-2.5 py-0.5 text-xs font-bold", SOURCE_CLASS[lineup.source])}>
          {t.sources[lineup.source]}
        </span>
      )}
    </div>
  );

  if (lineup.source === "NONE") {
    return (
      <div className="space-y-3">
        {header}
        <p className="rounded-2xl border-2 border-dashed border-foreground/40 bg-secondary/60 px-4 py-8 text-center font-medium text-muted-foreground">
          {t.noSquad}
        </p>
      </div>
    );
  }

  const rows = pitchRows(lineup.starters);
  const note = sourceNote(lineup, t);
  return (
    <div className="space-y-3">
      {header}
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      {/* Saha: hücum üstte, kaleci altta */}
      <div className="relative overflow-hidden rounded-2xl border-[2.5px] border-foreground bg-[#7ddcb4] shadow-[5px_5px_0_var(--ink)]">
        {/* Çim şeritleri ve çizgiler */}
        <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgb(255_255_255/0.14)_0_12.5%,transparent_12.5%_25%)]" aria-hidden="true" />
        <div className="absolute inset-x-0 top-0 border-t-[3px] border-white/80" aria-hidden="true" />
        <div className="absolute left-1/2 top-0 size-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white/80" aria-hidden="true" />
        <div className="absolute bottom-0 left-1/2 h-20 w-[58%] -translate-x-1/2 border-[3px] border-b-0 border-white/80" aria-hidden="true" />
        <div className="absolute bottom-0 left-1/2 h-9 w-[28%] -translate-x-1/2 border-[3px] border-b-0 border-white/80" aria-hidden="true" />
        <PitchRows rows={[rows.attack, rows.midfield, rows.defence, rows.keeper]} render={(p) => <PitchPlayer key={p.id} p={p} row={rowOf(p.id)} size={shared.size} />} />
      </div>

      {lineup.bench.length > 0 && (
        <div>
          <h4 className="poster mb-2 text-base">{t.bench}</h4>
          <ul className="flex flex-wrap gap-1.5">
            {lineup.bench.map((p) => {
              const r = rowOf(p.id);
              return (
                <li key={p.id}>
                  <Link
                    href={`/players/${p.id}`}
                    title={p.injury ?? undefined}
                    className="flex items-center gap-1.5 rounded-full border-2 border-foreground bg-white py-0.5 pl-0.5 pr-2.5 text-sm font-semibold transition-colors hover:bg-[var(--yellow)]"
                  >
                    <PlayerPhoto id={p.id} name={p.name} size={26} />
                    {shortName(p.name)}
                    {p.position && t.positions[p.position] && <span className="text-[10px] font-bold text-muted-foreground">{t.positions[p.position]}</span>}
                    {r && r.total > 0 && (
                      <span title={t.benchHits(r.cells.length)} className="rounded-full bg-secondary px-1.5 text-[11px] font-bold tabular-nums">
                        {r.hits}/{r.total}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {lineup.missing.length > 0 && (
        <div>
          <h4 className="poster mb-2 text-base">{t.missing}</h4>
          <ul className="flex flex-wrap gap-1.5">
            {lineup.missing.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/players/${p.id}`}
                  className="flex items-center gap-1.5 rounded-full border-2 border-foreground bg-[#ffd6d6] py-0.5 pl-0.5 pr-2.5 text-sm font-semibold transition-colors hover:bg-[var(--yellow)]"
                >
                  <PlayerPhoto id={p.id} name={p.name} size={26} />
                  {shortName(p.name)}
                  <span className="text-[11px] font-bold text-muted-foreground">{p.reason}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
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

interface LineupPitchProps {
  home: { id: number; name: string };
  away: { id: number; name: string };
  squads: { home: TeamLineup; away: TeamLineup };
  board: BoardPlayer[]; // oyuncuların son maçları (oyuncu verisi olmayan turnuvada boş)
  national: boolean; // milli maç: "yalnızca milli takım" seçimi görünür ve açık başlar
}

function Pills<T extends string | number>({
  label, options, value, onChange,
}: {
  label: string;
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-fit rounded-full border-2 border-foreground bg-white p-1 text-sm shadow-[3px_3px_0_var(--ink)]">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn("whitespace-nowrap rounded-full px-3 py-0.5 font-bold", value === o.key ? "bg-foreground text-white" : "text-muted-foreground hover:text-foreground")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function LineupPitch({ home, away, squads, board, national }: LineupPitchProps) {
  const { locale } = useI18n();
  const t = M[locale];
  const [stat, setStat] = useState<BoardStat>("shotsTotal");
  const [line, setLine] = useState(1);
  const [size, setSize] = useState(5);
  const [venue, setVenue] = useState<BoardFilter["venue"]>("all");
  const [startsOnly, setStartsOnly] = useState(false);
  const [nationalOnly, setNationalOnly] = useState(national);
  const byId = new Map(board.map((p) => [p.id, p]));
  const hasData = board.length > 0;
  const shared: Shared = { stat, line, size: hasData ? size : null, venue, startsOnly, nationalOnly };

  return (
    <Card>
      <CardHeader className="space-y-3">
        <CardTitle className="text-xl">{t.title}</CardTitle>
        <p className="text-muted-foreground">
          {hasData ? t.helpData : t.helpPlain}
        </p>
        {hasData && (
          <div className="flex flex-wrap items-center gap-2">
            {/* İstatistik: yerel select, tema stiliyle */}
            <label className="relative">
              <span className="sr-only">{t.stat}</span>
              <select
                value={stat}
                onChange={(e) => {
                  const key = e.target.value as BoardStat;
                  setStat(key);
                  setLine(BOARD_STATS.find((s) => s.key === key)!.line);
                }}
                className="poster cursor-pointer appearance-none rounded-full border-2 border-foreground bg-[var(--yellow)] py-1 pl-4 pr-10 text-lg leading-tight shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                {BOARD_STATS.map((s) => (
                  <option key={s.key} value={s.key} className="font-sans text-base">
                    {statLabel(s.label, locale)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2" strokeWidth={3} aria-hidden="true" />
            </label>
            <div className="flex items-center rounded-full border-2 border-foreground bg-white p-0.5 shadow-[3px_3px_0_var(--ink)]" aria-label={t.threshold}>
              <button type="button" onClick={() => setLine((l) => Math.max(1, l - 1))} aria-label={t.lower} className="rounded-full p-1.5 hover:bg-secondary">
                <Minus className="size-4" />
              </button>
              <span className="poster min-w-12 text-center text-lg tabular-nums">{line}+</span>
              <button type="button" onClick={() => setLine((l) => l + 1)} aria-label={t.raise} className="rounded-full p-1.5 hover:bg-secondary">
                <Plus className="size-4" />
              </button>
            </div>
            <Pills label={t.matchCount} options={[{ key: 5, label: t.last(5) }, { key: 10, label: t.last(10) }]} value={size} onChange={setSize} />
            <Pills
              label={t.venue}
              options={[{ key: "all", label: t.all }, { key: "home", label: t.home }, { key: "away", label: t.away }] as const}
              value={venue}
              onChange={setVenue}
            />
            <Check checked={startsOnly} onChange={setStartsOnly}>{t.startsOnly}</Check>
            {national && <Check checked={nationalOnly} onChange={setNationalOnly}>{t.nationalOnly}</Check>}
          </div>
        )}
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 xl:grid-cols-[repeat(2,minmax(0,1fr))]">
          <TeamPitch team={home} lineup={squads.home} board={byId} shared={shared} />
          <TeamPitch team={away} lineup={squads.away} board={byId} shared={shared} />
        </div>
      </CardContent>
    </Card>
  );
}
