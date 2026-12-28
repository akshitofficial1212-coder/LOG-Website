import React, { useEffect } from 'react';
import { useLog } from '../context/LogContext';
import { LogWordmark } from './LogWordmark';
import { APP_IMAGES } from '../lib/images';
import { getInitialScreenAfterSplash, hasOnboardingDetails } from '../lib/guardrails';
import { loadLastScreen } from '../lib/storage';

import type { AppScreen } from '../types/log';

const MIN_SPLASH_MS = 450;

const TARGET_LOADERS: Partial<Record<AppScreen, () => Promise<unknown>>> = {
  quests: () => import('./QuestMapScreen'),
  family: () => import('./FamilyCircleScreen'),
  passport: () => import('./PassportScreen'),
};

export const SplashScreen: React.FC = () => {
  const { profile, setScreen, theme, markIstGreetingSeen, onboardingPreview } = useLog();
  const nextScreen: AppScreen = onboardingPreview
    ? 'profile'
    : getInitialScreenAfterSplash(
        profile.hasCompletedProfileSetup,
        profile.consentAt,
        loadLastScreen(),
        hasOnboardingDetails(profile),
      );

  useEffect(() => {
    let cancelled = false;
    let minTimer: number | undefined;
    const minDelay = new Promise<void>((resolve) => {
      minTimer = window.setTimeout(resolve, MIN_SPLASH_MS);
    });
    const loadTarget = TARGET_LOADERS[nextScreen]?.().catch(() => undefined) ?? Promise.resolve();

    void Promise.all([loadTarget, minDelay]).then(() => {
      if (cancelled) return;
      markIstGreetingSeen();
      setScreen(nextScreen);
    });

    return () => {
      cancelled = true;
      if (minTimer !== undefined) window.clearTimeout(minTimer);
    };
  }, [markIstGreetingSeen, nextScreen, setScreen]);

  const isDark = theme === 'dark' || theme === 'starry';
  const progressBarClass = 'h-full w-full origin-left rounded-full bg-meadow-green loading-bar';

  return (
    <div className="relative min-h-[100svh] w-full text-ink-black overflow-hidden">
      {/* Mobile: Full-bleed waving-fox cottage illustration with unboxed sky branding & bottom progress */}
      <div className="md:hidden relative min-h-[100svh] flex flex-col justify-between overflow-hidden px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        {/* Subtle full-screen portrait splash artwork layered over the animated sky */}
        <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <img
            src={APP_IMAGES.loadingSplashFox.src}
            width={APP_IMAGES.loadingSplashFox.width}
            height={APP_IMAGES.loadingSplashFox.height}
            alt=""
            decoding="async"
            fetchPriority="high"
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
          <LogWordmark className="h-14 sm:h-16 w-auto" />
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

        {/* Bottom meadow loading progress */}
        <footer className="relative z-10 flex flex-col items-center gap-3 pb-2">
          <div
            className="w-full max-w-xs surface-baked border border-outline-variant rounded-full p-1 shadow-md"
            role="progressbar"
            aria-label="Loading LOG"
          >
            <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
              <div className={progressBarClass} />
            </div>
          </div>
        </footer>
      </div>

      {/* Tablet, Laptop & Desktop: Balanced 2-column atmospheric storybook arrival */}
      <div className="hidden md:grid md:grid-cols-2 min-h-[100svh] w-full max-w-6xl mx-auto items-center gap-6 lg:gap-10 px-6 lg:px-10">
        <div className="flex flex-col items-center justify-center text-center">
          <div className="max-w-md w-full rounded-[32px] surface-baked border border-outline-variant/80 px-8 lg:px-10 py-10 lg:py-11 shadow-xl flex flex-col items-center gap-6">
            <div className="flex flex-col items-center gap-2">
              <h1 className="leading-none">
                <LogWordmark className="h-16 xl:h-20 w-auto" />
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
                <div className={progressBarClass} />
              </div>
            </div>
          </div>
        </div>

        <div className="relative h-[78svh] lg:h-[86svh] max-h-[760px] overflow-hidden flex items-center justify-center">
          <div className="relative h-full w-full max-w-md lg:max-w-lg rounded-[36px] overflow-hidden shadow-2xl border-4 border-cream-card/90 bg-sun-gold-light/60">
            <img
              src={APP_IMAGES.loadingSplashFox.src}
              width={APP_IMAGES.loadingSplashFox.width}
              height={APP_IMAGES.loadingSplashFox.height}
              alt="LOG storybook cottage illustration"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover object-bottom select-none pointer-events-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
