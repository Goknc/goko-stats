// Sosyal paylaşımlar: kulüp tweetleri ve maç özet videoları (BSD /social). Kartlar kaynağa (X, YouTube) yeni sekmede gider.
import type { SocialItem } from "@/lib/extras";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { getLocale } from "@/i18n/server";

export async function SocialFeed({ items, className }: { items: SocialItem[]; className?: string }) {
  if (!items.length) return null;
  const locale = await getLocale();
  const when = (d: Date) => formatDate(d, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {items.map((p) => (
        <a
          key={p.id}
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
          className="pop flex flex-col overflow-hidden rounded-2xl bg-white transition-transform hover:-translate-y-1"
        >
          {p.thumbnail && (
            // Dış kaynak görseli (X, YouTube): next/image için alan izni gerekmesin diye düz img
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.thumbnail} alt="" loading="lazy" className="aspect-video w-full border-b-2 border-foreground object-cover" />
          )}
          <div className="flex flex-1 flex-col gap-2 p-4">
            <div className="flex items-center gap-2 text-sm">
              <span className="rounded-full bg-foreground px-2 py-px text-xs font-bold text-white">{p.type === "video" ? "Video" : "X"}</span>
              <span className="truncate font-bold">{p.account}</span>
              {p.handle && p.type === "tweet" && <span className="truncate text-muted-foreground">@{p.handle}</span>}
            </div>
            <p className="line-clamp-4 text-sm">{p.type === "video" ? (p.title ?? p.text) : p.text}</p>
            <span className="mt-auto text-xs text-muted-foreground">{when(p.publishedAt)}</span>
          </div>
        </a>
      ))}
    </div>
  );
}
