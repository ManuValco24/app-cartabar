'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Tab = { id: string; name: string };

function trackSection(id: string, venue: string) {
  const key = `visit:section:${id}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch {
    /* storage blocked: count anyway */
  }
  void fetch('/api/visit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind: 'section', ref: id, venue }),
    keepalive: true,
  }).catch(() => {});
}

/** Sticky category bar: anchor links, the section in view highlighted, wraps so all show on screen. */
export function CategoryTabs({ tabs, label, venue = 'bar' }: { tabs: Tab[]; label: string; venue?: string }) {
  const [active, setActive] = useState(tabs[0]?.id ?? '');
  const lockUntil = useRef(0);
  
  const activate = useCallback((id: string) => {
    setActive(id);
    trackSection(id, venue);
  }, [venue]);

  useEffect(() => {
    const sections = tabs.map((t) => document.getElementById(`cat-${t.id}`)).filter((el): el is HTMLElement => !!el);
    if (!sections.length || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (Date.now() < lockUntil.current) return;
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) activate(hit.target.id.replace(/^cat-/, ''));
      },
      { rootMargin: '-130px 0px -65% 0px', threshold: 0 },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [tabs, activate]);

  return (
    <nav
      aria-label={label}
      className="sm:sticky sm:top-0 z-30 border-b border-sand-line bg-sand/95 shadow-[0_6px_16px_-12px_oklch(0.3_0.05_50/0.5)] backdrop-blur"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap justify-center gap-2 px-4 py-3 sm:px-6">
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <a
              aria-current={on ? 'true' : undefined}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-base font-semibold shadow-sm ring-1 ring-sand-line transition-colors focus-visible:ring-2 focus-visible:ring-brand/40 ${
                on ? 'bg-brand text-white ring-brand' : 'bg-sand-deep text-ink hover:bg-sand-line/70'
              }`}
              href={`#cat-${t.id}`}
              key={t.id}
              onClick={() => {
                lockUntil.current = Date.now() + 900;
                activate(t.id);
              }}
            >
              {t.name}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
