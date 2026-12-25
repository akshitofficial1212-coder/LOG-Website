import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookHeart, Download, Loader2, Moon, ShieldCheck, Sparkles, Sun, Trash2, Clock } from 'lucide-react';
import { useLog } from '../context/LogContext';
import { formatChildAge } from '../lib/guardrails';
import { SUPPORTED_LANGUAGES, type ThemeOverride } from '../types/log';
import { PrivacyTermsModal } from './PrivacyTermsModal';

const THEME_OPTIONS: Array<{ value: ThemeOverride; label: string; icon: React.FC<{ className?: string }> }> = [
  { value: 'auto', label: 'Auto IST', icon: Clock },
  { value: 'light', label: 'Day', icon: Sun },
  { value: 'dark', label: 'Night', icon: Moon },
  { value: 'starry', label: 'Starry', icon: Sparkles },
];

export const SignInScreen: React.FC = () => {
  const {
    profile,
    entries,
    setScreen,
    updateProfile,
    exportSummaryJson,
    resetAllLocalData,
    loadSampleBook,
    themeOverride,
    setThemeOverride,
    pushToast,
  } = useLog();

  const [childName, setChildName] = useState(profile.childName);
  const [dob, setDob] = useState(profile.dob);
  const [primaryCaregiver, setPrimaryCaregiver] = useState(
    profile.primaryParentName || profile.motherName || '',
  );
  const [coCaregiver, setCoCaregiver] = useState(
    profile.fatherName && profile.fatherName !== (profile.primaryParentName || profile.motherName)
      ? profile.fatherName
      : '',
  );
  const [languageCode, setLanguageCode] = useState(profile.languageCode || 'en-IN');
  const [appStartYear, setAppStartYear] = useState(profile.appStartYear || new Date().getFullYear());
  const [submitting, setSubmitting] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const ageLabel = useMemo(() => formatChildAge(dob), [dob]);
  const currentYear = new Date().getFullYear();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    window.setTimeout(() => {
      updateProfile({
        childName: childName.trim(),
        dob: dob.trim(),
        fatherName: coCaregiver.trim(),
        motherName: primaryCaregiver.trim(),
        primaryParentName: primaryCaregiver.trim() || coCaregiver.trim() || profile.primaryParentName,
        languageCode,
        appStartYear: Math.min(currentYear, Math.max(2000, Math.round(Number(appStartYear) || currentYear))),
        completeSetup: true,
      });
      setSubmitting(false);
    }, 180);
  };

  const handleExport = () => {
    const json = exportSummaryJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `log-journal-summary-${todayIso}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'Summary exported', subtitle: 'Downloaded locally as JSON.', tone: 'meadow' });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <div className="flex-1 flex flex-col lg:grid lg:grid-cols-2 lg:items-stretch">
        {/* Illustrated Welcome Stage */}
        <header className="relative h-56 sm:h-68 lg:h-auto lg:min-h-[100dvh] overflow-hidden shrink-0 flex flex-col justify-between">
          {/* Mobile top fox cottage banner */}
          <img
            src="/src/assets/images/signin_cottage_fox.png"
            alt="Cozy cottage illustration for LOG"
            className="w-full h-full object-cover object-center lg:hidden"
          />
          <div className="lg:hidden absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/25 pointer-events-none" />

          {/* Top-left floating Back control */}
          <div className="absolute top-[max(1rem,env(safe-area-inset-top))] sm:top-6 left-[max(1rem,env(safe-area-inset-left))] sm:left-6 z-10">
            <button
              type="button"
              onClick={() => setScreen(profile.hasCompletedProfileSetup ? 'quests' : 'splash')}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-2xl bg-cream-card/90 surface-frosted border border-outline-variant font-playful text-sm font-semibold text-ink-black shadow-sm hover-lift cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{profile.hasCompletedProfileSetup ? 'Back to Map' : 'Back'}</span>
            </button>
          </div>

          {/* Desktop left storybook welcome plate */}
          <div className="hidden lg:flex h-full w-full flex-col items-center justify-center p-10 xl:p-14 gap-6">
            <div className="rounded-[32px] overflow-hidden shadow-2xl border-4 border-cream-card/90 max-w-lg w-full bg-cream-card/20">
              <img
                src="/src/assets/images/signin_cottage_fox.png"
                alt="Cozy cottage illustration for LOG"
                className="w-full h-auto object-cover"
              />
            </div>

            <div className="max-w-md text-center rounded-2xl bg-cream-card/80 backdrop-blur-md border border-outline-variant/80 px-6 py-4 shadow-sm flex flex-col items-center gap-1">
              <img
                src="/src/assets/images/log_logo.png"
                alt="LOG"
                className="h-9 w-auto select-none pointer-events-none log-logo-mark"
              />
              <p className="font-friendly text-sm font-semibold text-on-surface-variant mt-1 leading-relaxed">
                Every voice memory, stamp photo, and developmental milestone stays safely on this device.
              </p>
            </div>
          </div>
        </header>

        {/* Frosted Cream Family Signup / Profile Sheet */}
        <main className="animate-sheet-enter relative z-10 -mt-7 lg:mt-0 flex-1 bg-cream-card/88 surface-frosted rounded-t-[32px] lg:rounded-none border-t lg:border-t-0 lg:border-l border-outline-variant/80 px-5 sm:px-10 lg:px-14 xl:px-20 pt-7 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-6 shadow-2xl lg:shadow-none">
          {/* Subtle mobile bottom-sheet handle */}
          <div className="lg:hidden w-10 h-1.5 rounded-full bg-outline-variant/80 mx-auto -mt-3 mb-1" aria-hidden="true" />

          <div className="w-full max-w-md mx-auto lg:my-auto flex flex-col gap-5">
            <div className="animate-stagger-item flex items-start justify-between gap-3" style={{ animationDelay: '50ms' }}>
              <div className="flex flex-col gap-1">
                <h1 className="font-storybook text-3xl sm:text-4xl font-bold text-ink-black leading-tight text-balance">
                  {profile.hasCompletedProfileSetup ? 'Family Setup' : 'Begin Your Book'}
                </h1>
                <p className="font-friendly text-sm font-medium text-on-surface-variant leading-relaxed">
                  Private on-device setup for Jaya&apos;s greetings, milestone age tips, and appearance.
                </p>
              </div>
              <img
                src="/src/assets/images/log_logo.png"
                alt=""
                aria-hidden="true"
                className="lg:hidden h-9 w-auto shrink-0 select-none pointer-events-none log-logo-mark mt-1"
              />
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              {/* Child Section */}
              <div
                className="animate-stagger-item flex flex-col gap-1.5 transition-transform duration-200 focus-within:-translate-y-0.5"
                style={{ animationDelay: '95ms' }}
              >
                <label htmlFor="child-name" className="font-playful text-sm font-bold text-ink-black">
                  Child’s Name{' '}
                  <span className="font-friendly text-xs font-semibold text-on-surface-variant">(Optional)</span>
                </label>
                <input
                  id="child-name"
                  type="text"
                  value={childName}
                  onChange={(e) => setChildName(e.target.value)}
                  placeholder="Enter child’s name"
                  className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-4 py-2.5 font-friendly text-base font-semibold text-ink-black placeholder:text-on-surface-variant/60 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                />
              </div>

              <div
                className="animate-stagger-item grid grid-cols-1 sm:grid-cols-2 gap-3"
                style={{ animationDelay: '140ms' }}
              >
                <div className="flex flex-col gap-1.5 transition-transform duration-150 focus-within:-translate-y-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="child-dob" className="font-playful text-sm font-bold text-ink-black">
                      Date of Birth
                    </label>
                    {ageLabel && (
                      <span className="font-friendly text-xs font-bold text-meadow-green tabular-nums">
                        {ageLabel}
                      </span>
                    )}
                  </div>
                  <input
                    id="child-dob"
                    type="date"
                    value={dob}
                    max={todayIso}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-3.5 py-2.5 font-friendly text-base sm:text-sm font-semibold text-ink-black focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                  />
                </div>

                <div className="flex flex-col gap-1.5 transition-transform duration-150 focus-within:-translate-y-0.5">
                  <label htmlFor="start-year" className="font-playful text-sm font-bold text-ink-black">
                    Start Year
                  </label>
                  <input
                    id="start-year"
                    type="number"
                    min={2018}
                    max={currentYear}
                    value={appStartYear}
                    onChange={(e) => setAppStartYear(Number(e.target.value))}
                    className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-3.5 py-2.5 font-friendly text-base sm:text-sm font-semibold text-ink-black tabular-nums focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                  />
                </div>
              </div>

              <div className="h-px bg-outline-variant/60 my-0.5" aria-hidden="true" />

              {/* Parents & Voice Language Section */}
              <div
                className="animate-stagger-item grid grid-cols-1 sm:grid-cols-2 gap-3"
                style={{ animationDelay: '185ms' }}
              >
                <div className="flex flex-col gap-1.5 transition-transform duration-200 focus-within:-translate-y-0.5">
                  <label htmlFor="primary-caregiver" className="font-friendly text-sm font-bold text-ink-black">
                    Your Name
                  </label>
                  <input
                    id="primary-caregiver"
                    type="text"
                    value={primaryCaregiver}
                    onChange={(e) => setPrimaryCaregiver(e.target.value)}
                    placeholder="e.g. Priya, Mom, Dad, Nani"
                    className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-4 py-2.5 font-friendly text-base sm:text-sm font-semibold text-ink-black placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                  />
                </div>

                <div className="flex flex-col gap-1.5 transition-transform duration-200 focus-within:-translate-y-0.5">
                  <label htmlFor="co-caregiver" className="font-friendly text-sm font-bold text-ink-black">
                    Co-parent / Caregiver{' '}
                    <span className="text-xs font-semibold text-on-surface-variant">(Optional)</span>
                  </label>
                  <input
                    id="co-caregiver"
                    type="text"
                    value={coCaregiver}
                    onChange={(e) => setCoCaregiver(e.target.value)}
                    placeholder="Partner, grandparent, or helper"
                    className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-4 py-2.5 font-friendly text-base sm:text-sm font-semibold text-ink-black placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                  />
                </div>
              </div>

              <div
                className="animate-stagger-item flex flex-col gap-1.5 transition-transform duration-150 focus-within:-translate-y-0.5"
                style={{ animationDelay: '225ms' }}
              >
                <label htmlFor="voice-lang" className="font-playful text-sm font-bold text-ink-black">
                  Jaya Voice Language
                </label>
                <select
                  id="voice-lang"
                  value={languageCode}
                  onChange={(e) => setLanguageCode(e.target.value)}
                  className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-3.5 py-2.5 font-friendly text-base sm:text-sm font-semibold text-ink-black focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Appearance Mode Switcher (Auto IST / Day / Night / Starry) */}
              <div
                className="animate-stagger-item flex flex-col gap-1.5"
                style={{ animationDelay: '245ms' }}
              >
                <span className="font-friendly text-sm font-bold text-ink-black">
                  Appearance
                </span>
                <div
                  role="radiogroup"
                  aria-label="Appearance theme"
                  className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-surface-low border border-outline-variant/80"
                >
                  {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
                    const selected = themeOverride === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setThemeOverride(value)}
                        className={`min-h-[44px] px-2 rounded-xl font-friendly text-xs font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors duration-150 ${
                          selected
                            ? 'bg-cream-card text-meadow-green shadow-xs ring-1 ring-meadow-green/35'
                            : 'text-on-surface-variant hover:text-ink-black'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="leading-none whitespace-nowrap">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{ animationDelay: '265ms' }}
                className="animate-stagger-item group mt-1 min-h-[52px] w-full px-6 rounded-xl bg-coral-joy text-[#FFFDF8] font-playful text-base font-bold inline-flex items-center justify-center gap-2 shadow-sm hover-lift hover:opacity-95 disabled:opacity-75 transition-opacity duration-150 cursor-pointer whitespace-nowrap"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Saving locally...</span>
                  </>
                ) : (
                  <span>Save &amp; Open Quest Map</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => void loadSampleBook()}
                style={{ animationDelay: '285ms' }}
                className="animate-stagger-item min-h-[44px] w-full px-4 rounded-xl bg-sun-gold-light/85 border border-sun-gold/60 text-on-sun-gold font-friendly text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity duration-150 cursor-pointer whitespace-nowrap"
              >
                <BookHeart className="w-4 h-4 shrink-0" />
                <span>Try Sample Book (Raju, 10m)</span>
              </button>
            </form>

            {profile.hasCompletedProfileSetup && (
              <div className="animate-stagger-item flex flex-col gap-2 pt-3 border-t border-outline-variant" style={{ animationDelay: '305ms' }}>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-surface-low border border-outline-variant font-playful text-xs font-semibold text-ink-black inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export summary ({entries.length})</span>
                  </button>
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="min-h-[44px] px-3 rounded-xl text-coral-joy font-playful text-xs font-semibold inline-flex items-center gap-1 hover:bg-coral-light/60 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear data</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        void resetAllLocalData();
                        setConfirmReset(false);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-coral-joy text-[#FFFDF8] font-playful text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Confirm erase
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div
            className="animate-stagger-item w-full max-w-md mx-auto flex items-center justify-center gap-2 flex-wrap pt-4 border-t border-outline-variant"
            style={{ animationDelay: '330ms' }}
          >
            <ShieldCheck className="w-4 h-4 text-meadow-green shrink-0" />
            <span className="font-friendly text-xs sm:text-sm font-semibold text-on-surface-variant">
              All entries, audio &amp; photos stay on this device.
            </span>
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="min-h-[44px] px-1 inline-flex items-center font-playful text-xs sm:text-sm font-semibold text-meadow-green underline hover:opacity-80 transition-opacity cursor-pointer"
            >
              Privacy &amp; Terms
            </button>
          </div>
        </main>
      </div>

      <PrivacyTermsModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
};
