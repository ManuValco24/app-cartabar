import { redirect } from 'next/navigation';

import { DailyMenuEditor } from './editor';

import { AppPage, Card } from '@/components/ui';
import { getDailyMenu } from '@/lib/daily-menu';
import { upgradeMessage } from '@/lib/plans';
import { requireVenue } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export default async function DailyMenuPage() {
  const a = await requireVenue();
  if (!a) redirect('/admin');
  if (a.level < 2)
    return (
      <AppPage title="Gestionar menú del día">
        <Card title="Plan Profesional"><p className="text-zinc-700">{upgradeMessage(2)}</p></Card>
      </AppPage>
    );
  const data = await getDailyMenu(a.venue.id);
  return (
    <AppPage title="Gestionar menú del día" description="Crea tu menú del día, publícalo u ocúltalo cuando quieras. Al ocultarlo no se borra nada.">
      <DailyMenuEditor initial={data} canEdit={a.canEdit} />
    </AppPage>
  );
}
