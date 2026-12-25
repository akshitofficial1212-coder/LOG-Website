import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ImagePlus,
  Mic,
  MicOff,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useLog } from '../context/LogContext';
import { MILESTONE_CATALOG } from '../data/milestones';
import { useJayaVoiceEngine } from '../hooks/useJayaVoiceEngine';
import type { MediaKind, VoiceState } from '../types/log';
import { MAX_MEDIA_ITEMS } from '../types/log';

const STATE_LABEL: Record<VoiceState, string> = {
  IDLE_WAKE_LISTENING: 'Ready',
  GREETED_LISTENING: 'Listening',
  TRANSCRIBING: 'Transcribing',
  THINKING: 'Thinking',
  NEEDS_VERIFICATION: 'Needs check',
  AWAITING_CONFIRM_OR_MEDIA: 'Draft ready',
  SAVED: 'Saved',
};

function MediaThumb({ blob, kind, onRemove }: { blob: Blob; kind: MediaKind; onRemove: () => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  return (
    <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-surface-container shrink-0 border-2 border-dashed border-outline-variant p-0.5">
      {url && (kind === 'video' ? (
        <video src={url} className="w-full h-full object-cover rounded-lg" muted playsInline />
      ) : (
        <img src={url} alt="Draft attachment" className="w-full h-full object-cover rounded-lg" />
      ))}
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove attachment"
        className="absolute top-0.5 right-0.5 w-7 h-7 rounded-full bg-ink-black/80 text-on-ink-black flex items-center justify-center cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function VoiceClipPreview({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  return (
    <div className="rounded-xl bg-surface-low p-3 flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5 font-playful text-xs font-bold text-meadow-green">
        <Volume2 className="w-3.5 h-3.5" />
        <span>Saved voice memory clip</span>
      </div>
      {url && <audio src={url} controls className="w-full h-8" />}
    </div>
  );
}

export const CaptureScreen: React.FC = () => {
  const {
    profile,
    progressMap,
    sarvamConfigured,
    pendingQuestLog,
    clearPendingQuestLog,
    commitEntry,
    pushToast,
    setScreen,
  } = useLog();

  const [textInput, setTextInput] = useState('');
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraPhotoRef = useRef<HTMLInputElement | null>(null);
  const cameraVideoRef = useRef<HTMLInputElement | null>(null);

  const engine = useJayaVoiceEngine({
    profile,
    progressMap,
    onCommitEntry: commitEntry,
    onRequestPhotoPicker: () => galleryRef.current?.click(),
    onRequestCamera: (type) => (type === 'video' ? cameraVideoRef.current?.click() : cameraPhotoRef.current?.click()),
    onNotice: (message, tone = 'meadow') => pushToast({ title: message, tone }),
  });

  const { primeDraftForMilestone } = engine;

  useEffect(() => {
    if (pendingQuestLog) {
      primeDraftForMilestone(pendingQuestLog.questId, pendingQuestLog.title);
      clearPendingQuestLog();
    }
  }, [clearPendingQuestLog, pendingQuestLog, primeDraftForMilestone]);

  const isListening = engine.voiceState === 'GREETED_LISTENING';
  const isBusy = engine.voiceState === 'TRANSCRIBING' || engine.voiceState === 'THINKING';
  const childLabel = profile.childName.trim() || 'your little one';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    engine.attachMediaFiles(e.target.files);
    e.target.value = '';
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    void engine.submitTextCommand(textInput.trim());
    setTextInput('');
  };

  const examples = [
    `Record in text format: ${profile.childName.trim() || 'Raju'} said Amma this morning`,
    `Save a voice memory of ${childLabel} laughing`,
    `First tooth appeared at 2 months`,
  ];

  return (
    <div className="flex-1 flex flex-col min-h-[100dvh]">
      {/* Hidden native consent-based file/camera pickers */}
      <input
        ref={galleryRef}
        type="file"
        accept="image/*,video/*"
        multiple
        onChange={handleFileChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={cameraPhotoRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={cameraVideoRef}
        type="file"
        accept="video/*"
        capture="environment"
        onChange={handleFileChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* Open space showcasing the full-screen animated cartoon scene */}
      <header className="px-4 sm:px-8 pt-[max(1.5rem,env(safe-area-inset-top))] pb-2">
        <div className="max-w-3xl mx-auto">
          <div className="h-20 sm:h-32" aria-hidden="true" />
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-12">
        <div className="max-w-3xl mx-auto flex flex-col gap-5">
          {/* Voice Control Card */}
          <section className="rounded-3xl bg-cream-card/84 backdrop-blur-md border border-outline-variant/80 p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5 shadow-md">
            <button
              type="button"
              onClick={isListening ? engine.finishUtteranceRecording : () => void engine.startUtteranceCapture(true)}
              disabled={isBusy}
              aria-label={isListening ? 'Finish speaking' : 'Tap to speak with Jaya'}
              className={`w-20 h-20 rounded-full flex items-center justify-center shrink-0 transition-transform duration-150 cursor-pointer shadow-md ${
                isListening
                  ? 'bg-coral-joy text-[#FFFDF8] ring-4 ring-coral-light'
                  : 'bg-meadow-green text-on-meadow-green hover:opacity-95'
              } disabled:opacity-60`}
            >
              {isListening ? <Square className="w-7 h-7 fill-current" /> : <Mic className="w-8 h-8" />}
            </button>

            <div className="flex-1 min-w-0 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap text-xs font-semibold text-on-surface-variant mb-1">
                <span className="text-meadow-green">{STATE_LABEL[engine.voiceState]}</span>
                <span>
                  ({sarvamConfigured && !engine.usingFallback
                    ? 'Sarvam saaras:v4, 105b, bulbul:v3'
                    : 'Local voice mode ready'})
                </span>
              </div>
              <p className="font-playful text-base sm:text-lg font-bold text-ink-black">
                {engine.caption ||
                  (engine.handsFreeEnabled
                    ? `Listening softly for "Hey Jaya" or "ज्या"…`
                    : `Tap the mic and tell Jaya what ${childLabel} did.`)}
              </p>
              <p className="font-friendly text-xs sm:text-sm text-on-surface-variant mt-1 leading-relaxed">
                Spoken commands are transcribed and discarded unless you ask for a voice memory. Photos and voice clips stay strictly on this device.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void engine.toggleHandsFree()}
              className={`min-h-[44px] px-4 rounded-xl font-playful text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-xs shrink-0 ${
                engine.handsFreeEnabled
                  ? 'bg-coral-joy text-[#FFFDF8]'
                  : 'bg-meadow-green text-on-meadow-green'
              }`}
            >
              {engine.handsFreeEnabled ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{engine.handsFreeEnabled ? 'Pause wake mic' : 'Enable "Hey Jaya"'}</span>
            </button>
          </section>

          {/* Conversation Turns */}
          {engine.turns.length > 0 && (
            <section className="flex flex-col gap-2" aria-label="Conversation with Jaya">
              {engine.turns.slice(-6).map((t) => (
                <div
                  key={t.id}
                  className={`animate-pop-in rounded-2xl px-4 py-3 text-sm ${
                    t.role === 'user'
                      ? 'ml-8 bg-surface-low text-ink-black'
                      : 'mr-8 bg-meadow-light/70 text-ink-black'
                  }`}
                >
                  <p className="font-playful text-xs font-bold text-on-surface-variant mb-0.5">
                    {t.role === 'user' ? profile.primaryParentName || 'You' : 'Jaya'}
                  </p>
                  <p className="font-friendly leading-relaxed">{t.text}</p>
                </div>
              ))}
            </section>
          )}

          {/* Anti-Absurdity Verification Gate */}
          {engine.draft?.verificationIssue && (
            <section
              aria-label="Milestone verification check"
              className="animate-pop-in rounded-2xl bg-sun-gold-light border-2 border-sun-gold p-4 sm:p-5 flex flex-col gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-on-sun-gold shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-playful text-base font-bold text-on-sun-gold">
                    {engine.draft.verificationIssue.headline}
                  </h2>
                  <p className="font-friendly text-sm text-on-sun-gold mt-1 leading-relaxed">
                    {engine.draft.verificationIssue.question}
                  </p>
                  <p className="font-friendly text-xs text-on-sun-gold/80 mt-1">
                    {engine.draft.verificationIssue.detail}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {engine.draft.verificationIssue.suggestedCorrection && (
                  <button
                    type="button"
                    onClick={engine.applySuggestedCorrection}
                    className="min-h-[44px] px-4 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-xs font-bold cursor-pointer"
                  >
                    Use suggested fix
                  </button>
                )}
                <button
                  type="button"
                  onClick={engine.dismissVerificationToEdit}
                  className="min-h-[44px] px-4 rounded-xl bg-cream-card border border-outline-variant font-playful text-xs font-bold text-ink-black cursor-pointer"
                >
                  Edit details
                </button>
                <button
                  type="button"
                  onClick={() => void engine.commitDraftWithStatus('overridden')}
                  className="min-h-[44px] px-4 rounded-xl bg-coral-joy text-[#FFFDF8] font-playful text-xs font-bold cursor-pointer"
                >
                  Confirm &amp; override
                </button>
                <button
                  type="button"
                  onClick={() => void engine.commitDraftWithStatus('unverified_note')}
                  className="min-h-[44px] px-4 rounded-xl bg-surface-low border border-outline-variant font-playful text-xs font-bold text-ink-black cursor-pointer"
                >
                  Save as special note
                </button>
              </div>
            </section>
          )}

          {/* Active Draft Card */}
          {engine.draft && (
            <section className="animate-pop-in rounded-3xl bg-cream-card/86 backdrop-blur-md border border-outline-variant/80 p-5 flex flex-col gap-4 shadow-md">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
                  <span className="font-playful text-sm font-bold text-ink-black">Draft Entry</span>
                  <span className="tabular-nums">
                    ({engine.draft.mediaBlobs.length}/{MAX_MEDIA_ITEMS} media)
                  </span>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-2xl bg-surface-low">
                  <button
                    type="button"
                    onClick={() => engine.toggleDraftFormat('text')}
                    className={`min-h-[44px] px-3.5 rounded-xl font-playful text-xs font-semibold transition-none cursor-pointer ${
                      engine.draft.format === 'text'
                        ? 'bg-cream-card text-ink-black shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Text entry
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.toggleDraftFormat('voice')}
                    className={`min-h-[44px] px-3.5 rounded-xl font-playful text-xs font-semibold transition-none cursor-pointer ${
                      engine.draft.format === 'voice'
                        ? 'bg-cream-card text-ink-black shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Voice memory
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                value={engine.draft.transcript}
                onChange={(e) => engine.updateDraftTranscript(e.target.value)}
                placeholder="Write or adjust what happened..."
                className="ruled-paper w-full rounded-2xl border border-outline-variant bg-surface-lowest px-4 py-2 font-friendly text-base text-ink-black focus:outline-none focus:border-meadow-green resize-none"
              />

              {/* Optional Milestone Link */}
              <div className="flex items-center gap-2 flex-wrap">
                <label htmlFor="draft-milestone-select" className="font-playful text-xs font-bold text-on-surface-variant">
                  Linked quest:
                </label>
                <select
                  id="draft-milestone-select"
                  value={engine.draft.milestoneId ?? ''}
                  onChange={(e) => engine.updateDraftMilestone(e.target.value || undefined)}
                  className="flex-1 min-w-[200px] min-h-[44px] rounded-xl border border-outline-variant bg-surface-lowest px-3 font-friendly text-base sm:text-xs font-semibold text-ink-black focus:outline-none focus:border-meadow-green"
                >
                  <option value="">General daily moment (no quest)</option>
                  {MILESTONE_CATALOG.map((q) => (
                    <option key={q.id} value={q.id}>
                      Quest {q.code}: {q.title} ({q.avgWindowLabel})
                    </option>
                  ))}
                </select>
              </div>

              {/* Audio Clip Preview (ONLY when format === 'voice') */}
              {engine.draft.format === 'voice' && engine.draft.audioBlob && (
                <VoiceClipPreview blob={engine.draft.audioBlob} />
              )}

              {/* Dedicated Voice Memory Recorder */}
              {engine.voiceRecorderOpen && (
                <div className="rounded-xl bg-meadow-light/70 border border-meadow-green/30 p-3 flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-friendly text-xs font-semibold text-ink-black">
                    {engine.isRecordingVoiceMemory
                      ? 'Recording voice memory… tap Stop when finished.'
                      : 'Capture a voice clip to play later in your Passport pocket radio.'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={engine.isRecordingVoiceMemory ? engine.stopVoiceMemoryRecording : () => void engine.startVoiceMemoryRecording()}
                      className={`min-h-[44px] px-4 rounded-xl font-playful text-xs font-bold text-[#FFFDF8] inline-flex items-center gap-1.5 cursor-pointer ${
                        engine.isRecordingVoiceMemory ? 'bg-coral-joy' : 'bg-meadow-green'
                      }`}
                    >
                      {engine.isRecordingVoiceMemory ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-3.5 h-3.5" />}
                      <span>{engine.isRecordingVoiceMemory ? 'Stop' : 'Record'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => engine.setVoiceRecorderOpen(false)}
                      aria-label="Close voice recorder"
                      className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-on-surface-variant cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Attached Media Thumbnails (0–3 enforced) */}
              {engine.draft.mediaBlobs.length > 0 && (
                <div className="flex items-center gap-2.5 overflow-x-auto touch-pan-y pb-1">
                  {engine.draft.mediaBlobs.map((blob, idx) => (
                    <MediaThumb
                      key={`${idx}-${blob.size}-${blob.type}`}
                      blob={blob}
                      kind={engine.draft!.mediaTypes[idx] ?? 'image'}
                      onRemove={() => engine.removeMediaAt(idx)}
                    />
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-outline-variant">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => galleryRef.current?.click()}
                    disabled={engine.draft.mediaBlobs.length >= MAX_MEDIA_ITEMS}
                    className="min-h-[44px] px-3.5 rounded-xl bg-surface-low border border-outline-variant font-playful text-xs font-semibold text-ink-black inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraPhotoRef.current?.click()}
                    disabled={engine.draft.mediaBlobs.length >= MAX_MEDIA_ITEMS}
                    className="min-h-[44px] px-3.5 rounded-xl bg-surface-low border border-outline-variant font-playful text-xs font-semibold text-ink-black inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Camera</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={engine.discardDraft}
                    className="min-h-[44px] px-3.5 rounded-xl font-playful text-xs font-semibold text-on-surface-variant hover:text-coral-joy inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Discard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void engine.commitDraftWithStatus()}
                    className="min-h-[44px] px-5 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Save Entry</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Accessible Text Command Fallback Bar */}
          <section className="rounded-2xl bg-cream-card/84 backdrop-blur-md border border-outline-variant/80 p-4 flex flex-col gap-3 shadow-md">
            <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder='Type a command or moment (e.g. "Record in text format: Raju said Amma")'
                aria-label="Command or memory input"
                className="flex-1 min-w-0 min-h-[46px] rounded-xl border border-outline-variant bg-surface-lowest px-3.5 font-friendly text-base sm:text-sm text-ink-black placeholder:text-on-surface-variant/60 focus:outline-none focus:border-meadow-green"
              />
              <button
                type="submit"
                disabled={isBusy || !textInput.trim()}
                className="min-h-[46px] px-4 rounded-xl bg-ink-black text-on-ink-black font-playful text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-friendly text-on-surface-variant">
              <span className="font-semibold">Try:</span>
              {examples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => void engine.submitTextCommand(ex)}
                  className="underline decoration-outline-variant underline-offset-2 hover:text-ink-black text-left cursor-pointer"
                >
                  {ex}
                </button>
              ))}
            </div>
          </section>

          {engine.voiceState === 'SAVED' && (
            <div className="animate-pop-in rounded-2xl bg-cream-card border border-meadow-green/40 p-4 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <img
                  src="/src/assets/images/celebration_fox_trophy_1798099824615.jpg"
                  alt="Celebration illustration"
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-outline-variant"
                />
                <p className="font-playful text-sm font-bold text-ink-black">
                  Memory tucked into your passport!
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setScreen('passport')}
                  className="min-h-[44px] px-4 rounded-xl bg-sun-gold-light border border-sun-gold font-playful text-xs font-bold text-on-sun-gold cursor-pointer"
                >
                  Open Yearly Passport
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('quests')}
                  className="min-h-[44px] px-4 rounded-xl bg-surface-low border border-outline-variant font-playful text-xs font-bold text-ink-black cursor-pointer"
                >
                  View Quest Map
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
