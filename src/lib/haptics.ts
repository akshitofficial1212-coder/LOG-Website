export type HapticKind = 'tap' | 'commit' | 'success' | 'warning';

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 8,
  commit: 14,
  success: [12, 42, 18],
  warning: [18, 50, 12],
};

/**
 * Lightweight Web Vibration feedback reserved for meaningful physical commits
 * (milestone unlock, entry save, tooth log, sheet snap). No-op on unsupported browsers.
 */
export function triggerHaptic(kind: HapticKind): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // Ignore browser blocks before gesture
  }
}
