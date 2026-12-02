import { count, desc, eq, gt, gte, isNull, sum, and } from 'drizzle-orm';

import { AppPage, Card, Stat } from '@/components/ui';
import { db } from '@/db';
import { bar, invitations, items, subscriptionEvents, users, visitStats } from '@/db/schema';
import { STATUS_LABELS } from '@/lib/tenant';

export default async function Overview() {
  const since = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
  const [byStatus, nItems, nUsers, pending, views, events] = await db.batch([
    db.select({ status: bar.status, n: count() }).from(bar).groupBy(bar.status),
    db.select({ n: count() }).from(items),
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(invitations).where(and(isNull(invitations.usedAt), isNull(invitations.revokedAt), gt(invitations.expiresAt, Date.now()))),
    db.select({ n: sum(visitStats.count) }).from(visitStats).where(and(eq(visitStats.kind, 'view'), gte(visitStats.day, since))),
    db
      .select({ e: subscriptionEvents, name: bar.name })
      .from(subscriptionEvents)
      .innerJoin(bar, eq(bar.id, subscriptionEvents.venueId))
      .orderBy(desc(subscriptionEvents.createdAt))
      .limit(15),
  ]);
  const total = byStatus.reduce((s, r) => s + r.n, 0);
  return (
    <AppPage title="Plataforma" description="Estadísticas generales y registro de cambios de suscripción.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Establecimientos" value={total} hint={byStatus.map((r) => `${STATUS_LABELS[r.status] ?? r.status}: ${r.n}`).join(' · ')} />
        <Stat label="Usuarios" value={nUsers[0]?.n ?? 0} />
        <Stat label="Platos publicados" value={nItems[0]?.n ?? 0} />
        <Stat label="Visitas (30 días)" value={Number(views[0]?.n ?? 0)} hint={`${pending[0]?.n ?? 0} invitaciones pendientes`} />
      </div>
      <Card title="Últimos cambios de estado">
        {events.length === 0 ? (
          <p className="text-zinc-600">Aún no hay cambios.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {events.map(({ e, name }) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  <strong>{name}</strong>: {STATUS_LABELS[e.fromStatus] ?? '—'} → {STATUS_LABELS[e.toStatus] ?? e.toStatus}
                  {e.reason ? <span className="text-zinc-500"> · {e.reason}</span> : null}
                </span>
                <span className="text-zinc-500">{new Date(e.createdAt).toLocaleString('es-ES')}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AppPage>
  );
}
