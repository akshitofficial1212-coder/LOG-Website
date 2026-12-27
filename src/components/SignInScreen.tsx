import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Loader2, Phone, ShieldCheck, UserRound, Users } from 'lucide-react';
import { useLog } from '../context/LogContext';
import { formatChildAge, calculateAgeMonths, hasOnboardingDetails } from '../lib/guardrails';
import { getWeekKey } from '../lib/familyCircle';
import { seedSampleFamilyData } from '../lib/familyCircleStore';
import { APP_IMAGES } from '../lib/images';
import { getJayaPhoneNumber } from '../lib/sarvam';
import { SUPPORTED_LANGUAGES, CURRENT_CONSENT_POLICY_VERSION } from '../types/log';
import { LogWordmark } from './LogWordmark';
import { PrivacyTermsModal } from './PrivacyTermsModal';
import { DataRightsPanel } from './DataRightsPanel';
import { PWAInstallButton } from './PWAInstallButton';

// First-run onboarding is a four-step wizard so one screen never shows every field at once.
const TOTAL_STEPS = 4;
const STEP_LABELS = ['The child', 'The grown-ups', 'Languages', 'Consent'] as const;

export const SignInScreen: React.FC = () => {
  const {
    profile,
    setScreen,
    updateProfile,
    commitEntry,
    hasSampleData,
    clearSampleData,
    sarvamConfigured,
    sarvamStatusChecked,
  } = useLog();

  const [step, setStep] = useState(0);
  const isFirstRun = !profile.hasCompletedProfileSetup;
  const showStep = (n: number) => !isFirstRun || step === n;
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
  const [secondParentLanguageCode, setSecondParentLanguageCode] = useState(
    profile.secondParentLanguageCode ||
      (profile.languageCode && profile.languageCode !== 'en-IN' ? 'en-IN' : 'hi-IN'),
  );
  const [appStartYear, setAppStartYear] = useState(profile.appStartYear || new Date().getFullYear());
  const [consentChecked, setConsentChecked] = useState(
    Boolean(
      profile.consentAt &&
        profile.consentPolicyVersion === CURRENT_CONSENT_POLICY_VERSION,
    ),
  );
  const [consentError, setConsentError] = useState('');
  const [detailsError, setDetailsError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [dataRightsOpen, setDataRightsOpen] = useState(false);
  const [jayaPhoneNumber, setJayaPhoneNumber] = useState<string | null>(null);
  const [sampleSeedPending, setSampleSeedPending] = useState(false);

  useEffect(() => {
    let active = true;
    void getJayaPhoneNumber().then((num) => {
      if (active) setJayaPhoneNumber(num);
    });
    return () => {
      active = false;
    };
  }, []);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const ageLabel = useMemo(() => formatChildAge(dob), [dob]);
  const currentYear = new Date().getFullYear();

  const consentTimestampLabel = useMemo(() => {
    if (!profile.consentAt) return null;
    const d = new Date(profile.consentAt);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }, [profile.consentAt]);

  const handleFillSampleData = () => {
    const fourteenMonthsAgo = new Date();
    fourteenMonthsAgo.setMonth(fourteenMonthsAgo.getMonth() - 14);
    const yyyy = fourteenMonthsAgo.getFullYear();
    const mm = String(fourteenMonthsAgo.getMonth() + 1).padStart(2, '0');
    const dd = String(fourteenMonthsAgo.getDate()).padStart(2, '0');
    setChildName('Aarav');
    setDob(`${yyyy}-${mm}-${dd}`);
    if (!primaryCaregiver.trim()) setPrimaryCaregiver('Priya');
    if (!coCaregiver.trim()) setCoCaregiver('Rohan');
    setLanguageCode('en-IN');
    setSecondParentLanguageCode('hi-IN');
    setSampleSeedPending(true);
    setDetailsError('');
    setStep(TOTAL_STEPS - 1);
    // Intentionally leave consentChecked untouched so the DPDP gate remains manual.
  };

  const hasAddedDetails = hasOnboardingDetails({
    childName,
    dob,
    primaryParentName: primaryCaregiver,
    motherName: primaryCaregiver,
    fatherName: coCaregiver,
  });

  const DETAILS_REQUIRED_MSG =
    'Please add at least one detail (child’s name, date of birth, or a caregiver’s name) to open the app.';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAddedDetails) {
      setDetailsError(DETAILS_REQUIRED_MSG);
      if (isFirstRun) setStep(0);
      window.requestAnimationFrame(() => {
        document.getElementById('child-name')?.focus();
      });
      return;
    }
    setDetailsError('');
    if (!consentChecked) {
      setConsentError('Please confirm parental or guardian consent to continue.');
      document.getElementById('parental-consent')?.focus();
      return;
    }
    setConsentError('');
    setSubmitting(true);
    const keepExistingConsent =
      Boolean(profile.consentAt) &&
      profile.consentPolicyVersion === CURRENT_CONSENT_POLICY_VERSION;
    window.setTimeout(() => {
      void (async () => {
        if (sampleSeedPending) {
          const daysAgoIso = (days: number) => {
            const d = new Date();
            d.setDate(d.getDate() - days);
            return d.toISOString();
          };
          await commitEntry({
            format: 'text',
            transcript: 'Aarav lifted his head steadily during tummy time on the living room mat.',
            mediaBlobs: [],
            mediaTypes: [],
            milestoneId: 'q-2-1',
            verificationStatus: 'verified',
            createdAt: daysAgoIso(210),
            isSample: true,
          });
          await commitEntry({
            format: 'text',
            transcript: 'Aarav pointed at the window and said "baba" clearly for the first time.',
            mediaBlobs: [],
            mediaTypes: [],
            milestoneId: 'q-3-2',
            verificationStatus: 'verified',
            createdAt: daysAgoIso(60),
            isSample: true,
          });
          await commitEntry({
            format: 'text',
            transcript: 'Aarav took his first independent step across the park grass!',
            mediaBlobs: [],
            mediaTypes: [],
            milestoneId: 'q-3-3',
            verificationStatus: 'verified',
            createdAt: new Date().toISOString(),
            isSample: true,
          });
        }
        const nextProfileData = {
          childName: childName.trim(),
          dob: dob.trim(),
          fatherName: coCaregiver.trim(),
          motherName: primaryCaregiver.trim(),
          primaryParentName: primaryCaregiver.trim() || coCaregiver.trim() || profile.primaryParentName,
          languageCode,
          secondParentLanguageCode,
          appStartYear: Math.min(currentYear, Math.max(2000, Math.round(Number(appStartYear) || currentYear))),
          consentAt: keepExistingConsent ? profile.consentAt : new Date().toISOString(),
          consentPolicyVersion: CURRENT_CONSENT_POLICY_VERSION,
          completeSetup: true,
        };
        if (sampleSeedPending) {
          seedSampleFamilyData(
            { ...profile, ...nextProfileData, hasCompletedProfileSetup: true },
            calculateAgeMonths(nextProfileData.dob),
            getWeekKey(),
          );
        }
        updateProfile(nextProfileData);
        setSubmitting(false);
      })();
    }, 180);
  };

  return (
    <div className="min-h-[100svh] flex flex-col">
      <div className="flex-1 flex flex-col lg:grid lg:grid-cols-2 lg:items-stretch">
        {/* Illustrated Welcome Stage */}
        <header className="relative h-56 sm:h-68 lg:h-auto lg:min-h-[100svh] overflow-hidden shrink-0 flex flex-col justify-between">
          {/* Mobile top fox cottage banner */}
          <img
            src={APP_IMAGES.signinCottageFox.src}
            width={APP_IMAGES.signinCottageFox.width}
            height={APP_IMAGES.signinCottageFox.height}
            alt="Cozy cottage illustration for LOG"
            className="w-full h-full object-cover object-center lg:hidden"
          />
          <div className="lg:hidden absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/25 pointer-events-none" />

          {/* Top-left floating Back control & top-right active Profile button (one-way DPDP gate until setup + consent are saved) */}
          {profile.hasCompletedProfileSetup && Boolean(profile.consentAt) && hasOnboardingDetails(profile) && (
            <>
              <div className="absolute top-[max(1rem,env(safe-area-inset-top))] sm:top-6 left-[max(1rem,env(safe-area-inset-left))] sm:left-6 z-10">
                <button
                  type="button"
                  onClick={() => setScreen('quests')}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-2xl bg-cream-card/90 surface-frosted border border-outline-variant font-friendly text-sm font-semibold text-ink-black shadow-sm hover-lift cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Map</span>
                </button>
              </div>
              <div className="absolute top-[max(1rem,env(safe-area-inset-top))] sm:top-6 right-[max(1rem,env(safe-area-inset-right))] sm:right-6 z-10 flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Family circle"
                  onClick={() => setScreen('family')}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cream-card/90 surface-frosted border border-outline-variant font-friendly text-xs font-semibold text-ink-black shadow-sm hover-lift cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Family</span>
                </button>
                <button
                  type="button"
                  aria-current="page"
                  aria-label="Family profile (current page)"
                  onClick={() => setScreen('profile')}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cream-card/90 surface-frosted border border-meadow-green/60 font-friendly text-xs font-semibold text-meadow-green shadow-sm cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                >
                  <UserRound className="w-4 h-4 shrink-0" />
                  <span>Profile</span>
                </button>
              </div>
            </>
          )}

          {/* Desktop left storybook welcome plate */}
          <div className="hidden lg:flex h-full w-full flex-col items-center justify-center p-10 xl:p-14 gap-6">
            <div className="rounded-[32px] overflow-hidden shadow-2xl border-4 border-cream-card/90 max-w-lg w-full bg-cream-card/20">
              <img
                src={APP_IMAGES.signinCottageFox.src}
                width={APP_IMAGES.signinCottageFox.width}
                height={APP_IMAGES.signinCottageFox.height}
                alt="Cozy cottage illustration for LOG"
                loading="lazy"
                className="w-full h-auto object-cover"
              />
            </div>

            <div className="max-w-md text-center rounded-2xl bg-cream-paper border border-outline-variant/80 px-6 py-4 shadow-sm flex flex-col items-center gap-1">
              <LogWordmark className="h-11 w-auto" />
              <p className="font-friendly text-sm font-semibold text-on-surface-variant mt-1 leading-relaxed">
                Saved on this device. Voice replies go through Sarvam AI.
              </p>
            </div>
          </div>
        </header>

        {/* Frosted Cream Family Signup / Profile Sheet */}
        <main className="animate-sheet-enter relative z-10 -mt-7 lg:mt-0 flex-1 bg-cream-paper rounded-t-[32px] lg:rounded-none border-t lg:border-t-0 lg:border-l border-outline-variant/80 px-5 sm:px-10 lg:px-14 xl:px-20 pt-7 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-6 shadow-2xl lg:shadow-none">
          {/* Subtle mobile bottom-sheet handle */}
          <div className="lg:hidden w-10 h-1.5 rounded-full bg-outline-variant/80 mx-auto -mt-3 mb-1" aria-hidden="true" />

          <div className="w-full max-w-md mx-auto lg:my-auto flex flex-col gap-5">
            <div className="animate-stagger-item flex items-start justify-between gap-3" style={{ animationDelay: '50ms' }}>
              <div className="flex flex-col gap-1">
                <h1 className="font-storybook text-3xl sm:text-4xl font-bold text-ink-black leading-tight text-balance">
                  {profile.hasCompletedProfileSetup ? 'Family Setup' : 'Begin Your Book'}
                </h1>
                <p className="font-friendly text-sm font-medium text-on-surface-variant leading-relaxed">
                  Used for Jaya’s greetings and age tips.
                </p>
                {hasSampleData && (
                  <div className="mt-1.5 rounded-xl bg-sun-gold-light/70 border border-sun-gold/45 px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-friendly text-xs font-semibold text-on-sun-gold">
                      Demo memories are currently loaded.
                    </span>
                    <button
                      type="button"
                      onClick={() => void clearSampleData()}
                      className="font-friendly text-xs font-bold text-on-sun-gold underline hover:opacity-80 cursor-pointer"
                    >
                      Clear sample data
                    </button>
                  </div>
                )}
                {sarvamStatusChecked && !sarvamConfigured && (
                  <p className="mt-1 font-friendly text-xs font-semibold text-on-sun-gold">
                    Sarvam AI is not configured on this server — voice and scan features will use browser fallbacks.
                  </p>
                )}
              </div>
              <LogWordmark className="h-9 w-auto lg:hidden mt-1" />
            </div>

            {isFirstRun && step === 0 && (
              <div className="animate-stagger-item flex flex-col gap-3" style={{ animationDelay: '70ms' }}>
                <button
                  type="button"
                  onClick={handleFillSampleData}
                  className="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-transparent hover:bg-meadow-light/50 border border-meadow-green/60 font-friendly text-sm font-bold text-meadow-green transition-colors cursor-pointer"
                >
                  Try with sample data (Aarav, 14m)
                </button>
                <div className="flex items-center gap-3 text-xs font-friendly font-semibold text-on-surface-variant" aria-hidden="true">
                  <span className="flex-1 h-px bg-outline-variant/80" />
                  <span>or set up your own</span>
                  <span className="flex-1 h-px bg-outline-variant/80" />
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              {isFirstRun && (
                <div className="flex flex-col gap-1.5" aria-live="polite">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-friendly text-xs font-bold uppercase tracking-wide text-meadow-green">
                      Step {step + 1} of {TOTAL_STEPS}
                    </span>
                    <span className="font-friendly text-xs font-semibold text-on-surface-variant">
                      {STEP_LABELS[step]}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-meadow-green transition-[width] duration-300"
                      style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
                    />
                  </div>
                </div>
              )}
              {showStep(0) && (<>
              {/* Child Section */}
              <div
                className="animate-stagger-item flex flex-col gap-1.5 transition-transform duration-200 focus-within:-translate-y-0.5"
                style={{ animationDelay: '95ms' }}
              >
                <label htmlFor="child-name" className="font-friendly text-sm font-bold text-ink-black">
                  Child’s Name{' '}
                  <span className="font-friendly text-xs font-semibold text-on-surface-variant">(Optional)</span>
                </label>
                <input
                  id="child-name"
                  type="text"
                  value={childName}
                  onChange={(e) => {
                    setChildName(e.target.value);
                    if (e.target.value.trim()) setDetailsError('');
                  }}
                  placeholder="Enter child’s name"
                  className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-4 py-2.5 font-friendly text-base font-semibold text-ink-black placeholder:text-on-surface-variant/75 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                />
              </div>

              <div
                className="animate-stagger-item grid grid-cols-1 sm:grid-cols-2 gap-3"
                style={{ animationDelay: '140ms' }}
              >
                <div className="flex flex-col gap-1.5 transition-transform duration-150 focus-within:-translate-y-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="child-dob" className="font-friendly text-sm font-bold text-ink-black">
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
                    onChange={(e) => {
                      setDob(e.target.value);
                      if (e.target.value.trim()) setDetailsError('');
                    }}
                    className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-3.5 py-2.5 font-friendly text-base sm:text-sm font-semibold text-ink-black focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                  />
                </div>

                <div className="flex flex-col gap-1.5 transition-transform duration-150 focus-within:-translate-y-0.5">
                  <label htmlFor="start-year" className="font-friendly text-sm font-bold text-ink-black">
                    Start Year
                  </label>
                  <input
                    id="start-year"
                    type="number"
                    min={2000}
                    max={currentYear}
                    value={appStartYear}
                    onChange={(e) => setAppStartYear(Number(e.target.value))}
                    className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-3.5 py-2.5 font-friendly text-base sm:text-sm font-semibold text-ink-black tabular-nums focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                  />
                </div>
              </div>

              <div className="h-px bg-outline-variant/60 my-0.5" aria-hidden="true" />

              </>)}
              {showStep(1) && (<>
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
                    onChange={(e) => {
                      setPrimaryCaregiver(e.target.value);
                      if (e.target.value.trim()) setDetailsError('');
                    }}
                    placeholder="e.g. Priya, Mom, Dad, Nani"
                    className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-4 py-2.5 font-friendly text-base sm:text-sm font-semibold text-ink-black placeholder:text-on-surface-variant/75 focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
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
                    onChange={(e) => {
                      setCoCaregiver(e.target.value);
                      if (e.target.value.trim()) setDetailsError('');
                    }}
                    placeholder="Partner, grandparent, or helper"
                    className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-4 py-2.5 font-friendly text-base sm:text-sm font-semibold text-ink-black placeholder:text-on-surface-variant/75 focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                  />
                </div>
              </div>

              </>)}
              {showStep(2) && (<>
              <div
                className="animate-stagger-item flex flex-col gap-1.5 transition-transform duration-150 focus-within:-translate-y-0.5"
                style={{ animationDelay: '225ms' }}
              >
                <label htmlFor="voice-lang" className="font-friendly text-sm font-bold text-ink-black">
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

              <div
                className="animate-stagger-item flex flex-col gap-1.5 transition-transform duration-150 focus-within:-translate-y-0.5"
                style={{ animationDelay: '230ms' }}
              >
                <label htmlFor="second-parent-lang" className="font-friendly text-sm font-bold text-ink-black">
                  Second Parent / Dub Language
                </label>
                <select
                  id="second-parent-lang"
                  value={secondParentLanguageCode}
                  onChange={(e) => setSecondParentLanguageCode(e.target.value)}
                  className="w-full min-h-[48px] rounded-2xl bg-surface-lowest border border-outline-variant px-3.5 py-2.5 font-friendly text-base sm:text-sm font-semibold text-ink-black focus:outline-none focus:ring-2 focus:ring-meadow-green/40 focus:border-meadow-green focus:bg-cream-card"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              {jayaPhoneNumber && (
                <a
                  href={`tel:${jayaPhoneNumber.replace(/[^+\d]/g, '')}`}
                  className="animate-stagger-item min-h-[44px] rounded-2xl bg-meadow-light/65 border border-meadow-green/25 px-4 py-2.5 flex items-center justify-between gap-2 font-friendly text-sm font-bold text-meadow-green hover:bg-meadow-light transition-colors"
                  style={{ animationDelay: '235ms' }}
                >
                  <span className="flex items-center gap-2">
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>Call Jaya</span>
                  </span>
                  <span className="font-friendly text-xs opacity-80">{jayaPhoneNumber}</span>
                </a>
              )}

              </>)}
              {showStep(3) && (<>
              {/* Verifiable Parental Consent (DPDP s.9(1)) */}
              <div
                className="animate-stagger-item rounded-2xl bg-surface-lowest border border-outline-variant px-3.5 py-3 flex flex-col gap-1.5"
                style={{ animationDelay: '245ms' }}
              >
                <label
                  htmlFor="parental-consent"
                  className="flex items-start gap-2.5 cursor-pointer select-none"
                >
                  <input
                    id="parental-consent"
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => {
                      setConsentChecked(e.target.checked);
                      if (e.target.checked) setConsentError('');
                    }}
                    aria-invalid={Boolean(consentError)}
                    aria-describedby={consentError ? 'parental-consent-error' : undefined}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded accent-meadow-green cursor-pointer"
                  />
                  <span className="font-friendly text-xs font-semibold text-ink-black leading-relaxed">
                    I am this child’s parent or lawful guardian and consent to saving this journal
                    on this device and sending spoken commands and active drafts to{' '}
                    <strong>Sarvam AI</strong> for Jaya’s replies, per the{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setPrivacyOpen(true);
                      }}
                      className="text-meadow-green underline font-bold hover:opacity-80 cursor-pointer"
                    >
                      Privacy &amp; Terms
                    </button>
                    .
                  </span>
                </label>
                {consentTimestampLabel && (
                  <p className="pl-7 font-friendly text-xs font-semibold text-on-surface-variant">
                    Recorded {consentTimestampLabel} (v
                    {profile.consentPolicyVersion || CURRENT_CONSENT_POLICY_VERSION})
                  </p>
                )}
                {consentError && (
                  <p
                    id="parental-consent-error"
                    role="alert"
                    className="pl-7 font-friendly text-xs font-bold text-coral-joy"
                  >
                    {consentError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{ animationDelay: '265ms' }}
                className="animate-stagger-item group mt-1 min-h-[52px] w-full px-6 rounded-xl bg-coral-joy text-on-coral-joy font-friendly text-base font-bold inline-flex items-center justify-center gap-2 shadow-sm hover-lift hover:opacity-95 disabled:opacity-75 transition-opacity duration-150 cursor-pointer whitespace-nowrap"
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
              </>)}
              {detailsError && (
                <p
                  id="onboarding-details-error"
                  role="alert"
                  className="font-friendly text-xs font-bold text-coral-joy"
                >
                  {detailsError}
                </p>
              )}
              {isFirstRun && step < TOTAL_STEPS - 1 && (
                <button
                  type="button"
                  onClick={() => {
                    if (step === 1 && !hasAddedDetails) {
                      setDetailsError(DETAILS_REQUIRED_MSG);
                      document.getElementById('primary-caregiver')?.focus();
                      return;
                    }
                    setDetailsError('');
                    setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1));
                  }}
                  className="min-h-[52px] w-full px-6 rounded-xl bg-ink-black text-on-ink-black font-friendly text-base font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer"
                >
                  Next
                </button>
              )}
              {isFirstRun && step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  className="min-h-[44px] w-full px-6 rounded-xl border border-outline-variant bg-cream-card text-ink-black font-friendly text-sm font-bold hover:bg-surface-low hover:opacity-95 cursor-pointer"
                >
                  Back
                </button>
              )}
            </form>
          </div>

          <div
            className="animate-stagger-item w-full max-w-md mx-auto flex items-center justify-center gap-2 flex-wrap pt-4 border-t border-outline-variant"
            style={{ animationDelay: '330ms' }}
          >
            <ShieldCheck className="w-4 h-4 text-meadow-green shrink-0" />
            <span className="font-friendly text-xs sm:text-sm font-semibold text-on-surface-variant">
              Saved on this device. Voice replies go through Sarvam AI.
            </span>
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="min-h-[44px] px-1 inline-flex items-center font-friendly text-xs sm:text-sm font-semibold text-meadow-green underline hover:opacity-80 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green rounded-sm"
            >
              Privacy &amp; Terms
            </button>
            <button
              type="button"
              onClick={() => setDataRightsOpen(true)}
              className="min-h-[44px] px-1 inline-flex items-center font-friendly text-xs sm:text-sm font-semibold text-meadow-green underline hover:opacity-80 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green rounded-sm"
            >
              Your data
            </button>
            <PWAInstallButton />
          </div>
        </main>
      </div>

      <PrivacyTermsModal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        consentAt={profile.consentAt}
        consentPolicyVersion={profile.consentPolicyVersion}
      />
      <DataRightsPanel
        open={dataRightsOpen}
        onClose={() => setDataRightsOpen(false)}
      />
    </div>
  );
};
