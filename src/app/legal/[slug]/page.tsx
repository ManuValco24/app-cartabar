import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';

import { AppPage, Card } from '@/components/ui';
import { db } from '@/db';
import { legalDocs } from '@/db/schema';

export const dynamic = 'force-dynamic';

export default async function LegalDoc({ params }: { params: Promise<{ slug: string }> }) {
  const [d] = await db.select().from(legalDocs).where(eq(legalDocs.slug, (await params).slug)).limit(1);
  if (!d) notFound();
  return (
    <AppPage title={d.title} action={<Link className="text-sm text-brand" href="/legal">← Todos los textos</Link>}>
      <Card>
        <div className="max-w-prose space-y-4 leading-relaxed text-zinc-800">
          {d.body.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
        </div>
        <p className="mt-6 text-xs text-zinc-500">Actualizado el {new Date(d.updatedAt).toLocaleDateString('es-ES')}</p>
      </Card>
    </AppPage>
  );
}
