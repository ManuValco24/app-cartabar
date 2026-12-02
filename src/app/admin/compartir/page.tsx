import { eq } from 'drizzle-orm';

import { AppPage } from '@/components/ui';
import { db } from '@/db';
import { bar } from '@/db/schema';
import { loadPage } from '@/lib/load-page';

import { Share } from './share';

export default async function SharePage() {
  const { data } = await loadPage(() => [db.select().from(bar).where(eq(bar.id, 'bar')).limit(1)]);
  return (
    <AppPage title="QR y PDF" description="Imprime el QR para las mesas o descarga la carta en PDF. El QR lleva el logo del bar en el centro.">
      <Share logoUrl={data[0][0]?.logoUrl ?? null} />
    </AppPage>
  );
}
