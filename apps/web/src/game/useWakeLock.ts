import { useEffect } from 'react';

/** Nie pozwala wygasić ekranu w trakcie partii, jeśli przeglądarka to umie. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let ended = false;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (ended) void next.release();
        else lock = next;
      } catch {}
    };
    void request();
    // Przeglądarka zwalnia blokadę po ukryciu strony, więc po powrocie prosimy o nią znowu.
    document.addEventListener('visibilitychange', request);
    return () => {
      ended = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [active]);
}
