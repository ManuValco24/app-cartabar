import { asc, desc, eq } from 'drizzle-orm';

import { revokeInvitation } from '../actions';
import { InviteForm } from '../invite-form';

import { AppPage, Badge, button, Card } from '@/components/ui';
import { db } from '@/db';
import { bar, invitations, plans } from '@/db/schema';

export default async function Invites() {
  const [list, venues, planRows] = await db.batch([
    db.select({ i: invitations, venue: bar.name }).from(invitations).innerJoin(bar, eq(bar.id, invitations.venueId)).orderBy(desc(invitations.createdAt)).limit(100),
    db.select({ id: bar.id, name: bar.name }).from(bar).orderBy(asc(bar.name)).limit(200),
    db.select({ id: plans.id, name: plans.name }).from(plans).where(eq(plans.active, true)).orderBy(asc(plans.name)).limit(50),
  ]);
  const now = Date.now();
  return (
    <AppPage title="Invitaciones" description="Nadie puede crear una cuenta ni publicar una carta sin una invitación tuya.">
      <Card title="Nueva invitación"><InviteForm plans={planRows} venues={venues} /></Card>
      <Card title="Enviadas">
        {list.length === 0 ? <p className="text-zinc-600">Todavía no has invitado a nadie.</p> : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {list.map(({ i, venue }) => {
              const state = i.usedAt ? ['Usada', 'green'] : i.revokedAt ? ['Revocada', 'gray'] : i.expiresAt < now ? ['Caducada', 'amber'] : ['Pendiente', 'blue'];
              return (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span><strong>{i.email}</strong> · {venue} <Badge tone={state[1] as 'green'}>{state[0]}</Badge></span>
                  {state[0] === 'Pendiente' ? <form action={revokeInvitation}><input name="id" type="hidden" value={i.id} /><button className={button.secondary} type="submit">Revocar</button></form> : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </AppPage>
  );
}
