/** 650 → "6,50 €" */
export const formatPrice = (cents: number) =>
  `${(cents / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/** "6,5" or "6.50" → 650; null when invalid */
export function parsePriceCents(v: string): number | null {
  const n = Number(v.trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
  return Math.round(n * 100);
}

export const LANGS = [
  { code: 'en', label: 'English', name: 'English' },
  { code: 'fr', label: 'Français', name: 'French' },
  { code: 'de', label: 'Deutsch', name: 'German' },
  { code: 'it', label: 'Italiano', name: 'Italian' },
  { code: 'pt', label: 'Português', name: 'Portuguese' },
] as const;
