import { asc, eq } from 'drizzle-orm';

import { db } from '@/db';
import { bar, categories, items } from '@/db/schema';
import { AppPage } from '@/components/ui';
import { loadPage } from '@/lib/load-page';

import { BarCard, CategoriesCard, ColorsCard, ItemsManager } from './manager';

export default async function AdminPage() {
  const { data } = await loadPage(() => [
    db.select().from(bar).where(eq(bar.id, 'bar')).limit(1),
    db.select().from(categories).orderBy(asc(categories.position)).limit(50),
    db.select().from(items).orderBy(asc(items.position)).limit(500),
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
