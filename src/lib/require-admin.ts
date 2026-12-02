import { currentSession } from '@/lib/auth';
import { isAdmin } from '@/lib/admin';

/** The signed-in admin's session, or null: every admin action and route checks it. */
export async function requireAdmin() {
  const session = await currentSession();
  return session && isAdmin(session.user) ? session : null;
}
