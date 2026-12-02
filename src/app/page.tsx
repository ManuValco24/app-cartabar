import { MenuView } from './menu-view';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: { absolute: 'Carta' },
};

export default function Home({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  return <MenuView searchParams={searchParams} />;
}
