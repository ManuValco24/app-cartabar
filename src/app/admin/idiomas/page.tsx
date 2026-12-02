import { asc } from 'drizzle-orm';

import { AppPage } from '@/components/ui';
import { db } from '@/db';
import { translations } from '@/db/schema';
import { loadPage } from '@/lib/load-page';

import { Languages } from './languages';

export default async function LanguagesPage() {
  const { data } = await loadPage(() => [
    db.select().from(translations).orderBy(asc(translations.lang), asc(translations.kind)).limit(2000),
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
