import { useCallback, useEffect, useRef, useState } from 'react';

export type ConnectionState = 'online' | 'offline' | 'checking';

export interface UseNetworkStatusResult {
  state: ConnectionState;
  isOnline: boolean;
  isBrowserOnline: boolean;
  isSimulatedOffline: boolean;
  lastCheckedAt: Date | null;
  recoveredNotice: boolean;
  dismissRecoveredNotice: () => void;
  checkConnection: () => Promise<void>;
  toggleSimulatedOffline: () => void;
}

export function useNetworkStatus(pollIntervalMs = 30000): UseNetworkStatusResult {
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isServiceReachable, setIsServiceReachable] = useState<boolean>(true);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [isSimulatedOffline, setIsSimulatedOffline] = useState<boolean>(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);
  const [recoveredNotice, setRecoveredNotice] = useState<boolean>(false);

  const wasOfflineRef = useRef<boolean>(false);

  const checkConnection = useCallback(async () => {
    if (isSimulatedOffline) {
      setIsServiceReachable(false);
      setLastCheckedAt(new Date());
      wasOfflineRef.current = true;
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsBrowserOnline(false);
      setIsServiceReachable(false);
      setLastCheckedAt(new Date());
      wasOfflineRef.current = true;
      return;
    }

    setIsChecking(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4000);

    try {
      const response = await fetch(`${window.location.origin}/`, {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });

      const ok = response.status < 500;
      setIsBrowserOnline(true);
      setIsServiceReachable(ok);
      setLastCheckedAt(new Date());

      if (ok && wasOfflineRef.current) {
        setRecoveredNotice(true);
        wasOfflineRef.current = false;
      } else if (!ok) {
        wasOfflineRef.current = true;
      }
    } catch {
      setIsServiceReachable(false);
      setLastCheckedAt(new Date());
      wasOfflineRef.current = true;
    } finally {
      window.clearTimeout(timeoutId);
      setIsChecking(false);
    }
  }, [isSimulatedOffline]);

  useEffect(() => {
    const handleOnline = () => {
      setIsBrowserOnline(true);
      void checkConnection();
    };

    const handleOffline = () => {
      setIsBrowserOnline(false);
      setIsServiceReachable(false);
      setLastCheckedAt(new Date());
      setRecoveredNotice(false);
      wasOfflineRef.current = true;
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    void checkConnection();
    const interval = window.setInterval(() => {
      void checkConnection();
    }, pollIntervalMs);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(interval);
    };
  }, [checkConnection, pollIntervalMs]);

  const toggleSimulatedOffline = useCallback(() => {
    setIsSimulatedOffline((prev) => {
      const next = !prev;
      if (next) {
        wasOfflineRef.current = true;
        setRecoveredNotice(false);
        setIsServiceReachable(false);
        setLastCheckedAt(new Date());
      } else {
        // Trigger recovery check right after leaving simulation
        window.setTimeout(() => {
          void checkConnection();
        }, 0);
      }
      return next;
    });
  }, [checkConnection]);

  const dismissRecoveredNotice = useCallback(() => {
    setRecoveredNotice(false);
  }, []);

  const isOnline =
    !isSimulatedOffline && isBrowserOnline && isServiceReachable;

  const state: ConnectionState = isChecking
    ? 'checking'
    : isOnline
    ? 'online'
    : 'offline';

  return {
    state,
    isOnline,
    isBrowserOnline,
    isSimulatedOffline,
    lastCheckedAt,
    recoveredNotice,
    dismissRecoveredNotice,
    checkConnection,
    toggleSimulatedOffline,
  };
}
