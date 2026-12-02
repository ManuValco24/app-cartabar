import { requireSuper } from '@/lib/tenant';

/** The superadmin's session, or null (platform-level actions only). Establishment staff use `requireVenue*`. */
export const requireAdmin = requireSuper;
