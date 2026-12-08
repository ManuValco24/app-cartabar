import { asc, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { PromoEditor } from './editor';

import { AppPage, Card } from '@/components/ui';
import { db } from '@/db';
import { promotions } from '@/db/schema';
import { upgradeMessage } from '@/lib/plans';
import { requireVenue } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export default async function PromoPage() {
  const a = await requireVenue();
  if (!a) redirect('/admin');
  if (a.level < 2)
    return (
      <AppPage title="Promociones y novedades">
        <Card title="Plan Profesional"><p className="text-zinc-700">{upgradeMessage(2)}</p></Card>
      </AppPage>
    );
  const rows = await db.select().from(promotions).where(eq(promotions.venueId, a.venue.id)).orderBy(asc(promotions.position)).limit(100);
  return (
    <AppPage title="Promociones y novedades" description="Aparecen en tu carta, antes de las categorías. Ocúltalas cuando acaben; no se borran.">
      <PromoEditor rows={rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, visible: r.visible }))} canEdit={a.canEdit} />
    </AppPage>
  );
}
