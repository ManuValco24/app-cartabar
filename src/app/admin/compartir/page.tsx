import { AppPage } from '@/components/ui';

import { Share } from './share';

export default function SharePage() {
  return (
    <AppPage title="QR y PDF" description="Imprime el QR para las mesas o descarga la carta en PDF.">
      <Share />
    </AppPage>
  );
}
