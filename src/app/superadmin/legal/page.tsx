import { asc } from 'drizzle-orm';

import { saveLegal } from '../actions';

import { AppPage, button, Card, input } from '@/components/ui';
import { db } from '@/db';
import { legalDocs } from '@/db/schema';

export default async function LegalAdmin() {
  const docs = await db.select().from(legalDocs).orderBy(asc(legalDocs.position)).limit(20);
  return (
    <AppPage title="Textos legales" description="Plantillas con huecos entre [corchetes]: rellénalas y que las revise un abogado antes de publicarlas.">
      {docs.map((d) => (
        <Card key={d.slug} title={d.title} action={<a className="text-sm text-brand" href={`/legal/${d.slug}`}>Ver</a>}>
          <form action={saveLegal} className="grid gap-3">
            <input name="slug" type="hidden" value={d.slug} />
            <input className={input} defaultValue={d.title} name="title" required />
            <textarea className={`${input} min-h-48`} defaultValue={d.body} name="body" />
            <button className={`${button.primary} justify-self-start`} type="submit">Guardar</button>
          </form>
        </Card>
      ))}
    </AppPage>
  );
}
