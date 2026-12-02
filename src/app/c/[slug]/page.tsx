import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';

import { MenuView } from '../../menu-view';

import { db } from '@/db';
import { bar } from '@/db/schema';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string | string[] }> };

async function venueOf(slug: string) {
  const [v] = await db.select({ id: bar.id, name: bar.name }).from(bar).where(eq(bar.slug, slug.toLowerCase())).limit(1);
  return v ?? null;
}

export async function generateMetadata({ params }: Props) {
  const v = await venueOf((await params).slug);
  return { title: { absolute: v ? `Carta · ${v.name}` : 'Carta' } };
}

export default async function VenueMenu({ params, searchParams }: Props) {
  const { slug } = await params;
  const v = await venueOf(slug);
  if (!v) notFound();
  return <MenuView base={`/c/${slug.toLowerCase()}`} searchParams={searchParams} venue={v.id} />;
}
