'use client';

import { useEffect, useRef, useState } from 'react';

interface UseSyncPollingOptions {
  enabled: boolean;
  intervalMs?: number;
  idleTimeoutMs?: number;
  onSync: () => Promise<void> | void;
}

export function useSyncPolling({
  enabled,
  intervalMs = 4000,
  idleTimeoutMs = 60000,
  onSync,
}: UseSyncPollingOptions) {
  const [isPaused, setIsPaused] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  useEffect(() => {
    if (!enabled) return;

    const markActive = () => {
      const wasPaused = isPaused;
      lastActivityRef.current = Date.now();
      if (wasPaused && document.visibilityState === 'visible') {
        setIsPaused(false);
        void onSyncRef.current();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setIsPaused(true);
      } else {
        lastActivityRef.current = Date.now();
        setIsPaused(false);
        void onSyncRef.current();
      }
    };

    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('touchstart', markActive, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    const timer = window.setInterval(() => {
      const now = Date.now();
      const hidden = document.visibilityState === 'hidden';
      const idle = now - lastActivityRef.current > idleTimeoutMs;
      if (hidden || idle) {
        setIsPaused(true);
        return;
      }
      setIsPaused(false);
      void onSyncRef.current();
    }, intervalMs);

    return () => {
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('touchstart', markActive);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(timer);
    };
  }, [enabled, intervalMs, idleTimeoutMs, isPaused]);

  return { isPaused };
}
