import { asc, count, eq } from 'drizzle-orm';

import { deletePlan, saveGrace, savePlan } from '../actions';

import { AppPage, button, Card, input } from '@/components/ui';
import { db } from '@/db';
import { bar, plans, subscriptions } from '@/db/schema';
import { DEFAULT_GRACE_DAYS, DEFAULT_TRIAL_DAYS } from '@/lib/billing';
import { formatPrice } from '@/lib/format';
import { platformNumber } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
const eur = (c: number) => (c / 100).toFixed(2).replace('.', ',');

function PlanForm({ p, used }: { p?: typeof plans.$inferSelect; used?: number }) {
  return (
    <form action={savePlan} className="grid gap-3 sm:grid-cols-4">
      {p ? <input name="id" type="hidden" value={p.id} /> : null}
      <label className="text-sm sm:col-span-2">Nombre<input className={input} defaultValue={p?.name} name="name" required /></label>
      <label className="text-sm">Precio mensual (€)<input className={input} defaultValue={p ? eur(p.priceCents) : ''} inputMode="decimal" name="price" required /></label>
      <label className="text-sm">Precio anual (€, 0 = sin anual)<input className={input} defaultValue={p ? eur(p.priceYearCents) : '0'} inputMode="decimal" name="priceYear" /></label>
      <label className="text-sm sm:col-span-4">Descripción<input className={input} defaultValue={p?.description} name="description" /></label>
      <label className="text-sm sm:col-span-2">Funcionalidades (una por línea)<textarea className={input} defaultValue={p?.features} name="features" rows={4} /></label>
      <div className="grid content-start gap-3 sm:col-span-2 sm:grid-cols-2">
        <label className="text-sm">Máx. platos (0 = sin límite)<input className={input} defaultValue={p?.maxItems ?? 0} min={0} name="maxItems" type="number" /></label>
        <label className="text-sm">Orden en precios<input className={input} defaultValue={p?.sortOrder ?? 0} name="sortOrder" type="number" /></label>
        <label className="text-sm">Días de prueba (vacío = general)<input className={input} defaultValue={p?.trialDays ?? ''} min={0} name="trialDays" type="number" /></label>
        <div className="grid content-end gap-1 pb-1 text-sm">
          <label className="flex items-center gap-2"><input defaultChecked={p?.trialEnabled ?? true} name="trialEnabled" type="checkbox" /> Incluye prueba gratuita</label>
          <label className="flex items-center gap-2"><input defaultChecked={p?.active ?? true} name="active" type="checkbox" /> Plan activo</label>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-4">
        <button className={button.primary} type="submit">{p ? 'Guardar plan' : 'Crear plan'}</button>
        {p ? <span className="text-xs text-zinc-500">{formatPrice(p.priceCents)}/mes · {used ?? 0} suscripciones lo usan. Cambiar el precio solo afecta a nuevas contrataciones.</span> : null}
      </div>
    </form>
  );
}

export default async function Plans() {
  const [rows, grace, trial, usage] = await Promise.all([
    db.select().from(plans).orderBy(asc(plans.sortOrder), asc(plans.name)).limit(50),
    platformNumber('default_grace_days', DEFAULT_GRACE_DAYS),
    platformNumber('trial_days', DEFAULT_TRIAL_DAYS),
    db.select({ id: subscriptions.planId, n: count() }).from(subscriptions).groupBy(subscriptions.planId),
  ]);
  const inBars = await db.select({ id: bar.planId, n: count() }).from(bar).groupBy(bar.planId);
  const used = (id: string) => (usage.find((u) => u.id === id)?.n ?? 0) + (inBars.find((u) => u.id === id)?.n ?? 0);
  return (
    <AppPage title="Planes y condiciones" description="Solo tú puedes crear y cambiar planes. Los cambios de precio no tocan las suscripciones existentes.">
      <Card title="Prueba gratuita y periodo de gracia">
        <form action={saveGrace} className="flex flex-wrap items-end gap-3">
          <label className="text-sm">Días de prueba gratuita (general)<input className={input} defaultValue={trial} min={0} name="trialDays" type="number" /></label>
          <label className="text-sm">Días de gracia tras un impago<input className={input} defaultValue={grace} min={0} name="days" type="number" /></label>
          <button className={button.primary} type="submit">Guardar</button>
        </form>
      </Card>
      <Card title="Planes">
        <div className="grid gap-8">
          {rows.map((p) => (
            <div key={p.id} className="border-b border-zinc-100 pb-6 last:border-0">
              <PlanForm p={p} used={used(p.id)} />
              {used(p.id) === 0 ? (
                <form action={deletePlan} className="mt-2"><input name="id" type="hidden" value={p.id} /><button className="text-xs text-red-700 underline" type="submit">Eliminar plan</button></form>
              ) : <p className="mt-2 text-xs text-zinc-500">No se puede eliminar mientras haya establecimientos con este plan: desactívalo.</p>}
            </div>
          ))}
          <div><p className="mb-3 font-medium">Nuevo plan</p><PlanForm /></div>
        </div>
      </Card>
    </AppPage>
  );
}
