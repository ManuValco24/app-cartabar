import { getAuth } from '@/lib/auth';
import { mayRegister } from '@/lib/invite';

// Sign-up is closed: only the platform owner's address, or an e-mail with a valid invitation (and its token), may
// create an account. The database refuses any other new user too (trigger users_invite_only), so Google or any other
// way in is covered as well.
const handle = async (req: Request) => {
  const { pathname } = new URL(req.url);
  if (req.method === 'POST' && pathname.endsWith('/sign-up/email')) {
    const body = (await req.clone().json().catch(() => null)) as { email?: unknown } | null;
    const ok = await mayRegister(String(body?.email ?? ''), req.headers.get('x-invite') ?? '');
    if (!ok) {
      console.log('sign-up refused: no valid invitation');
      return Response.json(
        { code: 'INVITE_REQUIRED', message: 'El registro es solo por invitación. Pide una al administrador de la plataforma.' },
        { status: 403 },
      );
    }
  }
  return getAuth(req).handler(req);
};

export { handle as GET, handle as POST };
