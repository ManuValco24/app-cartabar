'use client';

import { useEffect } from 'react';

/** Counts one opening of the carta per browser session (nothing is shown). */
export function VisitTracker({ venue = 'bar' }: { venue?: string }) {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(`visit:view:${venue}`)) return;
      sessionStorage.setItem(`visit:view:${venue}`, '1');
    } catch {
      /* storage blocked: count anyway */
    }
    void fetch('/api/visit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'view', venue }),
      keepalive: true,
    }).catch(() => {});
  }, [venue]);
  return null;
}
