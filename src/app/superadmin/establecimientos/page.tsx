import { asc, desc, eq, inArray } from 'drizzle-orm';

import { closeUserSessions, revokeAccess, setVenuePlan, setVenueStatus } from '../actions';

import { AppPage, Badge, button, Card, input } from '@/components/ui';
import { db } from '@/db';
import { bar, plans, subscriptionEvents, users, venueMembers } from '@/db/schema';
import { STATUS_LABELS } from '@/lib/tenant';

const TONE = { active: 'green', past_due: 'amber', suspended: 'red', cancelled: 'gray' } as const;

export default async function Venues() {
  const [venues, planRows, members] = await db.batch([
    db.select().from(bar).orderBy(desc(bar.createdAt)).limit(100),
    db.select().from(plans).orderBy(asc(plans.name)).limit(50),
    db
      .select({ venueId: venueMembers.venueId, userId: users.id, email: users.email })
      .from(venueMembers)
      .innerJoin(users, eq(users.id, venueMembers.userId))
      .limit(300),
  ]);
  const ids = venues.map((v) => v.id);
  const events = ids.length
    ? await db.select().from(subscriptionEvents).where(inArray(subscriptionEvents.venueId, ids)).orderBy(desc(subscriptionEvents.createdAt)).limit(300)
    : [];
  return (
    <AppPage title="Establecimientos" description="Suspende, reactiva, cambia el plan o el periodo de gracia. Nunca se borran datos por impago.">
      {venues.map((v) => (
        <Card key={v.id} title={<span className="flex flex-wrap items-center gap-2">{v.name} <Badge tone={TONE[v.status as keyof typeof TONE] ?? 'gray'}>{STATUS_LABELS[v.status] ?? v.status}</Badge></span>} action={<span className="text-xs text-zinc-500">/c/{v.slug}</span>}>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="grid gap-4">
              <form action={setVenueStatus} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input name="venueId" type="hidden" value={v.id} />
                <select className={input} defaultValue={v.status} name="status">
                  {Object.entries(STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
                <input className={input} name="reason" placeholder="Motivo (opcional)" />
                <button className={`${button.primary} mt-1.5`} type="submit">Cambiar estado</button>
              </form>
              <form action={setVenuePlan} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input name="venueId" type="hidden" value={v.id} />
                <select className={input} defaultValue={v.planId ?? ''} name="planId">
                  <option value="">Sin plan</option>
                  {planRows.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input className={input} defaultValue={v.graceDays ?? ''} min={0} name="graceDays" placeholder="Días de gracia (vacío = general)" type="number" />
                <button className={`${button.secondary} mt-1.5`} type="submit">Guardar</button>
              </form>
              <div>
                <p className="text-sm font-medium">Usuarios</p>
                {members.filter((m) => m.venueId === v.id).map((m) => (
                  <div key={m.userId} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{m.email}</span>
                    <span className="flex gap-2">
                      <form action={closeUserSessions}><input name="userId" type="hidden" value={m.userId} /><button className={button.secondary} type="submit">Cerrar sesiones</button></form>
                      <form action={revokeAccess}><input name="userId" type="hidden" value={m.userId} /><button className={button.secondary} type="submit">Revocar acceso</button></form>
                    </span>
                  </div>
                ))}
                {members.every((m) => m.venueId !== v.id) ? <p className="mt-1 text-sm text-zinc-500">Sin usuarios todavía.</p> : null}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium">Historial</p>
              <ul className="mt-2 space-y-1 text-sm text-zinc-600">
                {events.filter((e) => e.venueId === v.id).slice(0, 6).map((e) => (
                  <li key={e.id}>{new Date(e.createdAt).toLocaleDateString('es-ES')} · {STATUS_LABELS[e.fromStatus] ?? '—'} → {STATUS_LABELS[e.toStatus] ?? e.toStatus}{e.reason ? ` · ${e.reason}` : ''}</li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      ))}
    </AppPage>
  );
}
