import Link from 'next/link';

import { hasShell, site } from '@/lib/site';

const a = 'rounded-md py-1 underline-offset-4 transition-colors hover:text-sand hover:underline focus-visible:ring-2 focus-visible:ring-mustard/50';

const legal = [
  { href: '/legal', label: 'Información legal' },
  { href: '/legal/privacidad', label: 'Privacidad' },
  { href: '/legal/condiciones-de-uso', label: 'Condiciones de uso' },
  { href: '/legal/condiciones-de-suscripcion', label: 'Condiciones de suscripción' },
  { href: '/legal/cancelaciones', label: 'Cancelaciones' },
];

// The footer of every route except the public cartas (which have their own).
export function SiteFooter() {
  if (!hasShell()) return null;
  return (
    <footer className="bg-brand-deep text-sm text-sand/75">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="flex items-center gap-3 font-display text-2xl text-sand">
            {site.logo ? <img alt="" className="h-8 w-auto" height={32} src={site.logo} /> : null}
            {site.name}
          </p>
          <p className="mt-3 max-w-xs leading-6">La carta digital de tu bar o restaurante, lista en minutos y siempre al día.</p>
        </div>
        <nav aria-label="Producto" className="grid content-start gap-1">
          <p className="mb-1 font-semibold text-sand">Producto</p>
          {site.nav.map((l) => (
            <Link className={a} href={l.href} key={l.href}>
              {l.label}
            </Link>
          ))}
          <Link className={a} href="/c/la-esquina">
            Ver una carta de ejemplo
          </Link>
          <Link className={a} href="/login">
            Entrar (clientes)
          </Link>
        </nav>
        <nav aria-label="Legal" className="grid content-start gap-1">
          <p className="mb-1 font-semibold text-sand">Legal</p>
          {legal.map((l) => (
            <Link className={a} href={l.href} key={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-t border-sand/15 py-5 text-center text-xs text-sand/60">
        © {new Date().getFullYear()} {site.name}
      </div>
    </footer>
  );
}
