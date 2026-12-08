import { and, desc, eq, gte } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { AppPage, Card, Stat } from '@/components/ui';
import { db } from '@/db';
import { categories, visitStats } from '@/db/schema';
import { loadPage } from '@/lib/load-page';
import { upgradeMessage } from '@/lib/plans';
import { requireVenue } from '@/lib/tenant';

export default async function StatsPage() {
  const a = await requireVenue();
  if (!a) redirect('/admin');
  if (a.level < 3)
    return (
      <AppPage title="Visitas a la carta">
        <Card title="Plan Premium"><p className="text-zinc-700">{upgradeMessage(3)}</p></Card>
      </AppPage>
    );
  const v = a.venue.id;
  const since = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await loadPage(() => [
    db.select().from(visitStats).where(and(eq(visitStats.venueId, v), gte(visitStats.day, since))).orderBy(desc(visitStats.day)).limit(1000),
    db.select().from(categories).where(eq(categories.venueId, v)).limit(50),
  ]);
  const [rows, cats] = data;
  const views = rows.filter((r) => r.kind === 'view');
  const total = views.reduce((s, r) => s + r.count, 0);
  const todayViews = views.find((r) => r.day === today)?.count ?? 0;
  const sections = cats
    .map((c) => ({ name: c.name, n: rows.filter((r) => r.kind === 'section' && r.refId === c.id).reduce((s, r) => s + r.count, 0) }))
    .sort((a, b) => b.n - a.n);
  const top = Math.max(1, ...sections.map((s) => s.n));
  const days = Array.from({ length: 14 }, (_, k) => {
    const d = new Date(Date.now() - (13 - k) * 86_400_000).toISOString().slice(0, 10);
    return { d, n: views.find((r) => r.day === d)?.count ?? 0 };
  });
  const maxDay = Math.max(1, ...days.map((d) => d.n));
  return (
    <AppPage title="Visitas a la carta" description="Últimos 30 días.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label="Aperturas hoy" value={todayViews} />
        <Stat label="Aperturas (30 días)" value={total} />
      </div>
      <Card title="Secciones más vistas">
        {sections.every((s) => s.n === 0) ? (
          <p className="text-zinc-500">Aún no hay datos.</p>
        ) : (
          <ul className="grid gap-3">
            {sections.map((s) => (
              <li key={s.name}>
                <div className="flex justify-between text-sm"><span>{s.name}</span><span className="font-medium">{s.n}</span></div>
                <div className="mt-1 h-2.5 rounded-full bg-zinc-100"><div className="h-2.5 rounded-full bg-brand" style={{ width: `${(s.n / top) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Últimos 14 días">
        <div className="flex h-40 items-end gap-1.5">
          {days.map((d) => (
            <div key={d.d} className="flex flex-1 flex-col items-center justify-end gap-1" title={`${d.d}: ${d.n}`}>
              <span className="text-xs text-zinc-500">{d.n || ''}</span>
              <div className="w-full rounded-t bg-brand/80" style={{ height: `${Math.max(2, (d.n / maxDay) * 100)}%` }} />
              <span className="text-[10px] text-zinc-400">{d.d.slice(8)}</span>
            </div>
          ))}
        </div>
      </Card>
    </AppPage>
  );
}
