import { useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * Keeps the screen awake while `active` is true, when supported by the browser.
 * Safely no-ops on unsupported platforms and releases on pause or unmount.
 */
export function useWakeLock(active: boolean) {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithWakeLock) : null;
    if (!active || !nav?.wakeLock) {
      return;
    }

    let cancelled = false;

    async function requestLock() {
      try {
        if (!nav?.wakeLock || cancelled) return;
        sentinelRef.current = await nav.wakeLock.request('screen');
      } catch {
        // Ignore Wake Lock denial (battery saver, background tab, etc.).
      }
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        void requestLock();
      }
    }

    void requestLock();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      const sentinel = sentinelRef.current;
      sentinelRef.current = null;
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [active]);
}
