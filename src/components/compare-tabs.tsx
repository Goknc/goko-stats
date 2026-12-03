// Karşılaştırma sayfalarının üstündeki sekme: takımlar (/compare) ya da oyuncular (/compare/players)
import Link from "next/link";
import { cn } from "@/lib/utils";
import { getDictionary } from "@/i18n/server";

const TABS = [
  { key: "teams", href: "/compare" },
  { key: "players", href: "/compare/players" },
] as const;

export async function CompareTabs({ active, className }: { active: (typeof TABS)[number]["key"]; className?: string }) {
  const t = await getDictionary();
  return (
    <nav aria-label={t.compareTabs.label} className={cn("flex gap-2", className)}>
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={active === tab.key ? "page" : undefined}
          className={cn(
            "poster rounded-full border-2 border-foreground px-5 py-1 text-xl transition-transform",
            active === tab.key ? "bg-foreground text-white shadow-[3px_3px_0_var(--pink)]" : "bg-white hover:-rotate-2 hover:bg-[var(--yellow)]",
          )}
        >
          {t.compareTabs[tab.key]}
        </Link>
      ))}
    </nav>
  );
}
