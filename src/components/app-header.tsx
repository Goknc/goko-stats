"use client";
// Tüm sayfaların üstündeki sabit menü: logo, sekmeler, arama kutusu, tarih seçici (takvimli).
// Mobil ve tablet (<1024px): logo + tarih + ☰ düğmesi; düğme arama kutusunu ve sekmeleri alt alta açar. Geniş ekran: tek satır.
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { todayTR } from "@/lib/dates";
import { DatePicker } from "@/components/date-picker";
import { SearchBox } from "@/components/search-box";
import { Logo } from "@/components/logo";
import { LanguageSwitch } from "@/components/language-switch";
import { useI18n } from "@/i18n/client";
import type { Dictionary } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";

// Siyah üst çubuk, poster harfli logo, hap sekmeler (seçili sarı ve eğik), altında renkli kayan şerit (ticker)

const NAV: { href: string; key: keyof Dictionary["nav"] }[] = [
  { href: "/", key: "matches" },
  { href: "/trends", key: "trends" },
  { href: "/kings", key: "kings" },
  { href: "/compare", key: "compare" },
];

// Tarihe bağlı sayfalar (tarih seçici bunlarda görünür, sekme bağlantıları seçili günü taşır)
const DATED = ["/", "/trends"];

export function AppHeader({ ticker }: { ticker?: React.ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const { t } = useI18n();

  const date = params.get("date") ?? todayTR();
  const onMatchPage = pathname.startsWith("/matches/");
  // Maç detayında tarih seçici, maçın günüyle (?date=) gelindiyse görünür; seçim maç listesine götürür
  const showDate = onMatchPage ? params.has("date") : DATED.includes(pathname);
  // Gün değişince sayfanın diğer seçimleri (ör. maç listesinde saat sıralaması) korunur
  const go = (d: string) => {
    if (onMatchPage) return router.push(`/?date=${d}`);
    const next = new URLSearchParams(params.toString());
    next.set("date", d);
    router.push(`${pathname}?${next.toString()}`);
  };

  const isActive = (href: string) => (href === "/" ? pathname === "/" || onMatchPage : pathname.startsWith(href));
  const hrefOf = (href: string) => (DATED.includes(href) && params.has("date") ? `${href}?date=${date}` : href);

  return (
    <header className="sticky top-0 z-20 bg-foreground text-white">
      <div className="mx-auto flex max-w-[92rem] items-center gap-x-2 px-3 py-2.5 sm:gap-x-6 sm:px-8">
        <Link href={hrefOf("/")} aria-label={t.header.home}>
          <Logo />
        </Link>

        {/* Masaüstü sekmeleri */}
        <nav className="hidden min-w-0 gap-2.5 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={hrefOf(item.href)}
              className={cn(
                "poster shrink-0 whitespace-nowrap rounded-full border-2 px-4 py-1 text-base transition-all",
                isActive(item.href)
                  ? "-rotate-2 border-[var(--yellow)] bg-[var(--yellow)] text-foreground shadow-[3px_3px_0_var(--pink)]"
                  : "border-white/40 text-white hover:-rotate-1 hover:border-white hover:bg-white hover:text-foreground",
              )}
            >
              {t.nav[item.key]}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <SearchBox className="mr-2 hidden w-56 lg:block xl:w-64" />
          {showDate && <DatePicker date={date} onChange={go} />}

          {/* Mobil menü düğmesi */}
          <button
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? t.header.closeMenu : t.header.openMenu}
            aria-expanded={menuOpen}
            className="ml-1 shrink-0 rounded-full border-2 border-white/50 p-1.5 text-white hover:bg-white/10 lg:hidden"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobil menü: sekmeler alt alta */}
      {menuOpen && (
        <nav className="space-y-2 border-t border-white/20 px-3 py-3 lg:hidden">
          <SearchBox className="mx-1 mb-2" onNavigate={() => setMenuOpen(false)} />
          <LanguageSwitch className="mx-1 mb-2" />
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={hrefOf(item.href)}
              onClick={() => setMenuOpen(false)}
              className={cn(
                "poster flex items-center rounded-2xl border-2 px-4 py-2 text-3xl transition-colors",
                isActive(item.href)
                  ? "border-[var(--yellow)] bg-[var(--yellow)] text-foreground"
                  : "border-white/30 text-white hover:bg-white hover:text-foreground",
              )}
            >
              {t.nav[item.key]}
            </Link>
          ))}
        </nav>
      )}
      {/* Kayan şerit: günün maçları ve krallar (sunucuda hazırlanır, bkz. components/ticker) */}
      {ticker}
    </header>
  );
}
