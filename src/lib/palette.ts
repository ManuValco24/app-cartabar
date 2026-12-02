export const DEFAULT_PALETTE = { brand: '#a8502f', deep: '#5c2e20', mustard: '#e0a526', sand: '#f8f1e4' };

export const PALETTE_LABELS: Record<keyof typeof DEFAULT_PALETTE, string> = {
  brand: 'Color principal (precios y detalles)',
  deep: 'Color oscuro (cabecera y pie)',
  mustard: 'Color de acento (líneas y destacados)',
  sand: 'Color de fondo',
};

export function parsePalette(json: string): typeof DEFAULT_PALETTE | null {
  try {
    const o = JSON.parse(json);
    const out = { ...DEFAULT_PALETTE };
    for (const k of Object.keys(out) as (keyof typeof out)[]) {
      if (typeof o?.[k] !== 'string' || !/^#[0-9a-f]{6}$/i.test(o[k])) return null;
      out[k] = o[k];
    }
    return out;
  } catch {
    return null;
  }
}

/** CSS that overrides the theme colours of the public menu; '' when the owner kept the default palette. */
export function paletteCss(json: string): string {
  const p = json ? parsePalette(json) : null;
  if (!p) return '';
  return `:root{--color-brand:${p.brand};--color-brand-deep:${p.deep};--color-mustard:${p.mustard};--color-sand:${p.sand};--color-sand-deep:color-mix(in oklab,${p.sand},black 6%);--color-sand-line:color-mix(in oklab,${p.sand},black 14%);--color-olive:${p.deep}}`;
}
