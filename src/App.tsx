/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect } from 'react';
import { CaptureScreen } from './components/CaptureScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NavShell } from './components/NavShell';
import { StorybookBackdrop } from './components/StorybookBackdrop';
import { ToastBanner } from './components/ToastBanner';
import { LogProvider, useLog } from './context/LogContext';

// Heavy views load on demand so the first paint stays small.
const QuestMapScreen = lazy(() =>
  import('./components/QuestMapScreen').then((m) => ({ default: m.QuestMapScreen })),
);
const PassportScreen = lazy(() =>
  import('./components/PassportScreen').then((m) => ({ default: m.PassportScreen })),
);
const SignInScreen = lazy(() =>
  import('./components/SignInScreen').then((m) => ({ default: m.SignInScreen })),
);
const SplashScreen = lazy(() =>
  import('./components/SplashScreen').then((m) => ({ default: m.SplashScreen })),
);
const FamilyCircleScreen = lazy(() =>
  import('./components/FamilyCircleScreen').then((m) => ({ default: m.FamilyCircleScreen })),
);

function ScreenFallback() {
  return (
    <div className="min-h-[60dvh] flex items-center justify-center font-friendly text-sm text-meadow-green/80">
      Opening your book…
    </div>
  );
}

function LogRouter() {
  const { screen, theme } = useLog();

  // Warm the Passport chunk after the first paint so opening it never flashes blank.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void import('./components/PassportScreen');
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  if (screen === 'passport') {
    return (
      <div key={screen} className="animate-route-enter print:overflow-visible">
        <Suspense fallback={<ScreenFallback />}>
          <PassportScreen />
        </Suspense>
      </div>
    );
  }

  const page = (() => {
    if (screen === 'splash') {
      return (
        <Suspense fallback={<ScreenFallback />}>
          <SplashScreen />
        </Suspense>
      );
    }
    if (screen === 'profile') {
      return (
        <Suspense fallback={<ScreenFallback />}>
          <SignInScreen />
        </Suspense>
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
          return (
            <Suspense fallback={<ScreenFallback />}>
              <QuestMapScreen />
            </Suspense>
          );
      }
    })();

    return <NavShell>{content}</NavShell>;
  })();

  return (
    <div className="relative min-h-[100svh] overflow-x-hidden print:overflow-visible">
      <StorybookBackdrop screen={screen} theme={theme} />
      <div key={screen} className="relative z-20 min-h-0 animate-route-enter print:overflow-visible">
        {page}
      </div>
    </div>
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
