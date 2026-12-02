import { AppPage } from '@/components/ui';

import { Importer } from './importer';

export default function ImportPage() {
  return (
    <AppPage
      title="Importar la carta de papel"
      description="Haz una foto nítida de la carta (o sube un PDF). La leemos y te proponemos los platos para que los revises antes de añadirlos."
    >
      <Importer />
    </AppPage>
  );
}
