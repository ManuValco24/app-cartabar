import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { Card } from '@/components/ui';
import { getAccess } from '@/lib/tenant';

export const metadata = { title: 'Plataforma', robots: { index: false } };
export const dynamic = 'force-dynamic';

const tabs = [
  { href: '/superadmin', label: 'Resumen' },
  { href: '/superadmin/establecimientos', label: 'Establecimientos' },
  { href: '/superadmin/avisos', label: 'Avisos' },
  { href: '/superadmin/invitaciones', label: 'Invitaciones' },
  { href: '/superadmin/planes', label: 'Planes y precios' },
  { href: '/superadmin/legal', label: 'Textos legales' },
];

export default async function SuperLayout({ children }: { children: ReactNode }) {
  const a = await getAccess();
  if (!a) redirect('/login');
  if (!a.superadmin)
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <Card title="Acceso restringido">
          <p className="text-zinc-600">Esta zona es solo para el superadministrador de la plataforma.</p>
        </Card>
      </main>
    );
  return (
    <div>
      <nav className="sticky top-0 z-20 border-b border-zinc-200 bg-zinc-900 text-white">
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 py-2">
          {tabs.map((t) => (
            <Link key={t.href} href={t.href} className="shrink-0 rounded-full px-4 py-2 text-sm font-medium hover:bg-white/10">
              {t.label}
            </Link>
          ))}
          <Link href="/admin" className="ml-auto shrink-0 rounded-full px-4 py-2 text-sm font-medium text-amber-300">
            Mi carta →
          </Link>
        </div>
      </nav>
      {children}
    </div>
  );
}
