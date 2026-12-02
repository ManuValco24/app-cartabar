import { desc, eq } from 'drizzle-orm';

import { AppPage, Badge, Card } from '@/components/ui';
import { db } from '@/db';
import { bar, emailLog } from '@/db/schema';
import { MAIL_LABELS, type MailKind } from '@/lib/billing';

export const dynamic = 'force-dynamic';

export default async function Notices({ searchParams }: { searchParams: Promise<{ errores?: string }> }) {
  const onlyErrors = (await searchParams).errores === '1';
  const base = db.select({ e: emailLog, name: bar.name }).from(emailLog).leftJoin(bar, eq(bar.id, emailLog.venueId));
  const rows = await (onlyErrors ? base.where(eq(emailLog.status, 'error')) : base).orderBy(desc(emailLog.createdAt)).limit(100);
  return (
    <AppPage title="Avisos enviados" description="Correos automáticos a los clientes y errores de envío." action={<a className="text-sm text-brand underline" href={onlyErrors ? '/superadmin/avisos' : '/superadmin/avisos?errores=1'}>{onlyErrors ? 'Ver todos' : 'Solo errores'}</a>}>
      <Card>
        {rows.length === 0 ? <p className="text-zinc-600">No hay avisos {onlyErrors ? 'con error' : 'todavía'}.</p> : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {rows.map(({ e, name }) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b>{MAIL_LABELS[e.kind as MailKind] ?? e.kind}</b> · {name ?? e.venueId} · <span className="text-zinc-500">{e.toEmail}</span>{e.error ? <span className="block text-red-700">{e.error}</span> : null}</span>
                <span className="flex items-center gap-2"><Badge tone={e.status === 'sent' ? 'green' : 'red'}>{e.status === 'sent' ? 'Enviado' : 'Error'}</Badge><span className="text-zinc-500">{new Date(e.createdAt).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' })}</span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AppPage>
  );
}
