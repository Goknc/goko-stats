// Maç şeridi: form şeridinin geniş hali. Her kutucukta rakibin logosu ve takımın gözünden skor
// (oyuncu trendlerinde skor yerine oyuncunun o maçtaki değeri: kaç şut, kaç faul...);
// trend gerçekleştiyse nane yeşili, gerçekleşmediyse pembe, veri yoksa gri. SOLDAN SAĞA YENİDEN ESKİYE: en soldaki en son maç.
// Kutucuklar esner (10-15-20 maç alana yayılır); sığmazsa yana kayar ve kaydırma soldan, en yeni maçtan başlar.
// StripGroup içindeyse aynı gruptaki şeritler birlikte kayar.
import Link from "next/link";
import { TeamLogo } from "@/components/entity-image";
import type { StripRow } from "@/lib/analysis";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

// slots: şeridin ayıracağı kutucuk sayısı (alt alta iki şerit hizalı kalsın diye); eksikler boş yer tutar
// show: "score" takımın gözünden skor, "value" oyuncunun o maçtaki sayısı (oyuncu trendleri)
// Kutucuğun açıklaması: kayıtlı uzun açıklama yoksa (günün trendleri önbelleği) rakip ve skor
const titleOf = (e: StripRow, show: "score" | "value") => {
  const base = e.label ?? [e.opponentName, e.score].filter(Boolean).join(" ");
  return show === "value" && e.score && e.label ? `${e.label} · ${e.score}` : base;
};

export function MatchStrip({
  evidence, slots = 0, show = "score", locale = "tr",
}: { evidence: StripRow[]; slots?: number; show?: "score" | "value"; locale?: Locale }) {
  const hits = evidence.filter((e) => e.outcome === true).length;
  const total = evidence.filter((e) => e.outcome !== null).length;

  return (
    <div
      data-strip
      className="pop-scroll flex gap-1 overflow-x-auto pb-2 pl-0.5 pr-1.5 pt-2"
      role="img"
      aria-label={locale === "tr" ? `${total} maçın ${hits} tanesinde gerçekleşti` : `Happened in ${hits} of ${total} matches`}
    >
      {/* evidence en yeniden eskiye gelir */}
      {evidence.map((e, i) => (
        <Link
          key={e.matchId}
          href={`/matches/${e.matchId}`}
          prefetch={false}
          title={titleOf(e, show)}
          className={cn(
            "relative flex min-w-[38px] max-w-14 flex-1 basis-0 flex-col items-center gap-0.5 rounded-xl border-2 border-foreground px-0.5 pb-1 pt-1.5 transition-transform hover:-translate-y-1 hover:-rotate-3",
            e.outcome === null ? "bg-unknown" : e.outcome ? "bg-[#b9f5df]" : "bg-[#ffc2dc]",
          )}
        >
          {e.opponentId !== undefined ? (
            <TeamLogo id={e.opponentId} name={e.opponentName ?? ""} size={24} />
          ) : (
            <span className="size-6" />
          )}
          {show === "value" ? (
            <span className="poster text-base leading-none tabular-nums">{e.value ?? "–"}</span>
          ) : (
            <span className="poster text-sm leading-none tabular-nums">{e.score ?? "–"}</span>
          )}
          {/* En yeni maç işareti */}
          {i === 0 && <span className="absolute -right-1 -top-1.5 size-3 rounded-full border-2 border-foreground bg-[var(--yellow)]" />}
        </Link>
      ))}
      {Array.from({ length: Math.max(0, slots - evidence.length) }, (_, i) => (
        <span key={`bos-${i}`} className="min-w-[38px] max-w-14 flex-1 basis-0 border-2 border-transparent" aria-hidden="true" />
      ))}
    </div>
  );
}
