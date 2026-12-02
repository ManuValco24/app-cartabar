import { totalum } from 'totalum-sdk';

import { requireVenueEdit } from '@/lib/tenant';

const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

// Reads a photo or PDF of the printed menu and returns the dishes it found (nothing is saved until the owner confirms).
export async function POST(req: Request) {
  const a = await requireVenueEdit();
  if ('error' in a) return Response.json({ ok: false, error: a.error }, { status: a.error.startsWith('Inicia') ? 401 : 403 });
  const file = (await req.formData()).get('file');
  if (!(file instanceof File) || !TYPES.includes(file.type) || file.size > 20_000_000)
    return Response.json({ ok: false, error: 'Sube una foto (JPG, PNG, WebP) o un PDF de hasta 20 MB.' }, { status: 400 });
  let key: string | null = null;
  try {
    const stored = await totalum.files.upload(file, { name: file.name, private: true, folder: `${a.venue.id}/import` });
    key = stored.key;
    const res = await totalum.scan.document({
      key,
      options: { scanDescription: 'A printed Spanish bar or restaurant menu with dishes, drinks and prices in euros' },
      properties: {
        items: {
          type: 'array',
          description: 'Every dish or drink on the menu',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Dish or drink name' },
              description: { type: 'string', description: 'Short description or ingredients, empty if none' },
              price: { type: 'number', description: 'Price in euros, e.g. 6.5' },
              category: { type: 'string', description: 'Section title it appears under, e.g. Para picar, Platos, Bebidas, Postres' },
            },
          },
        },
      },
    });
    const raw = ((res.data as { items?: Record<string, unknown>[] })?.items ?? []) as Record<string, unknown>[];
    const rows = raw
      .filter((r) => typeof r.name === 'string' && r.name.trim())
      .map((r) => ({
        name: String(r.name).trim(),
        description: String(r.description ?? '').trim(),
        price: typeof r.price === 'number' ? r.price.toFixed(2).replace('.', ',') : '',
        category: String(r.category ?? '').trim() || 'Platos',
      }));
    console.log('menu import read', rows.length);
    return Response.json({ ok: true, data: { rows } });
  } catch (err) {
    console.error('import failed', err);
    return Response.json({ ok: false, error: 'No se pudo leer la carta. Prueba con una foto más nítida.' }, { status: 502 });
  } finally {
    if (key) await totalum.files.delete(key).catch(() => {});
  }
}
