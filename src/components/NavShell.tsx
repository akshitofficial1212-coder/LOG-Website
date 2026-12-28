import React, { useEffect } from 'react';
import { BookOpen, Compass, Play, UserRound, Users } from 'lucide-react';
import { useLog } from '../context/LogContext';
import { MILESTONE_CATALOG } from '../data/milestones';
import { formatChildAge } from '../lib/guardrails';
import { isMicGatedForTour } from '../lib/tourSteps';
import { LogWordmark } from './LogWordmark';
import { APP_IMAGES } from '../lib/images';
import { isMilestoneCompleted, type AppScreen } from '../types/log';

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
  const { screen, setScreen, profile, entries, progressMap, theme, jayaListening, triggerJayaVoice, tour, pushToast, setDemoOpen } = useLog();
  const ageLabel = formatChildAge(profile.dob);
  const unlockedCount = Object.values(progressMap).filter(isMilestoneCompleted).length;
  const micGated = isMicGatedForTour(tour);

  const handleJayaClick = () => {
    if (micGated) {
      pushToast({ title: 'Say Hey Jaya first', tone: 'gold' });
      return;
    }
    triggerJayaVoice();
  };

  useEffect(() => {
    const handleNavigateCapture = () => setScreen('capture');
    window.addEventListener('log-navigate-capture', handleNavigateCapture);
    return () => window.removeEventListener('log-navigate-capture', handleNavigateCapture);
  }, [setScreen]);

  return (
    <div className="min-h-[100svh] flex flex-col lg:flex-row">
      {/* Desktop Left Rail */}
      <aside
        aria-label="Primary LOG navigation"
        className={`hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-[100svh] overflow-y-auto overscroll-contain border-r surface-frosted text-ink-black ${
          theme === 'starry'
            ? 'bg-night-indigo/72 border-white/12'
            : theme === 'dark'
              ? 'bg-cream-card/76 border-outline-variant/60'
              : 'bg-cream-card/74 border-outline-variant/70'
        }`}
      >
        <div className="px-5 pt-6 pb-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setScreen('quests')}
            aria-label="Go to Quest Map"
            className="flex items-center gap-2 text-left hover:opacity-90 transition-opacity cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
          >
            <LogWordmark className="h-9 w-auto" />
          </button>
        </div>

        <nav data-tour="bottom-bar" className="flex-1 px-3 py-2 flex flex-col gap-1.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = screen === id;
            return (
              <button
                key={id}
                type="button"
                data-tour={id === 'passport' ? 'passport-tab' : undefined}
                onClick={() => setScreen(id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[48px] px-4 py-3 rounded-2xl flex items-center gap-3.5 font-friendly text-base font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
                  active
                    ? 'bg-meadow-light/95 text-meadow-green shadow-xs'
                    : 'text-ink-black/80 hover:bg-cream-card/60 hover:text-ink-black'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.4 : 2} />
                <span>{label}</span>
              </button>
            );
          })}

          <div className="pt-3 flex flex-col items-center gap-1.5">
            <button
              type="button"
              data-tour="jaya-mic"
              aria-disabled={micGated || undefined}
              onClick={handleJayaClick}
              aria-label={jayaListening ? 'Finish speaking with Jaya' : 'Speak with Jaya'}
              className={`relative w-14 h-14 rounded-full flex items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
                micGated ? 'opacity-50 cursor-not-allowed' : jayaListening ? 'scale-105 cursor-pointer' : 'hover:scale-105 cursor-pointer'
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
                  jayaListening
                    ? 'shadow-[0_0_14px_rgba(255,255,255,0.65)]'
                    : 'shadow-md ring-1 ring-outline-variant/75'
                }`}
              >
                <img
                  src="/assets/icons/voice-nav.webp"
                  alt="Speak with Jaya"
                  className="w-full h-full object-cover scale-[1.86] pointer-events-none select-none"
                />
              </span>
            </button>
            <span className="font-friendly text-xs font-semibold text-on-surface-variant">
              {jayaListening ? 'Listening…' : 'Hey Jaya'}
            </span>
          </div>
        </nav>

        {/* Bottom Cozy Cottage Family Summary */}
        <div className="p-4 flex flex-col gap-2">
          <div className="rounded-2xl overflow-hidden bg-surface-lowest md:bg-surface-lowest/85 md:backdrop-blur-sm border border-outline-variant/80 flex flex-col shadow-xs">
            <div className="h-20 w-full overflow-hidden relative">
              <img
                src={APP_IMAGES.cottageFoxRoom.src}
                width={APP_IMAGES.cottageFoxRoom.width}
                height={APP_IMAGES.cottageFoxRoom.height}
                alt="Cozy LOG fox cottage"
                loading="lazy"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface-lowest via-transparent to-transparent" />
            </div>
            <div className="px-4 pb-3.5 pt-1 flex flex-col gap-1">
              <p className="font-friendly text-sm font-bold text-ink-black truncate">
                {profile.childName || 'Little One'}
              </p>
              {ageLabel && (
                <p className="font-friendly text-xs font-semibold text-meadow-green">{ageLabel}</p>
              )}
              <p className="font-friendly text-xs text-on-surface-variant tabular-nums pt-1 border-t border-outline-variant/70">
                {unlockedCount}/{MILESTONE_CATALOG.length} quests, {entries.length} entries
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-tour="family-pill"
              onClick={() => setScreen('family')}
              aria-current={screen === 'family' ? 'page' : undefined}
              className={`min-h-[44px] px-2.5 py-2 rounded-xl flex items-center justify-center gap-1.5 font-friendly text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
                screen === 'family'
                  ? 'bg-meadow-light/95 text-meadow-green shadow-xs'
                  : 'text-ink-black/80 hover:bg-cream-card/60 hover:text-ink-black'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" strokeWidth={screen === 'family' ? 2.4 : 2} />
              <span>Family</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen('profile')}
              aria-label="Family profile"
              className="min-h-[44px] px-2.5 py-2 rounded-xl flex items-center justify-center gap-1.5 font-friendly text-xs font-semibold text-ink-black/80 hover:bg-cream-card/60 hover:text-ink-black transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
            >
              <UserRound className="w-3.5 h-3.5 shrink-0" />
              <span>Profile</span>
            </button>
          </div>
          <button
            type="button"
            data-tour-hide
            onClick={() => setDemoOpen(true)}
            className="min-h-[44px] w-full px-3 py-2 rounded-xl border border-outline-variant/80 bg-surface-lowest hover:bg-meadow-light/55 flex items-center justify-center gap-1.5 font-friendly text-xs font-bold text-meadow-green transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
          >
            <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
            <span>Demo changes</span>
          </button>
        </div>
      </aside>

      {/* Main Content Stage */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
        {/* Compact Mobile Top Bar blended with local sky / upper wall colors */}
        <div
          className={`lg:hidden sticky top-0 z-20 px-4 pb-2.5 safe-top-bar border-b surface-frosted flex items-center justify-between gap-3 transition-colors duration-300 ${
            theme === 'starry'
              ? 'bg-[linear-gradient(180deg,rgba(24,20,66,0.88)_0%,rgba(30,27,75,0.68)_72%,rgba(30,27,75,0.22)_100%)] border-[#FDE68A]/22 shadow-[0_6px_18px_rgba(12,10,36,0.32)]'
              : theme === 'dark'
                ? 'bg-[linear-gradient(180deg,rgba(20,18,28,0.88)_0%,rgba(24,22,34,0.68)_72%,rgba(24,22,34,0.22)_100%)] border-white/12 shadow-[0_6px_18px_rgba(0,0,0,0.28)]'
                : screen === 'capture'
                  ? 'bg-[linear-gradient(90deg,rgba(164,146,124,0.74)_0%,rgba(214,196,162,0.76)_55%,rgba(247,228,182,0.82)_100%)] border-[#8F7655]/35 shadow-[0_6px_18px_rgba(74,56,36,0.14)]'
                  : screen === 'passport'
                    ? 'bg-[linear-gradient(90deg,rgba(190,231,236,0.84)_0%,rgba(214,241,243,0.8)_60%,rgba(250,236,184,0.82)_100%)] border-[#78B5BC]/38 shadow-[0_6px_18px_rgba(40,104,116,0.12)]'
                    : 'bg-[linear-gradient(180deg,rgba(247,236,204,0.88)_0%,rgba(245,232,194,0.7)_72%,rgba(245,232,194,0.26)_100%)] border-[#C9B37D]/40 shadow-[0_6px_18px_rgba(120,96,42,0.12)]'
          }`}
        >
          <button
            type="button"
            onClick={() => setScreen('quests')}
            className="flex items-center gap-2 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
            aria-label="Go to Quest Map"
          >
            <LogWordmark className="h-8 w-auto" />
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-tour="family-pill"
              onClick={() => setScreen('family')}
              aria-current={screen === 'family' ? 'page' : undefined}
              aria-label="Family circle"
              className={`min-h-[44px] px-3 rounded-full border inline-flex items-center gap-1.5 font-friendly text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
                screen === 'family'
                  ? theme === 'starry'
                    ? 'bg-[#FDE68A]/20 border-[#FDE68A]/60 text-[#FDE68A]'
                    : theme === 'dark'
                      ? 'bg-[#6EE7B7]/16 border-[#6EE7B7]/50 text-[#A7F3D0]'
                      : 'bg-meadow-light border-meadow-green/60 text-meadow-green shadow-2xs'
                  : theme === 'starry'
                    ? 'bg-white/10 hover:bg-white/18 border-[#FDE68A]/30 text-[#F8FAFC]'
                    : theme === 'dark'
                      ? 'bg-white/8 hover:bg-white/15 border-white/16 text-[#F5F1E8]'
                      : 'bg-cream-card/80 hover:bg-cream-card border-outline-variant/85 text-ink-black shadow-2xs'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" strokeWidth={screen === 'family' ? 2.4 : 2} />
              <span>Family</span>
            </button>

            <button
              type="button"
              onClick={() => setScreen('profile')}
              aria-label="Family profile"
              className={`min-h-[44px] px-3 rounded-full border inline-flex items-center gap-1.5 font-friendly text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
                theme === 'starry'
                  ? 'bg-white/10 hover:bg-white/18 border-[#FDE68A]/30 text-[#F8FAFC]'
                  : theme === 'dark'
                    ? 'bg-white/8 hover:bg-white/15 border-white/16 text-[#F5F1E8]'
                    : 'bg-cream-card/80 hover:bg-cream-card border-outline-variant/85 text-ink-black shadow-2xs'
              }`}
            >
              <UserRound className="w-4 h-4 shrink-0" />
              <span>Profile</span>
            </button>
          </div>
        </div>

        {children}
      </div>

      {/* Mobile Bottom Navigation blended with local meadow / wood / garden ground colors (and merged with Jaya voice bar) */}
      <nav
        data-tour="bottom-bar"
        aria-label="LOG mobile navigation"
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-30 safe-bottom-bar surface-frosted px-3 grid grid-cols-[1fr_auto_1fr] items-center transition-colors duration-300 ${
          screen === 'capture'
            ? theme === 'starry'
              ? 'border-t border-white/10 bg-[#262358]/92'
              : theme === 'dark'
                ? 'border-t border-white/10 bg-[#1F1E2A]/92'
                : 'border-t border-outline-variant/45 bg-cream-card/92'
            : `border-t ${
                theme === 'starry'
                  ? 'bg-[linear-gradient(180deg,rgba(30,27,75,0.78)_0%,rgba(18,16,52,0.94)_100%)] border-[#FDE68A]/24 shadow-[0_-10px_28px_rgba(10,8,32,0.45)]'
                  : theme === 'dark'
                    ? 'bg-[linear-gradient(180deg,rgba(28,30,38,0.8)_0%,rgba(17,18,24,0.94)_100%)] border-white/14 shadow-[0_-10px_28px_rgba(0,0,0,0.42)]'
                    : screen === 'passport'
                      ? 'bg-[linear-gradient(180deg,rgba(114,158,92,0.76)_0%,rgba(62,102,68,0.91)_100%)] border-[#345C3B]/45 shadow-[0_-10px_28px_rgba(26,52,30,0.22)]'
                      : 'bg-[linear-gradient(180deg,rgba(138,162,78,0.74)_0%,rgba(92,126,56,0.9)_100%)] border-[#486B2F]/45 shadow-[0_-10px_28px_rgba(38,58,24,0.22)]'
              }`
        }`}
      >
        {NAV_ITEMS.slice(0, 1).map(({ id, label, icon: Icon }) => {
          const active = screen === id;
          const activePillClass =
            theme === 'starry'
              ? 'bg-[#FDE68A]/20 text-[#FDE68A] ring-1 ring-[#FDE68A]/45'
              : theme === 'dark'
                ? 'bg-[#6EE7B7]/16 text-[#A7F3D0] ring-1 ring-[#6EE7B7]/35'
                : screen === 'capture'
                  ? 'bg-[#FFF3DE] text-[#8C3712] shadow-xs'
                  : screen === 'passport'
                    ? 'bg-[#FBF3DA]/94 text-[#1D5434] shadow-xs'
                    : 'bg-[#FAF1D4]/94 text-[#23471E] shadow-xs';
          const inactiveClass =
            theme === 'starry'
              ? 'text-[#E2E8F0]/82 hover:text-[#FFFDF8]'
              : theme === 'dark'
                ? 'text-[#D6D3CB]/82 hover:text-[#FFFDF8]'
                : screen === 'capture'
                  ? 'text-ink-black/75 hover:text-ink-black'
                  : 'text-[#FAF6E6]/92 hover:text-[#FFFDF8] drop-shadow-[0_1px_1px_rgba(24,38,16,0.45)]';
          return (
            <button
              key={id}
              type="button"
              onClick={() => setScreen(id)}
              aria-current={active ? 'page' : undefined}
              className="w-full min-h-[48px] flex items-center justify-center transition-colors duration-150 cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-1"
            >
              <span
                className={`px-3 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 ${
                  active ? `${activePillClass} neu-tint-raised` : `${inactiveClass} neu-tint-recessed`
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
                <span className="font-friendly text-xs font-semibold leading-none whitespace-nowrap">
                  {label}
                </span>
              </span>
            </button>
          );
        })}

        {/* Middle Circular Voice Action Button (exact center of bottom bar) */}
        <div className="shrink-0 px-2 flex items-center justify-center">
          <button
            type="button"
            data-tour="jaya-mic"
            aria-disabled={micGated || undefined}
            onClick={handleJayaClick}
            aria-label={jayaListening ? 'Finish speaking with Jaya' : 'Wake Jaya'}
            className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
              micGated ? 'opacity-50 cursor-not-allowed' : jayaListening ? 'scale-105 cursor-pointer' : 'hover:scale-105 cursor-pointer'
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
                jayaListening
                  ? 'shadow-[0_0_14px_rgba(255,255,255,0.65)]'
                  : 'neu-orb-ring'
              }`}
            >
              <img
                src="/assets/icons/voice-nav.webp"
                alt="Voice mode"
                className="w-full h-full object-cover scale-[1.86] pointer-events-none select-none"
              />
            </span>
          </button>
        </div>

        <div className="flex items-center justify-end min-w-0">
          {NAV_ITEMS.slice(1).map(({ id, label, icon: Icon }) => {
            const active = screen === id;
            const activePillClass =
              theme === 'starry'
                ? 'bg-[#FDE68A]/20 text-[#FDE68A] ring-1 ring-[#FDE68A]/45'
                : theme === 'dark'
                  ? 'bg-[#6EE7B7]/16 text-[#A7F3D0] ring-1 ring-[#6EE7B7]/35'
                  : screen === 'capture'
                    ? 'bg-[#FFF3DE] text-[#8C3712] shadow-xs'
                    : screen === 'passport'
                      ? 'bg-[#FBF3DA]/94 text-[#1D5434] shadow-xs'
                      : 'bg-[#FAF1D4]/94 text-[#23471E] shadow-xs';
            const inactiveClass =
              theme === 'starry'
                ? 'text-[#E2E8F0]/82 hover:text-[#FFFDF8]'
                : theme === 'dark'
                  ? 'text-[#D6D3CB]/82 hover:text-[#FFFDF8]'
                  : screen === 'capture'
                    ? 'text-ink-black/75 hover:text-ink-black'
                    : 'text-[#FAF6E6]/92 hover:text-[#FFFDF8] drop-shadow-[0_1px_1px_rgba(24,38,16,0.45)]';
            return (
              <button
                key={id}
                type="button"
                data-tour={id === 'passport' ? 'passport-tab' : undefined}
                onClick={() => setScreen(id)}
                aria-current={active ? 'page' : undefined}
                className="flex-1 min-w-0 min-h-[48px] flex items-center justify-center transition-colors duration-150 cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-1"
              >
                <span
                  className={`px-2.5 sm:px-3 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 ${
                    active ? `${activePillClass} neu-tint-raised` : `${inactiveClass} neu-tint-recessed`
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
                  <span className="font-friendly text-xs font-semibold leading-none whitespace-nowrap">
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
