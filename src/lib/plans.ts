// What each commercial plan includes. Checked on the server; hiding a button is never the only protection.
export const PLAN_LEVEL: Record<string, number> = { basico: 1, profesional: 2, premium: 3 };

/** 1 Básico, 2 Profesional, 3 Premium. No plan (the original venue, manual accounts) = everything. */
export function planLevel(planId: string | null | undefined) {
  if (!planId) return 3;
  return PLAN_LEVEL[planId] ?? 1;
}

export const PLAN_NAMES = ['', 'Básico', 'Profesional', 'Premium'];
export const upgradeMessage = (min: number) => `Esta función está incluida en el plan ${PLAN_NAMES[min]} y superiores. Cambia de plan en «Mi suscripción».`;
