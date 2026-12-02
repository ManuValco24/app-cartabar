import { sql } from 'drizzle-orm';

import { db } from '@/db';
import { visitStats } from '@/db/schema';

// Public beacon: counts one opening of the menu ('view') or of a section ('section'), per day.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { kind?: string; ref?: string } | null;
  const kind = body?.kind === 'section' ? 'section' : body?.kind === 'view' ? 'view' : null;
  const ref = kind === 'section' ? String(body?.ref ?? '').slice(0, 60) : '';
  if (!kind || (kind === 'section' && !ref)) return Response.json({ ok: false }, { status: 400 });
  const day = new Date().toISOString().slice(0, 10);
  await db
    .insert(visitStats)
    .values({ id: `${day}|${kind}|${ref}`, day, kind, refId: ref, count: 1 })
    .onConflictDoUpdate({ target: visitStats.id, set: { count: sql`${visitStats.count} + 1` } });
  return Response.json({ ok: true });
}
