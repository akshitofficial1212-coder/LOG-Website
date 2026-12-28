/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect } from 'react';
import { CaptureScreen } from './components/CaptureScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NavShell } from './components/NavShell';
import { SplashScreen } from './components/SplashScreen';
import { StorybookBackdrop } from './components/StorybookBackdrop';
import { ToastBanner } from './components/ToastBanner';
import { LogProvider, useLog } from './context/LogContext';
import { useLiteMode } from './hooks/useLiteMode';
import { isMapGatedForTour } from './lib/tourSteps';
import { DemoShowcaseModal } from './components/tour/DemoShowcaseModal';
import { TourOverlay } from './components/tour/TourOverlay';

// Secondary views load on demand and prefetch on idle right after first paint.
const QuestMapScreen = lazy(() =>
  import('./components/QuestMapScreen').then((m) => ({ default: m.QuestMapScreen })),
);
const PassportScreen = lazy(() =>
  import('./components/PassportScreen').then((m) => ({ default: m.PassportScreen })),
);
const SignInScreen = lazy(() =>
  import('./components/SignInScreen').then((m) => ({ default: m.SignInScreen })),
);
const FamilyCircleScreen = lazy(() =>
  import('./components/FamilyCircleScreen').then((m) => ({ default: m.FamilyCircleScreen })),
);

function ScreenFallback() {
  return (
    <div
      className="min-h-[60dvh] w-full max-w-2xl mx-auto px-4 sm:px-8 pt-6 flex flex-col gap-4"
      role="status"
      aria-live="polite"
      aria-label="Opening your book"
    >
      <div className="h-24 rounded-3xl bg-cream-card/70 border border-outline-variant/60 animate-pulse" />
      <div className="h-12 rounded-2xl bg-cream-card/60 border border-outline-variant/50 animate-pulse" />
      <div className="h-44 rounded-3xl bg-cream-card/65 border border-outline-variant/50 animate-pulse" />
    </div>
  );
}

function LogRouter() {
  const { screen, setScreen, theme, tour } = useLog();
  useLiteMode();

  // Warm every lazy screen chunk on idle after first paint so navigation opens immediately.
  useEffect(() => {
    const warm = () => {
      void import('./components/QuestMapScreen');
      void import('./components/PassportScreen');
      void import('./components/FamilyCircleScreen');
      void import('./components/SignInScreen');
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const idleId = w.requestIdleCallback(warm, { timeout: 2000 });
      return () => w.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(warm, 600);
    return () => window.clearTimeout(timer);
  }, []);

  const body = (() => {
    if (screen === 'passport') {
      return (
        <div key={screen} className="animate-route-enter print:overflow-visible">
          <ErrorBoundary variant="screen" resetKey={screen} onNavigateHome={() => setScreen('quests')}>
            <Suspense fallback={<ScreenFallback />}>
              <PassportScreen />
            </Suspense>
          </ErrorBoundary>
        </div>
      );
    }

    const page = (() => {
      if (screen === 'splash') {
        return <SplashScreen />;
      }
      if (screen === 'profile') {
        return (
          <ErrorBoundary variant="screen" resetKey={screen} onNavigateHome={() => setScreen('quests')}>
            <Suspense fallback={<ScreenFallback />}>
              <SignInScreen />
            </Suspense>
          </ErrorBoundary>
        );
      }

      const content = (() => {
        switch (screen) {
          case 'capture':
            return <CaptureScreen />;
          case 'family':
            return (
              <Suspense fallback={<ScreenFallback />}>
                <FamilyCircleScreen />
              </Suspense>
            );
          case 'quests':
          default:
            if (isMapGatedForTour(tour)) {
              return <div className="flex-1 min-h-[60dvh]" aria-hidden="true" />;
            }
            return (
              <Suspense fallback={<ScreenFallback />}>
                <QuestMapScreen />
              </Suspense>
            );
        }
      })();

      return (
        <NavShell>
          <ErrorBoundary variant="screen" resetKey={screen} onNavigateHome={() => setScreen('quests')}>
            {content}
          </ErrorBoundary>
        </NavShell>
      );
    })();

    return (
      <div className="relative min-h-[100svh] overflow-x-hidden print:overflow-visible">
        <StorybookBackdrop screen={screen} theme={theme} />
        <div key={screen} className="relative z-20 min-h-0 animate-route-enter print:overflow-visible">
          {page}
        </div>
      </div>
    );
  })();

  return (
    <>
      <div id="app-root">{body}</div>
      {tour.active && <TourOverlay />}
      <DemoShowcaseModal />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LogProvider>
        <LogRouter />
        <ToastBanner />
      </LogProvider>
    </ErrorBoundary>
  );
}
