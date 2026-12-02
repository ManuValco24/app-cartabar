import Link from 'next/link';
import { asc } from 'drizzle-orm';

import { AppPage, Card } from '@/components/ui';
import { db } from '@/db';
import { legalDocs } from '@/db/schema';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Información legal' };

export default async function Legal() {
  const docs = await db.select({ slug: legalDocs.slug, title: legalDocs.title }).from(legalDocs).orderBy(asc(legalDocs.position)).limit(20);
  return (
    <AppPage title="Información legal">
      <Card>
        <ul className="grid gap-3">
          {docs.map((d) => (
            <li key={d.slug}><Link className="font-medium text-brand underline-offset-4 hover:underline" href={`/legal/${d.slug}`}>{d.title}</Link></li>
          ))}
        </ul>
      </Card>
    </AppPage>
  );
}
