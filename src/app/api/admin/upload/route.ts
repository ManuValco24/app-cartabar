import { eq } from 'drizzle-orm';
import { totalum } from 'totalum-sdk';

import { db } from '@/db';
import { bar } from '@/db/schema';
import { requireAdmin } from '@/lib/require-admin';
import { revalidatePath } from 'next/cache';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// target=logo: stores the file and replaces the bar's logo. target=photo: stores it and returns url + key.
export async function POST(req: Request) {
  if (!(await requireAdmin())) return Response.json({ ok: false, error: 'Inicia sesión.' }, { status: 401 });
  const form = await req.formData();
  const file = form.get('file');
  const target = form.get('target') === 'logo' ? 'logo' : 'photo';
  if (!(file instanceof File)) return Response.json({ ok: false, error: 'Falta la imagen.' }, { status: 400 });
  if (!IMAGE_TYPES.includes(file.type) || file.size > 5_000_000)
    return Response.json({ ok: false, error: 'Usa una imagen JPG, PNG o WebP de hasta 5 MB.' }, { status: 400 });
  try {
    const up = await totalum.files.upload(file, { name: file.name, folder: target, contentType: file.type });
    console.log('admin upload', target, up.key);
    if (target === 'logo') {
      const [old] = await db.select().from(bar).where(eq(bar.id, 'bar')).limit(1);
      await db.update(bar).set({ logoUrl: up.fileUrl, logoKey: up.key, updatedAt: Date.now() }).where(eq(bar.id, 'bar'));
      if (old?.logoKey) await totalum.files.delete(old.logoKey).catch(() => {});
      revalidatePath('/');
      revalidatePath('/admin');
    }
    return Response.json({ ok: true, data: { url: up.fileUrl, key: up.key } });
  } catch (err) {
    console.error('upload failed', err);
    return Response.json({ ok: false, error: 'No se pudo subir la imagen.' }, { status: 502 });
  }
}
