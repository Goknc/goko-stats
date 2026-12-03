// 404: bulunamayan sayfa (eşleşmeyen adresler ve notFound() çağrıları). Posterdeki "0" yerine direkten dönen bir top,
// altında arama kutusu ve ana sayfalara kısayollar.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SearchBox } from "@/components/search-box";
import { getDictionary } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return { title: { absolute: `${t.notFound.title} · Gokostats` }, robots: { index: false, follow: true } };
}

// Klasik siyah-beyaz top: ortada beşgen, çevresinde yarım beşgenler
function Ball({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="white" stroke="var(--ink)" strokeWidth="6" />
      <polygon points="50,30 69,44 62,66 38,66 31,44" fill="var(--ink)" />
      <path d="M50 30 50 6 M69 44 92 37 M62 66 76 86 M38 66 24 86 M31 44 8 37" stroke="var(--ink)" strokeWidth="5" />
      <path d="M38 8 50 4 62 8 M88 28 95 42 92 55 M82 82 70 93 58 95 M42 95 30 93 18 82 M8 55 5 42 12 28" fill="none" stroke="var(--ink)" strokeWidth="9" strokeLinecap="round" />
    </svg>
  );
}

export default async function NotFound() {
  const t = await getDictionary();
  const links = [
    { href: "/", label: t.notFound.matches, pop: "var(--blue)" },
    { href: "/trends", label: t.nav.trends, pop: "var(--pink)" },
    { href: "/kings", label: t.nav.kings, pop: "var(--purple)" },
    { href: "/compare", label: t.nav.compare, pop: "var(--yellow)" },
  ];
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col items-center px-4 py-14 text-center sm:py-20">
      <p className="marker -rotate-2 text-3xl text-[var(--purple)] sm:text-4xl">{t.notFound.tagline}</p>

      {/* 4 [top] 4 */}
      <h1 className="poster mt-2 flex items-center justify-center gap-2 text-[9rem] leading-none text-foreground [text-shadow:8px_8px_0_var(--pink)] sm:gap-4 sm:text-[14rem]">
        <span className="-rotate-6">4</span>
        <span className="relative inline-flex size-[0.78em] items-center justify-center">
          <Ball className="ball-404 size-full drop-shadow-[6px_6px_0_var(--blue)]" />
          <span className="sr-only">0</span>
        </span>
        <span className="rotate-6">4</span>
      </h1>

      <div className="mt-6 rotate-1 rounded-2xl border-[3px] border-foreground bg-[var(--yellow)] px-5 py-2 shadow-[5px_5px_0_var(--ink)]">
        <span className="poster text-2xl sm:text-3xl">{t.notFound.var}</span>
      </div>

      <p className="mt-6 max-w-xl text-lg text-muted-foreground">{t.notFound.text}</p>

      <Suspense fallback={null}>
        <SearchBox className="mt-6 w-full max-w-md" />
      </Suspense>

      <nav aria-label={t.notFound.shortcuts} className="mt-8 flex flex-wrap justify-center gap-3">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            style={{ "--pop": l.pop } as React.CSSProperties}
            className="poster rounded-full border-[2.5px] border-foreground bg-white px-5 py-1.5 text-2xl shadow-[4px_4px_0_var(--pop)] transition-transform hover:-translate-y-0.5 hover:-rotate-2"
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </main>
  );
}
