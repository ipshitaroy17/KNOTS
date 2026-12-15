'use client';

import { useEffect, useState } from 'react';

export const refreshUnreadInboxEvent = 'knots:refresh-unread-inbox';

export function useUnreadInbox(enabled: boolean, pathname: string) {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let request: AbortController | undefined;
    async function refresh() {
      if (document.visibilityState !== 'visible') return;
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const result = await fetch('/api/inbox/unread', { cache: 'no-store', signal: current.signal });
        if (!result.ok && result.status !== 401) return;
        const data: { unread?: unknown } = await result.json();
        if (!active || current.signal.aborted) return;
        setUnread(typeof data.unread === 'number' && Number.isSafeInteger(data.unread) && data.unread > 0 ? data.unread : 0);
      } catch { /* Keep the last known count during temporary network failures. */ }
    }

    void refresh();
    const interval = window.setInterval(refresh, 45_000);
    window.addEventListener('focus', refresh);
    window.addEventListener(refreshUnreadInboxEvent, refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      request?.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      window.removeEventListener(refreshUnreadInboxEvent, refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [enabled, pathname]);

  return enabled ? unread : 0;
}
