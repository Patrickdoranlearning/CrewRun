// React hooks over the offline layer (Wave 5 — Phase 12).
//
// useOnlineStatus()  — live boolean from navigator.onLine + online/offline events.
// usePendingSync()   — live count of writes waiting to sync (drives the badge).

import { useEffect, useState } from 'react';
import { pendingCount, subscribePending } from './queue';

/** True while the browser reports connectivity. Re-renders on change. */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

/** Number of writes queued offline and waiting to sync. */
export function usePendingSync(): number {
  const [count, setCount] = useState(pendingCount());
  useEffect(() => subscribePending(setCount), []);
  return count;
}
