import { useEffect } from 'react';

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    addEventListener?: (type: string, listener: () => void) => void;
    removeEventListener?: (type: string, listener: () => void) => void;
  };
}

export function shouldUseLiteMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as NavigatorWithHints;
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const lowMemory = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4;
  const saveData = nav.connection?.saveData === true;
  return prefersReduced || lowMemory || saveData;
}

/**
 * Toggles `.lite` on <html> for reduced-motion, low-memory, or data-saver devices
 * and `.tab-hidden` whenever the page is not visible so background animations pause.
 */
export function useLiteMode(): void {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const root = document.documentElement;
    const nav = navigator as NavigatorWithHints;
    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');

    const syncLite = () => {
      root.classList.toggle('lite', shouldUseLiteMode());
    };

    const syncVisibility = () => {
      root.classList.toggle('tab-hidden', document.visibilityState !== 'visible');
    };

    syncLite();
    syncVisibility();

    motionQuery?.addEventListener?.('change', syncLite);
    nav.connection?.addEventListener?.('change', syncLite);
    document.addEventListener('visibilitychange', syncVisibility);

    return () => {
      motionQuery?.removeEventListener?.('change', syncLite);
      nav.connection?.removeEventListener?.('change', syncLite);
      document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, []);
}
