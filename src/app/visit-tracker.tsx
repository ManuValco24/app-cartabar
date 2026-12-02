'use client';

import { useEffect } from 'react';

/** Counts one opening of the carta per browser session (nothing is shown). */
export function VisitTracker() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem('visit:view')) return;
      sessionStorage.setItem('visit:view', '1');
    } catch {
      /* storage blocked: count anyway */
    }
    void fetch('/api/visit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'view' }),
      keepalive: true,
    }).catch(() => {});
  }, []);
  return null;
}
