import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { Card } from '@/components/ui';
import { getAccess } from '@/lib/tenant';

export const metadata = { title: 'Panel del bar', robots: { index: false } };

const tabs = [
  { href: '/admin', label: 'Carta' },
  { href: '/admin/informacion', label: 'Información' },
  { href: '/admin/menu-dia', label: 'Menú del día' },
  { href: '/admin/promociones', label: 'Promociones' },
  { href: '/admin/idiomas', label: 'Idiomas' },
  { href: '/admin/importar', label: 'Importar' },
  { href: '/admin/compartir', label: 'QR y PDF' },
  { href: '/admin/estadisticas', label: 'Visitas' },
  { href: '/admin/suscripcion', label: 'Mi suscripción' },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const access = await getAccess();
  if (!access) redirect('/login');
  if (!access.venue)
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <Card title="Sin establecimiento">
          <p className="text-zinc-600">
            Esta cuenta no tiene ningún establecimiento asignado. El acceso es solo por invitación del administrador de la plataforma.
          </p>
        </Card>
      </main>
    );
  return (
    <div>
      <nav className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 py-2">
          {tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="shrink-0 rounded-full px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              {t.label}
            </Link>
          ))}
          {access.superadmin ? (
            <Link href="/superadmin" className="shrink-0 rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white">
              Plataforma
            </Link>
          ) : null}
          <Link href={access.venue.id === 'bar' ? '/' : `/c/${access.venue.slug}`} className="ml-auto shrink-0 rounded-full px-4 py-2 text-sm font-medium text-brand">
            Ver carta →
          </Link>
        </div>
      </nav>
      {!access.canEdit ? (
        <div className="bg-amber-50 px-4 py-3 text-center text-sm text-amber-900" role="alert">
          {access.message}
        </div>
      ) : access.message ? (
        <div className="bg-amber-50 px-4 py-3 text-center text-sm text-amber-900">{access.message}</div>
      ) : null}
      {children}
    </div>
  );
}
