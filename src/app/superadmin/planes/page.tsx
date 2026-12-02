import { asc } from 'drizzle-orm';

import { saveGrace, savePlan } from '../actions';

import { AppPage, button, Card, input } from '@/components/ui';
import { db } from '@/db';
import { plans } from '@/db/schema';
import { DEFAULT_GRACE_DAYS, platformNumber } from '@/lib/tenant';
import { formatPrice } from '@/lib/format';

function PlanForm({ p }: { p?: typeof plans.$inferSelect }) {
  return (
    <form action={savePlan} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto_auto] sm:items-end">
      {p ? <input name="id" type="hidden" value={p.id} /> : null}
      <label className="text-sm">Nombre<input className={input} defaultValue={p?.name} name="name" required /></label>
      <label className="text-sm">Precio (€)<input className={input} defaultValue={p ? (p.priceCents / 100).toFixed(2).replace('.', ',') : ''} name="price" required /></label>
      <label className="text-sm">Periodo<select className={input} defaultValue={p?.period ?? 'month'} name="period"><option value="month">Mensual</option><option value="year">Anual</option></select></label>
      <label className="text-sm">Máx. platos (0 = sin límite)<input className={input} defaultValue={p?.maxItems ?? 0} min={0} name="maxItems" type="number" /></label>
      {p ? <label className="flex items-center gap-1 pb-2 text-sm"><input defaultChecked={p.active} name="active" type="checkbox" /> Activo</label> : <span />}
      <button className={button.primary} type="submit">{p ? 'Guardar' : 'Crear plan'}</button>
    </form>
  );
}

export default async function Plans() {
  const [rows, grace] = await Promise.all([db.select().from(plans).orderBy(asc(plans.name)).limit(50), platformNumber('default_grace_days', DEFAULT_GRACE_DAYS)]);
  return (
    <AppPage title="Planes y ajustes" description="Solo tú puedes crear y cambiar planes. Un establecimiento no puede modificar su suscripción.">
      <Card title="Periodo de gracia general">
        <form action={saveGrace} className="flex flex-wrap items-end gap-3">
          <label className="text-sm">Días tras un impago en los que se puede seguir editando<input className={input} defaultValue={grace} min={0} name="days" type="number" /></label>
          <button className={button.primary} type="submit">Guardar</button>
        </form>
      </Card>
      <Card title="Planes">
        <div className="grid gap-4">
          {rows.map((p) => <div key={p.id}><PlanForm p={p} /><p className="mt-1 text-xs text-zinc-500">{formatPrice(p.priceCents)} / {p.period === 'year' ? 'año' : 'mes'}</p></div>)}
          <div className="border-t border-zinc-100 pt-4"><PlanForm /></div>
        </div>
      </Card>
    </AppPage>
  );
}
