/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CaptureScreen } from './components/CaptureScreen';
import { NavShell } from './components/NavShell';
import { PassportScreen } from './components/PassportScreen';
import { QuestMapScreen } from './components/QuestMapScreen';
import { SignInScreen } from './components/SignInScreen';
import { SplashScreen } from './components/SplashScreen';
import { StorybookBackdrop } from './components/StorybookBackdrop';
import { ToastBanner } from './components/ToastBanner';
import { LogProvider, useLog } from './context/LogContext';

function LogRouter() {
  const { screen, theme } = useLog();

  if (screen === 'passport') return <PassportScreen />;

  const page = (() => {
    if (screen === 'splash') return <SplashScreen />;
    if (screen === 'profile') return <SignInScreen />;

    const content = (() => {
      switch (screen) {
        case 'capture':
          return <CaptureScreen />;
        case 'quests':
        default:
          return <QuestMapScreen />;
      }
    })();

    return <NavShell>{content}</NavShell>;
  })();

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden">
      <StorybookBackdrop screen={screen} theme={theme} />
      <div key={screen} className="relative z-10 min-h-[100dvh] animate-route-enter">
        {page}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <LogProvider>
      <LogRouter />
      <ToastBanner />
    </LogProvider>
  );
}
