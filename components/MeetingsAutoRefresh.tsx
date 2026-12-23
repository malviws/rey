'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getJson } from '@/lib/clientFetch';

const EVERY_MS = 60_000;

/**
 * Loads the page again when Fireflies has a new recording, or when one that was
 * still being processed is ready. It only asks while somebody looks at the page.
 */
export function MeetingsAutoRefresh({ signature }: { signature: string }) {
  const router = useRouter();

  useEffect(() => {
    let stopped = false;
    async function check() {
      if (document.hidden) return;
      try {
        const res = await getJson<{ signature: string }>('/api/fireflies/signature');
        if (!stopped && res && res.signature !== signature) router.refresh();
      } catch {
        // The next check tries again.
      }
    }
    const timer = setInterval(check, EVERY_MS);
    // Back on this page after a while: look right away.
    const onVisible = () => {
      if (!document.hidden) void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [signature, router]);

  return null;
}
