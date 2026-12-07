'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db';
import { bar } from '@/db/schema';
import { requireVenueEdit } from '@/lib/tenant';

export type InfoInput = { about: string; address: string; mapsUrl: string; hours: string; instagram: string; website: string; wifi: string; allergyNote: string };
type Result = { ok: true } | { ok: false; error: string };

const url = (v: string) => {
  const t = v.trim().slice(0, 300);
  if (!t) return '';
  const u = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    new URL(u);
    return u;
  } catch {
    return null;
  }
};

/** The venue comes from the session, never from the browser. */
export async function saveInfo(input: InfoInput): Promise<Result> {
  const a = await requireVenueEdit();
  if ('error' in a) return { ok: false, error: a.error };
  const mapsUrl = url(input.mapsUrl);
  const website = url(input.website);
  if (mapsUrl === null || website === null) return { ok: false, error: 'Un enlace no es válido. Revisa el mapa y la web.' };
  const t = (v: string, n: number) => String(v ?? '').trim().slice(0, n);
  await db
    .update(bar)
    .set({
      about: t(input.about, 800),
      address: t(input.address, 200),
      mapsUrl,
      hours: t(input.hours, 400),
      instagram: t(input.instagram, 60).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/$/, ''),
      website,
      wifi: t(input.wifi, 120),
      allergyNote: t(input.allergyNote, 400),
      updatedAt: Date.now(),
    })
    .where(eq(bar.id, a.venue.id));
  console.log('venue info saved', a.venue.id);
  revalidatePath('/');
  revalidatePath('/c/[slug]', 'page');
  revalidatePath('/admin/informacion');
  return { ok: true };
}
