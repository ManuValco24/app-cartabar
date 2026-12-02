'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** The public carta (`/`) has its own header and footer: the shared shell is hidden there. */
export function ShellGate({ children }: { children: ReactNode }) {
  return usePathname() === '/' ? null : children;
}
