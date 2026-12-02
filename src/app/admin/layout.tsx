import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { Card } from '@/components/ui';
import { isAdmin } from '@/lib/admin';
import { currentSession } from '@/lib/auth';

export const metadata = { title: 'Panel del bar', robots: { index: false } };

const tabs = [
  { href: '/admin', label: 'Carta' },
  { href: '/admin/idiomas', label: 'Idiomas' },
  { href: '/admin/importar', label: 'Importar' },
  { href: '/admin/compartir', label: 'QR y PDF' },
  { href: '/admin/estadisticas', label: 'Visitas' },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await currentSession();
  if (!session) redirect('/login');
  if (!isAdmin(session.user))
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <Card title="Acceso solo para el dueño">
          <p className="text-zinc-600">
            Esta cuenta no tiene permiso para el panel. Entra con el correo del dueño y confirma el código que te llega.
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
          <Link href="/" className="ml-auto shrink-0 rounded-full px-4 py-2 text-sm font-medium text-brand">
            Ver carta →
          </Link>
        </div>
      </nav>
      {children}
    </div>
  );
}
