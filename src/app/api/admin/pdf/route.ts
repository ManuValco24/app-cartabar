import { totalum } from 'totalum-sdk';

import { formatPrice, priceLines } from '@/lib/format';
import { getMenu } from '@/lib/menu';
import { allergenList } from '@/lib/allergens';
import { requireVenue } from '@/lib/tenant';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function POST() {
  const a = await requireVenue();
  if (!a) return Response.json({ ok: false, error: 'Inicia sesión.' }, { status: 401 });
  const menu = await getMenu('es', a.venue.id);
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? '';
  const logo = menu.logoUrl ? (menu.logoUrl.startsWith('/') ? origin + menu.logoUrl : menu.logoUrl) : '';
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
    body{font-family:Georgia,serif;color:#3a2a1e;margin:0}
    header{text-align:center;margin-bottom:24px}
    header img{height:90px;width:90px;object-fit:contain}
    h1{margin:8px 0 0;font-size:34px;color:#b4532a}
    h2{font-size:22px;color:#b4532a;border-bottom:2px solid #e8d5b5;padding-bottom:4px;margin:26px 0 10px}
    .row{display:flex;justify-content:space-between;gap:16px;margin:10px 0;page-break-inside:avoid}
    .name{font-weight:bold;font-size:16px}.desc{font-size:13px;color:#6b5a4a}.price{font-weight:bold;font-size:16px;white-space:nowrap}
    .sold{opacity:.5}
  </style></head><body>
  <header>${logo ? `<img src="${esc(logo)}">` : ''}<h1>${esc(menu.barName)}</h1></header>
  ${menu.categories
    .map(
      (c) => `<h2>${esc(c.name)}</h2>${c.items
        .map(
          (i) => `<div class="row ${i.soldOut ? 'sold' : ''}"><div><div class="name">${esc(i.name)}${i.soldOut ? ' (agotado)' : ''}</div>${i.description ? `<div class="desc">${esc(i.description)}</div>` : ''}${i.allergens ? `<div class="desc">Alérgenos: ${allergenList(i.allergens).map((a) => esc(a.label)).join(', ')}</div>` : ''}</div><div class="price">${priceLines(i.prices, i.priceCents).map((l) => (l.kind === 'precio' ? formatPrice(l.cents) : `${l.label} ${formatPrice(l.cents)}`)).join('<br>')}</div></div>`,
        )
        .join('')}`,
    )
    .join('')}
  ${menu.phone ? `<h2>Reserva</h2><div class="price">${esc(menu.phone)}</div>` : ''}
  </body></html>`;
  try {
    const pdf = await totalum.pdf.fromHtml({
      name: 'carta',
      html,
      options: { format: 'A4', printBackground: true, margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' } },
    });
    console.log('menu pdf', pdf.key);
    return Response.json({ ok: true, data: { url: pdf.url } });
  } catch (err) {
    console.error('pdf failed', err);
    return Response.json({ ok: false, error: 'No se pudo crear el PDF.' }, { status: 502 });
  }
}
