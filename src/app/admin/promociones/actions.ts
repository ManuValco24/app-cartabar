'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db';
import { promotions } from '@/db/schema';
import { upgradeMessage } from '@/lib/plans';
import { requireVenueEdit } from '@/lib/tenant';

type Result = { ok: true } | { ok: false; error: string };

const refresh = () => {
  revalidatePath('/');
  revalidatePath('/c/[slug]', 'page');
  revalidatePath('/admin/promociones');
};

async function guard() {
  const a = await requireVenueEdit();
  if ('error' in a) return { ok: false, error: a.error } as const;
  if (a.level < 2) return { ok: false, error: upgradeMessage(2) } as const;
  return { ok: true, v: a.venue.id } as const;
}

export async function savePromotion(input: { id?: string; kind: string; title: string; body: string }): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  const title = input.title.trim().slice(0, 100);
  if (!title) return { ok: false, error: 'Escribe un título.' };
  const body = input.body.trim().slice(0, 600);
  const kind = input.kind === 'novedad' ? 'novedad' : 'promo';
  if (input.id) {
    await db.update(promotions).set({ title, body, kind }).where(and(eq(promotions.id, input.id), eq(promotions.venueId, g.v)));
  } else {
    await db.insert(promotions).values({ id: crypto.randomUUID().slice(0, 12), venueId: g.v, kind, title, body, position: Date.now() % 1_000_000_000, createdAt: Date.now() });
  }
  refresh();
  return { ok: true };
}

export async function setPromotionVisible(id: string, visible: boolean): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  await db.update(promotions).set({ visible }).where(and(eq(promotions.id, id), eq(promotions.venueId, g.v)));
  refresh();
  return { ok: true };
}

export async function deletePromotion(id: string): Promise<Result> {
  const g = await guard();
  if (!g.ok) return g;
  await db.delete(promotions).where(and(eq(promotions.id, id), eq(promotions.venueId, g.v)));
  refresh();
  return { ok: true };
}
