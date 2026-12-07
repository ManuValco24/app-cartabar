import { redirect } from 'next/navigation';

import { DailyMenuEditor } from './editor';

import { AppPage } from '@/components/ui';
import { getDailyMenu } from '@/lib/daily-menu';
import { requireVenue } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export default async function DailyMenuPage() {
  const a = await requireVenue();
  if (!a) redirect('/admin');
  const data = await getDailyMenu(a.venue.id);
  return (
    <AppPage title="Gestionar menú del día" description="Crea tu menú del día, publícalo u ocúltalo cuando quieras. Al ocultarlo no se borra nada.">
      <DailyMenuEditor initial={data} canEdit={a.canEdit} />
    </AppPage>
  );
}
