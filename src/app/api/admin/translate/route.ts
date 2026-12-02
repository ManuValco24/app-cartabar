import { generateObject } from 'ai';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { z } from 'zod';

import { model } from '@/agents/model';
import { db } from '@/db';
import { categories, items, translations } from '@/db/schema';
import { LANGS } from '@/lib/format';
import { requireVenueEdit } from '@/lib/tenant';

export async function POST(req: Request) {
  const a = await requireVenueEdit();
  if ('error' in a) return Response.json({ ok: false, error: a.error }, { status: a.error.startsWith('Inicia') ? 401 : 403 });
  const v = a.venue.id;
  const { lang } = (await req.json().catch(() => ({}))) as { lang?: string };
  const target = LANGS.find((l) => l.code === lang);
  if (!target) return Response.json({ ok: false, error: 'Idioma no válido.' }, { status: 400 });
  const [cats, its] = await Promise.all([
    db.select().from(categories).where(eq(categories.venueId, v)).orderBy(asc(categories.position)).limit(50),
    db.select().from(items).where(and(eq(items.venueId, v), ne(items.status, 'hidden'))).limit(300),
  ]);
  const entries = [
    ...cats.map((c) => ({ key: `category:${c.id}`, name: c.name, description: '' })),
    ...its.map((i) => ({ key: `item:${i.id}`, name: i.name, description: i.description })),
  ];
  try {
    const { object } = await generateObject({
      model: model('fast'),
      maxRetries: 1,
      schema: z.object({
        entries: z.array(z.object({ key: z.string(), name: z.string(), description: z.string() })),
      }),
      prompt: `Translate this Spanish bar menu into ${target.name}. Keep each "key" unchanged. Translate "name" and "description" naturally for a restaurant menu (keep proper names of dishes understandable, short). Empty descriptions stay empty.\n${JSON.stringify(entries)}`,
    });
    const valid = new Map(entries.map((e) => [e.key, e]));
    const rows = object.entries
      .filter((e) => valid.has(e.key) && e.name.trim())
      .map((e) => {
        const [kind, refId] = e.key.split(':');
        return { id: `${kind}-${refId}-${target.code}`, venueId: v, kind, refId, lang: target.code, name: e.name.trim().slice(0, 120), description: (e.description ?? '').trim().slice(0, 300), reviewed: false };
      });
    for (let i = 0; i < rows.length; i += 12)
      await db
        .insert(translations)
        .values(rows.slice(i, i + 12))
        .onConflictDoUpdate({
          target: [translations.kind, translations.refId, translations.lang],
          set: { name: sql`excluded.name`, description: sql`excluded.description`, reviewed: sql`0` },
        });
    console.log('translated menu', target.code, rows.length);
    return Response.json({ ok: true, data: { count: rows.length } });
  } catch (err) {
    console.error('translate failed', err);
    return Response.json({ ok: false, error: 'No se pudo traducir ahora. Inténtalo en un momento.' }, { status: 502 });
  }
}
