// Karşılaştırma sayfalarının karşılıklı çubuk satırı: ortada etiket, iki yana büyüyen kalın çubuklar; iyi olan taraf
// renkli ve kalın yazılı. higherIsBetter null ise kimse vurgulanmaz (yalnızca bilgi).
import { cn } from "@/lib/utils";

export function CompareRow({
  label, a, b, format, higherIsBetter = true,
}: {
  label: string;
  a: number | null;
  b: number | null;
  format: (n: number | null) => string;
  higherIsBetter?: boolean | null;
}) {
  const better = higherIsBetter !== null && a !== null && b !== null && a !== b ? ((a > b) === higherIsBetter ? "a" : "b") : null;
  const max = Math.max(a ?? 0, b ?? 0) || 1;
  const bar = (v: number | null, side: "a" | "b") => (
    <div className={cn("flex h-4 flex-1 overflow-hidden rounded-full border-2 border-foreground bg-white", side === "a" && "justify-end")}>
      <div
        className={cn("h-full", better === side ? (side === "a" ? "bg-home" : "bg-away") : "bg-foreground/20")}
        style={{ width: `${((v ?? 0) / max) * 100}%` }}
      />
    </div>
  );
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2.5 sm:gap-4">
      <div className="flex items-center gap-2 sm:gap-3">
        <span className={cn("poster w-14 shrink-0 text-right text-2xl tabular-nums sm:w-16", better === "a" ? "text-home-text" : "text-foreground/70")}>{format(a)}</span>
        <div className="hidden flex-1 sm:flex">{bar(a, "a")}</div>
      </div>
      <span className="w-28 text-center text-sm font-bold sm:w-44">{label}</span>
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="hidden flex-1 sm:flex">{bar(b, "b")}</div>
        <span className={cn("poster w-14 shrink-0 text-2xl tabular-nums sm:w-16", better === "b" ? "text-away-text" : "text-foreground/70")}>{format(b)}</span>
      </div>
    </div>
  );
}

