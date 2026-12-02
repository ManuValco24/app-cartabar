import { and, asc, eq } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';

import { SignupForm } from './signup-form';

import { db } from '@/db';
import { plans } from '@/db/schema';
import { trialDaysFor } from '@/lib/billing';
import { formatPrice } from '@/lib/format';
import { site } from '@/lib/site';

export const metadata: Metadata = { title: 'Empezar prueba gratuita', description: `Crea tu cuenta en ${site.name} y prueba la carta digital gratis.` };

export default async function Start({ searchParams }: { searchParams: Promise<{ plan?: string; interval?: string }> }) {
  await connection();
  const q = await searchParams;
  const rows = await db.select().from(plans).where(and(eq(plans.active, true))).orderBy(asc(plans.sortOrder)).limit(20);
  const opts = await Promise.all(rows.map(async (p) => ({ id: p.id, name: p.name, month: formatPrice(p.priceCents), year: p.priceYearCents > 0 ? formatPrice(p.priceYearCents) : null, trial: await trialDaysFor(p) })));
  const first = opts.find((o) => o.id === q.plan) ?? opts[0];
  return (
    <main className="bg-linear-to-b from-brand/10 to-transparent px-4 py-12">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-center font-display text-3xl font-semibold tracking-tight">Empieza tu prueba gratuita</h1>
        <p className="mt-2 text-center text-zinc-600">
          {first && first.trial > 0 ? `${first.trial} días gratis, sin cobros durante la prueba. ` : ''}Cancela cuando quieras desde tu panel.
        </p>
        {opts.length === 0 ? (
          <p className="mt-8 rounded-xl bg-white p-6 text-center shadow-sm">Ahora mismo no hay planes disponibles. Vuelve a intentarlo más tarde.</p>
        ) : (
          <SignupForm initialInterval={q.interval === 'year' ? 'year' : 'month'} initialPlan={first?.id ?? ''} plans={opts} />
        )}
        <p className="mt-6 text-center text-sm text-zinc-600">¿Ya tienes cuenta? <Link className="font-medium text-brand underline" href="/login">Entrar</Link></p>
      </div>
    </main>
  );
}
