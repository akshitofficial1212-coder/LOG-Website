import { lazy, type ComponentType } from 'react';

const RETRY_DELAYS_MS = [250, 750] as const;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function isModuleFetchError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /dynamically imported module|Loading chunk|Importing a module script failed|error loading dynamically imported module|Failed to fetch/i.test(
    msg,
  );
}

/**
 * Retries a transient dynamic import failure before bubbling up to ErrorBoundary,
 * avoiding sticky broken lazy routes after a dev-server restart or brief network blip.
 */
export async function importWithRetry<T>(loader: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await loader();
    } catch (err) {
      lastError = err;
      if (!isModuleFetchError(err) || attempt >= RETRY_DELAYS_MS.length) {
        throw err;
      }
      await delay(RETRY_DELAYS_MS[attempt]);
    }
  }
  throw lastError;
}

export function lazyWithRetry<T extends ComponentType<Record<string, never>>>(
  loader: () => Promise<{ default: T }>,
) {
  return lazy(() => importWithRetry(loader));
}
