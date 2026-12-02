'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** The public cartas (`/c/<local>`) have their own header and footer: the shared shell is hidden there. */
export function ShellGate({ children }: { children: ReactNode }) {
  return usePathname().startsWith('/c/') ? null : children;
}
