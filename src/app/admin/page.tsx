import { asc, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { db } from '@/db';
import { bar, categories, items } from '@/db/schema';
import { AppPage } from '@/components/ui';
import { loadPage } from '@/lib/load-page';
import { requireVenue } from '@/lib/tenant';

import { BarCard, CategoriesCard, ColorsCard, ItemsManager } from './manager';

export default async function AdminPage() {
  const a = await requireVenue();
  if (!a) redirect('/admin');
  const v = a.venue.id;
  const { data } = await loadPage(() => [
    db.select().from(bar).where(eq(bar.id, v)).limit(1),
    db.select().from(categories).where(eq(categories.venueId, v)).orderBy(asc(categories.position)).limit(50),
    db.select().from(items).where(eq(items.venueId, v)).orderBy(asc(items.position)).limit(500),
  ]);
  const [b, cats, its] = data;
  return (
    <AppPage title="Tu carta" description="Cambia el logo, los platos, los precios y el orden. Los cambios se ven al momento.">
      <BarCard name={b[0]?.name ?? ''} logoUrl={b[0]?.logoUrl ?? null} phone={b[0]?.phone ?? ''} />
      <ColorsCard colors={b[0]?.colors ?? ''} />
      <ItemsManager cats={cats} items={its} />
      <CategoriesCard cats={cats} />
    </AppPage>
  );
}
