import Link from 'next/link';

import { hasShell, site } from '@/lib/site';

// The footer of every route except the public carta (which has its own): name, year and the way back to the menu.
export function SiteFooter() {
  if (!hasShell()) return null;
  return (
    <footer className="border-t border-sand-line bg-sand-deep/60 py-8 text-sm text-ink/70">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
        <p className="flex items-center gap-3">
          {site.logo ? <img alt="" className="h-7 w-auto" height={28} src={site.logo} /> : null}
          <span>
            © {new Date().getFullYear()} {site.name}
          </span>
        </p>
        <Link className="rounded-md px-2 py-1 underline-offset-4 hover:underline" href="/legal">
          Información legal
        </Link>
        <Link
          className="rounded-md px-2 py-1 font-medium text-brand underline-offset-4 transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-brand/40"
          href="/"
        >
          Ver la carta
        </Link>
      </div>
    </footer>
  );
}
