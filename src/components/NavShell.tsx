import React, { useEffect } from 'react';
import { BookOpen, Compass, UserRound, Users } from 'lucide-react';
import { useLog } from '../context/LogContext';
import { LogWordmark } from './LogWordmark';
import type { AppScreen } from '../types/log';

interface NavItem {
  id: AppScreen;
  label: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'quests', label: 'Quest Map', icon: Compass },
  { id: 'passport', label: 'Passport', icon: BookOpen },
];

export const NavShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { screen, setScreen, theme, jayaListening, triggerJayaVoice } = useLog();

  const handleJayaClick = () => {
    triggerJayaVoice();
  };

  useEffect(() => {
    const handleNavigateCapture = () => setScreen('capture');
    window.addEventListener('log-navigate-capture', handleNavigateCapture);
    return () => window.removeEventListener('log-navigate-capture', handleNavigateCapture);
  }, [setScreen]);

  const topBarTone =
    theme === 'starry'
      ? 'bg-[linear-gradient(180deg,rgba(24,20,66,0.88)_0%,rgba(30,27,75,0.68)_72%,rgba(30,27,75,0.22)_100%)] border-[#FDE68A]/22 shadow-[0_6px_18px_rgba(12,10,36,0.32)]'
      : theme === 'dark'
        ? 'bg-[linear-gradient(180deg,rgba(20,18,28,0.88)_0%,rgba(24,22,34,0.68)_72%,rgba(24,22,34,0.22)_100%)] border-white/12 shadow-[0_6px_18px_rgba(0,0,0,0.28)]'
        : screen === 'capture'
          ? 'bg-[linear-gradient(90deg,rgba(164,146,124,0.74)_0%,rgba(214,196,162,0.76)_55%,rgba(247,228,182,0.82)_100%)] border-[#8F7655]/35 shadow-[0_6px_18px_rgba(74,56,36,0.14)]'
          : screen === 'passport'
            ? 'bg-[linear-gradient(90deg,rgba(190,231,236,0.84)_0%,rgba(214,241,243,0.8)_60%,rgba(250,236,184,0.82)_100%)] border-[#78B5BC]/38 shadow-[0_6px_18px_rgba(40,104,116,0.12)]'
            : 'bg-[linear-gradient(180deg,rgba(247,236,204,0.88)_0%,rgba(245,232,194,0.7)_72%,rgba(245,232,194,0.26)_100%)] border-[#C9B37D]/40 shadow-[0_6px_18px_rgba(120,96,42,0.12)]';

  const bottomBarTone =
    theme === 'starry'
      ? 'bg-[linear-gradient(180deg,rgba(30,27,75,0.78)_0%,rgba(18,16,52,0.94)_100%)] border-[#FDE68A]/24 shadow-[0_-10px_28px_rgba(10,8,32,0.45)] md:shadow-[0_14px_34px_rgba(10,8,32,0.52)]'
      : theme === 'dark'
        ? 'bg-[linear-gradient(180deg,rgba(28,30,38,0.8)_0%,rgba(17,18,24,0.94)_100%)] border-white/14 shadow-[0_-10px_28px_rgba(0,0,0,0.42)] md:shadow-[0_14px_34px_rgba(0,0,0,0.5)]'
        : screen === 'passport'
          ? 'bg-[linear-gradient(180deg,rgba(114,158,92,0.76)_0%,rgba(62,102,68,0.91)_100%)] border-[#345C3B]/45 shadow-[0_-10px_28px_rgba(26,52,30,0.22)] md:shadow-[0_14px_32px_rgba(26,52,30,0.3)]'
          : 'bg-[linear-gradient(180deg,rgba(138,162,78,0.74)_0%,rgba(92,126,56,0.9)_100%)] border-[#486B2F]/45 shadow-[0_-10px_28px_rgba(38,58,24,0.22)] md:shadow-[0_14px_32px_rgba(38,58,24,0.3)]';

  const getTabActiveClass = () =>
    theme === 'starry'
      ? 'bg-[#FDE68A]/20 text-[#FDE68A] ring-1 ring-[#FDE68A]/45'
      : theme === 'dark'
        ? 'bg-[#6EE7B7]/16 text-[#A7F3D0] ring-1 ring-[#6EE7B7]/35'
        : screen === 'passport'
          ? 'bg-[#FBF3DA]/94 text-[#1D5434] shadow-xs'
          : 'bg-[#FAF1D4]/94 text-[#23471E] shadow-xs';

  const getTabInactiveClass = () =>
    theme === 'starry'
      ? 'text-[#E2E8F0]/82 hover:text-[#FFFDF8]'
      : theme === 'dark'
        ? 'text-[#D6D3CB]/82 hover:text-[#FFFDF8]'
        : 'text-[#FAF6E6]/92 hover:text-[#FFFDF8] drop-shadow-[0_1px_1px_rgba(24,38,16,0.45)]';

  return (
    <div className="min-h-[100svh] flex flex-col">
      {/* Unified Top Bar (mobile catalogue propagated across tablet, laptop, and desktop) */}
      <div
        className={`sticky top-0 z-30 px-4 md:px-6 lg:px-8 pb-2.5 safe-top-bar border-b surface-frosted transition-colors duration-300 ${topBarTone}`}
      >
        <div className="max-w-6xl mx-auto w-full flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setScreen('quests')}
            className="flex items-center gap-2 cursor-pointer rounded-xl shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
            aria-label="Go to Quest Map"
          >
            <LogWordmark className="h-8 md:h-9 w-auto" />
          </button>

          <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
            <button
              type="button"
              data-tour="family-pill"
              onClick={() => setScreen('family')}
              aria-current={screen === 'family' ? 'page' : undefined}
              aria-label="Family circle"
              className={`min-h-[44px] px-3 md:px-4 rounded-full inline-flex items-center gap-1.5 font-friendly text-xs md:text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
                screen === 'family'
                  ? theme === 'starry'
                    ? 'bg-[#FDE68A]/20 text-[#FDE68A] neu-tint-raised'
                    : theme === 'dark'
                      ? 'bg-[#6EE7B7]/16 text-[#A7F3D0] neu-tint-raised'
                      : 'bg-meadow-light/95 text-meadow-green neu-tint-raised'
                  : theme === 'starry'
                    ? 'bg-white/10 hover:bg-white/18 text-[#F8FAFC] neu-tint-recessed'
                    : theme === 'dark'
                      ? 'bg-white/8 hover:bg-white/15 text-[#F5F1E8] neu-tint-recessed'
                      : 'bg-cream-card/72 hover:bg-cream-card/88 text-ink-black neu-tint-recessed'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" strokeWidth={screen === 'family' ? 2.4 : 2} />
              <span>Family</span>
            </button>

            <button
              type="button"
              onClick={() => setScreen('profile')}
              aria-label="Family profile"
              className={`min-h-[44px] px-3 md:px-4 rounded-full inline-flex items-center gap-1.5 font-friendly text-xs md:text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
                theme === 'starry'
                  ? 'bg-white/10 hover:bg-white/18 text-[#F8FAFC] neu-tint-recessed'
                  : theme === 'dark'
                    ? 'bg-white/8 hover:bg-white/15 text-[#F5F1E8] neu-tint-recessed'
                    : 'bg-cream-card/72 hover:bg-cream-card/88 text-ink-black neu-tint-recessed'
              }`}
            >
              <UserRound className="w-4 h-4 shrink-0" />
              <span>Profile</span>
            </button>
          </div>
        </div>
      </div>

      {/* Full-Width Responsive Content Stage */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-24 lg:pb-28">
        {children}
      </div>

      {/* Unified Bottom Dock: full-width on mobile, centered floating capsule on tablet, laptop, and desktop */}
      <nav
        data-tour="bottom-bar"
        aria-label="LOG navigation"
        className={`fixed bottom-0 left-0 right-0 md:bottom-4 lg:bottom-5 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[27rem] lg:w-[30rem] z-30 safe-bottom-bar surface-frosted px-3 md:px-5 grid grid-cols-[1fr_auto_1fr] items-center transition-colors duration-300 border-t md:border md:rounded-full ${bottomBarTone}`}
      >
        {NAV_ITEMS.slice(0, 1).map(({ id, label, icon: Icon }) => {
          const active = screen === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setScreen(id)}
              aria-current={active ? 'page' : undefined}
              className="w-full min-h-[48px] flex items-center justify-center transition-colors duration-150 cursor-pointer rounded-2xl md:rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-1"
            >
              <span
                className={`px-3 md:px-4 py-1.5 rounded-2xl md:rounded-full flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 ${
                  active
                    ? `${getTabActiveClass()} neu-tint-raised`
                    : `${getTabInactiveClass()} neu-tint-recessed`
                }`}
              >
                <Icon className="w-5 h-5 md:w-4 md:h-4 shrink-0" strokeWidth={active ? 2.5 : 2} />
                <span className="font-friendly text-xs md:text-sm font-semibold leading-none whitespace-nowrap">
                  {label}
                </span>
              </span>
            </button>
          );
        })}

        {/* Middle Circular Voice Action Button */}
        <div className="shrink-0 px-2 md:px-3 flex items-center justify-center">
          <button
            type="button"
            data-tour="jaya-mic"
            onClick={handleJayaClick}
            aria-label={jayaListening ? 'Finish speaking with Jaya' : 'Speak with Jaya'}
            className="group relative min-h-[48px] px-2 flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-2 transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 rounded-2xl"
          >
            <span
              className={`relative w-10 h-10 md:w-11 md:h-11 flex items-center justify-center rounded-full transition-transform duration-150 ${
                jayaListening ? 'scale-105' : 'group-hover:scale-105'
              }`}
            >
              {jayaListening && (
                <span className="voice-wave-wrap absolute inset-0 pointer-events-none" aria-hidden="true">
                  <span className="voice-wave-bleed" />
                  <span className="voice-wave-crest" />
                </span>
              )}
              <span
                className={`relative z-[2] w-full h-full rounded-full overflow-hidden bg-white block transition-shadow duration-200 ${
                  jayaListening ? 'shadow-[0_0_14px_rgba(255,255,255,0.65)]' : 'neu-orb-ring'
                }`}
              >
                <img
                  src="/assets/icons/voice-nav.webp"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover scale-[1.86] pointer-events-none select-none"
                />
              </span>
            </span>
            <span
              className={`font-friendly text-[11px] md:text-sm font-bold leading-none whitespace-nowrap ${
                theme === 'starry'
                  ? 'text-[#FEF3C7]'
                  : theme === 'dark'
                    ? 'text-[#F5F1E8]'
                    : 'text-[#FAF6E6] drop-shadow-[0_1px_1px_rgba(24,38,16,0.5)]'
              }`}
            >
              {jayaListening ? 'Listening' : 'Jaya'}
            </span>
          </button>
        </div>

        <div className="flex items-center justify-end min-w-0">
          {NAV_ITEMS.slice(1).map(({ id, label, icon: Icon }) => {
            const active = screen === id;
            return (
              <button
                key={id}
                type="button"
                data-tour={id === 'passport' ? 'passport-tab' : undefined}
                onClick={() => setScreen(id)}
                aria-current={active ? 'page' : undefined}
                className="flex-1 min-w-0 min-h-[48px] flex items-center justify-center transition-colors duration-150 cursor-pointer rounded-2xl md:rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-1"
              >
                <span
                  className={`px-2.5 sm:px-3 md:px-4 py-1.5 rounded-2xl md:rounded-full flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 ${
                    active
                      ? `${getTabActiveClass()} neu-tint-raised`
                      : `${getTabInactiveClass()} neu-tint-recessed`
                  }`}
                >
                  <Icon className="w-5 h-5 md:w-4 md:h-4 shrink-0" strokeWidth={active ? 2.5 : 2} />
                  <span className="font-friendly text-xs md:text-sm font-semibold leading-none whitespace-nowrap">
                    {label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
