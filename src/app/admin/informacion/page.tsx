import { redirect } from 'next/navigation';

import { InfoForm } from './form';

import { AppPage } from '@/components/ui';
import { requireVenue } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export default async function InfoPage() {
  const a = await requireVenue();
  if (!a) redirect('/admin');
  const v = a.venue;
  return (
    <AppPage title="Información del bar" description="Lo que escribas aquí aparece al final de tu carta. Puedes dejar en blanco lo que no quieras mostrar.">
      <InfoForm
        canEdit={a.canEdit}
        initial={{ about: v.about, address: v.address, mapsUrl: v.mapsUrl, hours: v.hours, instagram: v.instagram, website: v.website, wifi: v.wifi, allergyNote: v.allergyNote }}
      />
    </AppPage>
  );
}
