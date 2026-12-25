import React, { useEffect } from 'react';
import { useLog } from '../context/LogContext';

const SPLASH_DURATION_MS = 2400;

export const SplashScreen: React.FC = () => {
  const { setScreen, profile, theme, markIstGreetingSeen, loadSampleBook } = useLog();

  const handleEnterApp = () => {
    markIstGreetingSeen();
    setScreen(profile.hasCompletedProfileSetup ? 'quests' : 'profile');
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      markIstGreetingSeen();
      setScreen(profile.hasCompletedProfileSetup ? 'quests' : 'profile');
    }, SPLASH_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [markIstGreetingSeen, profile.hasCompletedProfileSetup, setScreen]);

  const isDark = theme === 'dark' || theme === 'starry';

  return (
    <div className="min-h-[100svh] w-full text-ink-black overflow-hidden">
      {/* Mobile: Full-bleed waving-fox cottage illustration with unboxed sky branding & bottom progress */}
      <div className="lg:hidden relative min-h-[100svh] flex flex-col justify-between overflow-hidden px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        {/* Subtle full-screen portrait splash artwork layered over the animated sky */}
        <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <img
            src="/src/assets/images/loading_splash_fox.png"
            alt=""
            className="w-full h-full object-cover object-bottom storybook-kenburns"
          />
          <div
            className={
              theme === 'starry'
                ? 'absolute inset-0 bg-[linear-gradient(180deg,rgba(24,20,66,0.58)_0%,rgba(30,27,75,0.34)_52%,rgba(20,17,58,0.68)_100%)]'
                : theme === 'dark'
                  ? 'absolute inset-0 bg-[linear-gradient(180deg,rgba(18,17,26,0.62)_0%,rgba(22,21,30,0.38)_52%,rgba(16,15,24,0.72)_100%)]'
                  : 'absolute inset-0 bg-[linear-gradient(180deg,rgba(255,250,234,0.22)_0%,transparent_46%,rgba(28,27,25,0.22)_100%)]'
            }
          />
        </div>

        {/* Open sky brand lockup (no heavy frosted box) */}
        <header className="relative z-10 pt-3 flex flex-col items-center text-center gap-1.5">
          <img
            src="/src/assets/images/log_logo.png"
            alt="LOG"
            className="h-16 sm:h-20 w-auto select-none pointer-events-none log-logo-mark"
          />
          <p
            className={`font-storybook text-xl font-bold tracking-tight mt-0.5 ${
              isDark
                ? 'text-[#FEF3C7] drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]'
                : 'text-[#1B6B42] drop-shadow-[0_1px_0_rgba(255,253,248,0.9)]'
            }`}
          >
            Your Child’s Book
          </p>
        </header>

        {/* Bottom meadow loading progress & immediate skip action */}
        <footer className="relative z-10 flex flex-col items-center gap-3 pb-2">
          <div
            className="w-full max-w-xs bg-cream-card/90 backdrop-blur-md border border-outline-variant rounded-full p-1 shadow-md"
            role="progressbar"
            aria-label="Loading LOG"
          >
            <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
              <div className="h-full w-0 rounded-full bg-meadow-green loading-bar" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadSampleBook()}
            className="min-h-[44px] px-5 rounded-xl bg-cream-card/92 border border-outline-variant font-friendly text-xs font-bold text-ink-black shadow-sm cursor-pointer whitespace-nowrap"
          >
            Try Sample Book (Raju, 10m)
          </button>
        </footer>
      </div>

      {/* Desktop: Balanced 2-column atmospheric storybook arrival */}
      <div className="hidden lg:grid lg:grid-cols-2 min-h-[100dvh] w-full items-stretch">
        <div className="flex flex-col items-center justify-center px-12 xl:px-20 text-center">
          <div className="max-w-md w-full rounded-[32px] bg-cream-card/84 backdrop-blur-md border border-outline-variant/80 px-10 py-11 shadow-xl flex flex-col items-center gap-6">
            <div className="flex flex-col items-center gap-2">
              <h1 className="leading-none">
                <img
                  src="/src/assets/images/log_logo.png"
                  alt="LOG"
                  className="h-24 xl:h-28 w-auto select-none pointer-events-none log-logo-mark"
                />
              </h1>
              <p className="font-storybook text-2xl font-bold tracking-tight text-meadow-green mt-1">
                Your Child’s Book
              </p>
              <p className="font-friendly text-base font-bold text-on-surface-variant">
                Little stories, guided by Jaya
              </p>
            </div>

            <div
              className="w-full max-w-xs bg-surface-lowest border border-outline-variant rounded-full p-1.5 shadow-xs"
              role="progressbar"
              aria-label="Loading LOG"
            >
              <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
                <div className="h-full w-0 rounded-full bg-meadow-green loading-bar" />
              </div>
            </div>

            <div className="flex flex-col items-center gap-2.5 w-full">
              <button
                type="button"
                onClick={handleEnterApp}
                className="min-h-[44px] w-full max-w-xs px-6 py-2 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-base font-bold inline-flex items-center justify-center gap-2 shadow-sm hover-lift hover:opacity-95 transition-opacity duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>Open Quest Map</span>
              </button>
              <button
                type="button"
                onClick={() => void loadSampleBook()}
                className="min-h-[44px] w-full max-w-xs px-5 py-2 rounded-xl bg-surface-lowest border border-outline-variant font-friendly text-sm font-bold text-ink-black hover:bg-surface-low transition-colors duration-150 cursor-pointer whitespace-nowrap"
              >
                Try Sample Book (Raju, 10m)
              </button>
            </div>
          </div>
        </div>

        <div className="relative h-[100dvh] overflow-hidden flex items-center justify-center p-8 xl:p-12">
          <div className="relative h-full w-full max-w-lg rounded-[36px] overflow-hidden shadow-2xl border-4 border-cream-card/90 bg-sun-gold-light/60">
            <img
              src="/src/assets/images/loading_splash_fox.png"
              alt="LOG storybook cottage illustration"
              className="w-full h-full object-cover object-bottom select-none pointer-events-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
