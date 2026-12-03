// Tüm sayfaların altındaki footer: üç eşit sütun (hakkında · sayfalar · nasıl çalışır) ve yasal bilgilendirme notu.
// Sayfa kısa olsa da en altta durması için layout'ta gövde flex-col + içerik flex-1 olmalı.
import Link from "next/link";
import { Logo, StatsMark } from "@/components/logo";
import { LanguageSwitch } from "@/components/language-switch";
import { getDictionary } from "@/i18n/server";

const LINKS = [
  { href: "/", key: "matches" },
  { href: "/trends", key: "trends" },
  { href: "/kings", key: "kings" },
  { href: "/compare", key: "compare" },
] as const;

function ColumnTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="poster mb-4 w-fit -rotate-1 rounded-full bg-[var(--yellow)] px-3 py-0.5 text-sm text-foreground">{children}</h2>;
}

export async function SiteFooter() {
  const t = await getDictionary();
  const links = [...LINKS.map((l) => ({ href: l.href, label: t.nav[l.key] })), { href: "/search", label: t.footer.search }];
  return (
    <footer className="mt-20 border-t-[3px] border-foreground bg-foreground text-white">
      <div className="mx-auto grid max-w-[92rem] gap-10 px-4 py-12 sm:grid-cols-3 sm:px-8">
        <div>
          <Link href="/" aria-label={t.footer.home} className="mb-6 inline-block">
            <Logo />
          </Link>
          <ColumnTitle>{t.footer.about}</ColumnTitle>
          <p className="leading-relaxed text-white/70">{t.footer.aboutText}</p>
          <div className="mt-6 space-y-2">
            <LanguageSwitch />
            {t.footer.partial && <p className="text-xs text-white/60">{t.footer.partial}</p>}
          </div>
        </div>

        <div>
          <ColumnTitle>{t.footer.pages}</ColumnTitle>
          <ul className="poster grid gap-y-1 text-2xl">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-white transition-colors hover:text-[var(--pink)]">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <ColumnTitle>{t.footer.how}</ColumnTitle>
          <ul className="space-y-2.5 text-sm text-white/80">
            {t.footer.howItems.map((h) => (
              <li key={h} className="flex gap-2.5">
                <StatsMark className="mt-0.5 size-4" />
                {h}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/15">
        <div className="mx-auto max-w-[92rem] space-y-1.5 px-4 py-4 text-center text-xs leading-relaxed text-white/60">
          <p>
            {t.footer.dataNoteBefore}{" "}
            <a href="https://sports.bzzoiro.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
              Bzzoiro Sports Data
            </a>{" "}
            {t.footer.dataNoteAfter}
          </p>
          <p>{t.footer.legal}</p>
        </div>
      </div>
    </footer>
  );
}
