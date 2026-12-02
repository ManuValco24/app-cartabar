'use client';

import { useRef } from 'react';

// Menú desplegable del móvil: se cierra al elegir una opción o al tocar fuera.
export function MobileMenu({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute('open');
  return (
    <details
      className="relative"
      ref={ref}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) close();
      }}
    >
      <summary
        aria-label="Menú"
        className="cursor-pointer list-none rounded-md p-2 text-zinc-700 hover:bg-sand-deep [&::-webkit-details-marker]:hidden"
      >
        <svg aria-hidden className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
          <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
        </svg>
      </summary>
      <nav
        className="absolute right-0 mt-2 grid w-56 gap-1 rounded-2xl border border-sand-line bg-sand p-2 shadow-lg"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a,button')) close();
        }}
      >
        {children}
      </nav>
      <div className="fixed inset-0 -z-10 hidden [details[open]>&]:block" onClick={close} />
    </details>
  );
}
