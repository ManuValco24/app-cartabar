import Link from 'next/link';

import { SignOutButton } from '@/components/sign-out-button';
import { currentSession } from '@/lib/auth';
import { hasShell, site } from '@/lib/site';

const link =
  'rounded-md px-3 py-2 text-sm font-medium text-ink/75 transition-colors hover:bg-sand-deep hover:text-ink focus-visible:ring-2 focus-visible:ring-brand/40';
const cta =
  'whitespace-nowrap rounded-full bg-brand px-4 py-2 text-center text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-deep focus-visible:ring-2 focus-visible:ring-brand/40';

// The header every route shares (rendered by layout.tsx): edit the links in `src/lib/site.ts`, restyle it here.
// Nothing until the app has links or accounts, so a one-page app shows only what was asked for.
export async function SiteHeader() {
  if (!hasShell()) return null;
  const session = site.accounts ? await currentSession({ admin: false }) : null;
  const links = session ? [...site.nav, ...site.appNav] : site.nav;
  const navLinks = links.map((l) => (
    <Link className={link} href={l.href} key={l.href}>
      {l.label}
    </Link>
  ));
  return (
    <header className="sticky top-0 z-20 border-b border-sand-line bg-sand/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link className="flex shrink-0 items-center gap-2.5 font-display text-xl tracking-tight text-brand-deep" href="/">
          {/* the user's logo (`logo` in src/lib/site.ts); a logo that already spells the name: drop the text */}
          {site.logo ? <img alt="" className="h-9 w-auto" height={36} src={site.logo} /> : null}
          {site.name}
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {navLinks}
          {!site.accounts ? null : session ? (
            <SignOutButton className={`${link} text-left`} />
          ) : (
            <>
              <Link className={link} href="/login">
                Entrar
              </Link>
              <Link className={`${cta} ml-1`} href="/empezar">
                Empezar prueba gratuita
              </Link>
            </>
          )}
        </nav>
        <div className="flex min-w-0 items-center gap-1 md:hidden">
          {site.accounts && !session ? (
            <Link className={`${cta} px-3 py-2 text-[13px]`} href="/empezar">
              Empezar prueba gratuita
            </Link>
          ) : null}
          <details className="relative">
            <summary
              aria-label="Menú"
              className="cursor-pointer list-none rounded-md p-2 text-zinc-700 hover:bg-sand-deep [&::-webkit-details-marker]:hidden"
            >
              <svg aria-hidden className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </summary>
            <nav className="absolute right-0 mt-2 grid w-56 gap-1 rounded-2xl border border-sand-line bg-sand p-2 shadow-lg">
              {navLinks}
              {!site.accounts ? null : session ? (
                <SignOutButton className={`${link} text-left`} />
              ) : (
                <Link className={`${link} font-semibold text-brand`} href="/login">
                  Entrar (clientes)
                </Link>
              )}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
