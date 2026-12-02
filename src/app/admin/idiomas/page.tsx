import { asc, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/ui';
import { db } from '@/db';
import { translations } from '@/db/schema';
import { loadPage } from '@/lib/load-page';
import { requireVenue } from '@/lib/tenant';

import { Languages } from './languages';

export default async function LanguagesPage() {
  const a = await requireVenue();
  if (!a) redirect('/admin');
  const v = a.venue.id;
  const { data } = await loadPage(() => [
    db.select().from(translations).where(eq(translations.venueId, v)).orderBy(asc(translations.lang), asc(translations.kind)).limit(2000),
  ]);
  return (
    <AppPage
      title="Carta en otros idiomas"
      description="Traduce la carta con un clic, revisa los textos y publícalos. Los clientes verán un selector de idioma."
    >
      <Languages rows={data[0]} />
    </AppPage>
  );
}
