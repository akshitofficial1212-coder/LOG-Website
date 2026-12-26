import { BUILD_STAMP } from '../lib/buildInfo';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  FolderOpen,
  History,
  ImagePlus,
  Mic,
  Plus,
  Share2,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useLog } from '../context/LogContext';
import { MILESTONE_CATALOG } from '../data/milestones';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { APP_IMAGES } from '../lib/images';
import { getDocumentScanErrorCopy, parseDocumentWithSarvam } from '../lib/sarvam';
import { shareMemoryWithFamily } from '../lib/shareMoment';
import { clearJayaActivityLog, loadJayaActivityLog } from '../lib/storage';
import type { JayaActivityEntry, MediaKind } from '../types/log';
import { MAX_MEDIA_ITEMS } from '../types/log';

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
    pendingQuestLog,
    clearPendingQuestLog,
    setScreen,
    setJayaListening,
    pendingVoiceTrigger,
    consumeVoiceTrigger,
    triggerPhotoPicker,
    triggerCamera,
    gallerySupported,
    galleryConnected,
    galleryPermissionState,
    galleryFolderName,
    galleryBlockedInIframe,
    galleryVaultCount,
    connectGallery,
    resumeGalleryPrompt,
    approvePhotosOnce,
    clearVault,
    pushToast,
    sarvamConfigured,
    sarvamStatusChecked,
    jayaEngine: engine,
  } = useLog();

  const [draftDetailsOpen, setDraftDetailsOpen] = useState(false);
  const [docScanBusy, setDocScanBusy] = useState(false);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  // Document AI (Sarvam Vision): a photo of a vaccination card, growth chart or
  // discharge slip is parsed to text and dropped into the note.
  const handleDocumentScan = async (file: File | null | undefined) => {
    if (!file || docScanBusy) return;
    setDocScanBusy(true);
    try {
      const result = await parseDocumentWithSarvam(file, profile.languageCode || 'en-IN');
      if (!result.ok) {
        const copy = getDocumentScanErrorCopy(result.error);
        pushToast({
          title: copy.title,
          subtitle: copy.subtitle,
          tone: 'coral',
        });
        return;
      }
      if (engine.draft) {
        const existing = engine.draft.transcript.trim();
        engine.updateDraftTranscript(existing ? `${existing}\n${result.text}` : result.text);
        pushToast({ title: 'Document read', subtitle: 'The text is in your note — check it, then save.', tone: 'meadow' });
      } else {
        const submitted = await engine.submitTextCommand(result.text);
        if (submitted) {
          pushToast({ title: 'Document read', subtitle: 'The text is in your note — check it, then save.', tone: 'meadow' });
        } else {
          pushToast({
            title: 'Document read, waiting for Jaya',
            subtitle: 'Jaya is busy right now. Try scanning again in a moment.',
            tone: 'gold',
          });
        }
      }
    } finally {
      setDocScanBusy(false);
      if (docInputRef.current) docInputRef.current.value = '';
    }
  };

  const {
    primeDraftForMilestone,
    voiceState,
    startUtteranceCapture,
    finishUtteranceRecording,
  } = engine;

  useEffect(() => {
    if (pendingQuestLog) {
      primeDraftForMilestone(pendingQuestLog.questId, pendingQuestLog.title);
      clearPendingQuestLog();
    }
  }, [clearPendingQuestLog, pendingQuestLog, primeDraftForMilestone]);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyTab, setHistoryTab] = useState<'chats' | 'activity'>('chats');
  const [activityLog, setActivityLog] = useState<JayaActivityEntry[]>(() => loadJayaActivityLog());
  const historyDialogRef = useDialogFocus<HTMLElement>(historyOpen, () => setHistoryOpen(false));

  useEffect(() => {
    const syncActivity = () => setActivityLog(loadJayaActivityLog());
    syncActivity();
    window.addEventListener('log-jaya-activity-updated', syncActivity);
    return () => window.removeEventListener('log-jaya-activity-updated', syncActivity);
  }, [historyOpen]);

  const isListening = voiceState === 'GREETED_LISTENING';
  const isBusy = voiceState === 'TRANSCRIBING' || voiceState === 'THINKING';
  const isSavingDraft = engine.isSavingDraft;
  const childNameTrimmed = profile.childName.trim();
  const tryExampleText = childNameTrimmed
    ? `${childNameTrimmed} took their first step today at the park`
    : '';
  const isJayaAwake =
    isListening ||
    voiceState === 'TRANSCRIBING' ||
    (voiceState === 'THINKING' && engine.activeInputMode === 'voice') ||
    engine.isSpeaking;

  useEffect(() => {
    setJayaListening(isJayaAwake);
    return () => setJayaListening(false);
  }, [isJayaAwake, setJayaListening]);

  useEffect(() => {
    if (!pendingVoiceTrigger) return;
    consumeVoiceTrigger();
    if (voiceState === 'GREETED_LISTENING') {
      finishUtteranceRecording();
    } else if (voiceState !== 'TRANSCRIBING' && voiceState !== 'THINKING') {
      void startUtteranceCapture(true);
    }
  }, [
    pendingVoiceTrigger,
    consumeVoiceTrigger,
    voiceState,
    finishUtteranceRecording,
    startUtteranceCapture,
  ]);

  return (
    <div className="flex-1 flex flex-col min-h-0">

      {/* Open space showcasing the full-screen animated cartoon scene + History trigger */}
      <header className="px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-1">
        <div className="max-w-5xl mx-auto flex items-center justify-end gap-2 min-h-[3.5rem] sm:min-h-[4rem]">
          <button
            type="button"
            onClick={() => {
              resumeGalleryPrompt();
              setHistoryOpen(true);
            }}
            aria-label="Open chat history"
            className="min-w-[44px] min-h-[44px] px-3 rounded-2xl bg-cream-card/86 surface-frosted border border-outline-variant/80 text-ink-black shadow-sm inline-flex items-center justify-center gap-1.5 hover:opacity-95 cursor-pointer shrink-0"
          >
            <History className="w-5 h-5" />
            {engine.chatHistory.length > 0 && (
              <span className="font-playful text-xs font-bold tabular-nums text-meadow-green">
                {engine.chatHistory.length}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-end px-4 sm:px-8 py-4 pb-[calc(10rem+env(safe-area-inset-bottom))] lg:pb-10">
        <div className="w-full max-w-5xl mx-auto flex-1 flex flex-col justify-end gap-4">

          {/* Anti-Absurdity Verification Gate */}
          {engine.draft?.verificationIssue && (
            <section
              aria-label="Milestone verification check"
              className="animate-pop-in rounded-2xl bg-cream-card/94 surface-frosted border border-sun-gold/55 border-l-4 border-l-sun-gold p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-sm"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-on-sun-gold shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h2 className="font-playful text-sm font-bold text-ink-black">
                    {engine.draft.verificationIssue.headline}
                  </h2>
                  <p className="font-friendly text-xs sm:text-sm text-on-surface-variant mt-0.5 leading-relaxed">
                    {engine.draft.verificationIssue.question}
                  </p>
                  <p className="font-friendly text-[11px] text-on-surface-variant/80 mt-0.5">
                    {engine.draft.verificationIssue.detail}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {engine.draft.verificationIssue.suggestedCorrection && (
                  <button
                    type="button"
                    onClick={engine.applySuggestedCorrection}
                    className="min-h-[36px] px-3 rounded-lg bg-meadow-green/90 text-on-meadow-green font-playful text-xs font-semibold hover:opacity-95 cursor-pointer"
                  >
                    Use suggested fix
                  </button>
                )}
                <button
                  type="button"
                  onClick={engine.dismissVerificationToEdit}
                  className="min-h-[36px] px-3 rounded-lg bg-surface-low border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black hover:bg-surface-container cursor-pointer"
                >
                  Edit details
                </button>
                <button
                  type="button"
                  disabled={isSavingDraft}
                  onClick={() => void engine.commitDraftWithStatus('overridden')}
                  className="min-h-[36px] px-3 rounded-lg bg-surface-low border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black hover:bg-surface-container disabled:opacity-50 cursor-pointer"
                >
                  Save as Early Bloomer
                </button>
                <button
                  type="button"
                  disabled={isSavingDraft}
                  onClick={() => void engine.commitDraftWithStatus('unverified_note')}
                  className="min-h-[36px] px-3 rounded-lg bg-surface-low border border-outline-variant/80 font-friendly text-xs font-semibold text-on-surface-variant hover:text-ink-black hover:bg-surface-container disabled:opacity-50 cursor-pointer"
                >
                  Save as Family Note
                </button>
              </div>
            </section>
          )}

          {/* Progressive-Disclosure Draft Memory Card */}
          {engine.draft && (
            <section className="animate-pop-in rounded-2xl bg-cream-card/90 backdrop-blur-md border border-outline-variant/75 p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
                  <span className="font-playful text-sm font-bold text-ink-black">Draft Memory</span>
                  <span className="px-2 py-0.5 rounded-md bg-surface-low border border-outline-variant/70 font-friendly text-[11px] font-semibold text-ink-black">
                    {engine.draft.format === 'voice' ? 'Voice' : 'Text'}
                  </span>
                  <span className="tabular-nums text-[11px]">
                    ({engine.draft.mediaBlobs.length}/{MAX_MEDIA_ITEMS} media)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setDraftDetailsOpen((prev) => !prev)}
                  aria-expanded={draftDetailsOpen}
                  className="min-h-[30px] px-2.5 rounded-lg bg-surface-low/90 border border-outline-variant/70 font-friendly text-xs font-semibold text-on-surface-variant hover:text-ink-black inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{draftDetailsOpen ? 'Less' : 'Details'}</span>
                  {draftDetailsOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <textarea
                rows={2}
                value={engine.draft.transcript}
                onChange={(e) => engine.updateDraftTranscript(e.target.value)}
                placeholder="Write or adjust what happened..."
                className="ruled-paper w-full rounded-xl border border-outline-variant/85 bg-surface-lowest px-3.5 py-2 font-friendly text-sm sm:text-base text-ink-black focus:outline-none focus:border-meadow-green resize-none"
              />

              {/* Audio Clip Preview (ONLY when format === 'voice') */}
              {engine.draft.format === 'voice' && engine.draft.audioBlob && (
                <VoiceClipPreview blob={engine.draft.audioBlob} />
              )}

              {/* Dedicated Voice Memory Recorder */}
              {engine.voiceRecorderOpen && (
                <div className="rounded-xl bg-meadow-light/55 border border-meadow-green/25 px-3 py-2.5 flex items-center justify-between gap-2.5 flex-wrap">
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      {engine.isRecordingVoiceMemory && (
                        <span
                          className="w-2 h-2 rounded-full bg-coral-joy animate-pulse shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-friendly text-xs font-semibold text-ink-black">
                        {engine.isRecordingVoiceMemory
                          ? `Recording (${Math.floor(engine.recordingElapsedSec / 60)}:${String(
                              engine.recordingElapsedSec % 60,
                            ).padStart(2, '0')} / 0:45)… pause or say "stop recording"`
                          : 'Capture a voice clip to keep with this moment.'}
                      </span>
                    </div>
                    {engine.isRecordingVoiceMemory && (
                      <div className="w-full max-w-[180px] h-1.5 rounded-full bg-cream-card/80 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-meadow-green transition-[width] duration-75"
                          style={{ width: `${Math.max(10, Math.round(engine.micLevel * 100))}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={engine.isRecordingVoiceMemory ? engine.stopVoiceMemoryRecording : () => void engine.startVoiceMemoryRecording()}
                      className={`min-h-[36px] px-3 rounded-lg font-playful text-xs font-semibold text-[#FFFDF8] inline-flex items-center gap-1.5 cursor-pointer ${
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
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-on-surface-variant cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Attached Media Thumbnails (0–3 enforced) */}
              {engine.draft.mediaBlobs.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto touch-pan-y pb-1">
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

              {/* Collapsible Secondary Controls (Format toggle, Camera, Quest selector) */}
              {draftDetailsOpen && (
                <div className="rounded-xl bg-surface-low/65 border border-outline-variant/60 p-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-surface-low border border-outline-variant/60">
                      <button
                        type="button"
                        onClick={() => engine.toggleDraftFormat('text')}
                        className={`min-h-[30px] px-2.5 rounded-md font-friendly text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                          engine.draft.format === 'text'
                            ? 'bg-cream-card text-ink-black shadow-xs'
                            : 'text-on-surface-variant hover:text-ink-black'
                        }`}
                      >
                        Text entry
                      </button>
                      <button
                        type="button"
                        onClick={() => engine.toggleDraftFormat('voice')}
                        className={`min-h-[30px] px-2.5 rounded-md font-friendly text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                          engine.draft.format === 'voice'
                            ? 'bg-cream-card text-ink-black shadow-xs'
                            : 'text-on-surface-variant hover:text-ink-black'
                        }`}
                      >
                        Voice memory
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        engine.notifyMediaPickerCancelled();
                        triggerCamera('photo');
                      }}
                      disabled={engine.draft.mediaBlobs.length >= MAX_MEDIA_ITEMS}
                      className="min-h-[32px] px-3 rounded-lg bg-cream-card border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black inline-flex items-center gap-1.5 hover:bg-surface-container disabled:opacity-45 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Camera</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <label htmlFor="draft-milestone-select" className="font-playful text-xs font-semibold text-on-surface-variant">
                      Quest:
                    </label>
                    <select
                      id="draft-milestone-select"
                      value={engine.draft.milestoneId ?? ''}
                      onChange={(e) => engine.updateDraftMilestone(e.target.value || undefined)}
                      className="flex-1 min-w-[180px] min-h-[34px] rounded-lg border border-outline-variant/85 bg-surface-lowest px-2.5 font-friendly text-xs font-semibold text-ink-black focus:outline-none focus:border-meadow-green"
                    >
                      <option value="">General daily moment (no quest)</option>
                      {MILESTONE_CATALOG.map((q) => (
                        <option key={q.id} value={q.id}>
                          Quest {q.code}: {q.title} ({q.avgWindowLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-outline-variant/60">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      engine.notifyMediaPickerCancelled();
                      triggerPhotoPicker();
                    }}
                    disabled={engine.draft.mediaBlobs.length >= MAX_MEDIA_ITEMS}
                    className="min-h-[36px] px-3 rounded-lg bg-surface-low/90 border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black inline-flex items-center gap-1.5 hover:bg-surface-container disabled:opacity-45 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Add Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => docInputRef.current?.click()}
                    disabled={docScanBusy || isBusy}
                    title={isBusy ? 'Wait for Jaya to finish before scanning a document' : undefined}
                    className="min-h-[36px] px-3 rounded-lg bg-surface-low/90 border border-outline-variant/80 font-friendly text-xs font-semibold text-ink-black inline-flex items-center gap-1.5 hover:bg-surface-container disabled:opacity-45 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{docScanBusy ? 'Reading…' : isBusy ? 'Jaya busy…' : 'Scan document'}</span>
                  </button>
                  <input
                    ref={docInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => void handleDocumentScan(e.target.files?.[0])}
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={engine.discardDraft}
                    disabled={isSavingDraft}
                    className="min-h-[36px] px-2.5 rounded-lg font-friendly text-xs font-semibold text-on-surface-variant hover:text-coral-joy inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Discard</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSavingDraft}
                    onClick={() => void engine.commitDraftWithStatus()}
                    className="min-h-[36px] px-4 rounded-lg bg-meadow-green text-on-meadow-green font-playful text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-60 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isSavingDraft ? 'Saving…' : 'Save'}</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Direct 1-tap photo/camera picker bar (visible with or without an active draft) */}
          {(engine.photoPickerSuggested || engine.cameraPickerSuggested) &&
            (engine.draft?.mediaBlobs.length ?? 0) < MAX_MEDIA_ITEMS && (
              <section
                aria-label="Device media picker"
                className="animate-pop-in rounded-2xl bg-cream-card/94 surface-frosted border border-meadow-green/40 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap shadow-sm"
              >
                <span className="font-friendly text-xs sm:text-sm font-medium text-ink-black">
                  {engine.cameraPickerSuggested
                    ? `Tap to open your camera for a ${engine.cameraPickerSuggested}:`
                    : engine.galleryFallbackReason === 'manual'
                      ? `Pick up to ${MAX_MEDIA_ITEMS - (engine.draft?.mediaBlobs.length ?? 0)} photo${
                          MAX_MEDIA_ITEMS - (engine.draft?.mediaBlobs.length ?? 0) === 1 ? '' : 's'
                        } from your device:`
                      : 'Approve your photos once on PC or phone so Jaya can attach them hands-free with zero repeat prompts:'}
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {engine.cameraPickerSuggested ? (
                    <button
                      type="button"
                      onClick={() => {
                        const kind = engine.cameraPickerSuggested ?? 'photo';
                        engine.clearCameraPickerSuggestion();
                        triggerCamera(kind);
                      }}
                      className="min-h-[36px] px-3.5 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{engine.cameraPickerSuggested === 'video' ? 'Record Video' : 'Open Camera'}</span>
                    </button>
                  ) : (
                    <>
                      {engine.galleryFallbackReason !== 'manual' && (
                        <button
                          type="button"
                          onClick={() => void approvePhotosOnce({ attachIfReady: true })}
                          className="min-h-[36px] px-3.5 rounded-xl bg-meadow-green text-on-meadow-green font-playful text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Allow Photos Once</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          engine.clearPhotoPickerSuggestion();
                          triggerPhotoPicker();
                        }}
                        className={`min-h-[36px] px-3.5 rounded-xl font-playful text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                          engine.galleryFallbackReason === 'manual'
                            ? 'bg-meadow-green text-on-meadow-green'
                            : 'bg-surface-low border border-outline-variant text-ink-black hover:bg-surface-container'
                        }`}
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Choose Once</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      engine.clearPhotoPickerSuggestion();
                      engine.clearCameraPickerSuggestion();
                      engine.notifyMediaPickerCancelled();
                    }}
                    aria-label="Dismiss media picker hint"
                    className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-on-surface-variant hover:text-ink-black cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </section>
            )}

          {/* Voice-Only Command Dock */}
          <section
            aria-label="Voice command bar"
            className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-0 right-0 z-30 lg:static lg:z-auto rounded-t-2xl rounded-b-none lg:rounded-2xl bg-cream-card/92 surface-frosted border border-b-0 lg:border-b border-outline-variant/75 px-3.5 pt-3 pb-2.5 sm:px-4 sm:py-3.5 flex flex-col gap-2 shadow-[0_-8px_22px_rgba(28,27,25,0.09)] lg:shadow-md"
          >
            <div className="flex items-center justify-between gap-3 text-xs sm:text-sm font-friendly font-semibold text-meadow-green px-0.5 min-h-[1.75rem]">
              <span
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="min-w-0 leading-snug"
              >
                {engine.caption ||
                  (isListening
                    ? 'Listening… tap Stop when finished.'
                    : isBusy && engine.activeInputMode === 'voice'
                      ? 'Thinking…'
                      : engine.handsFreeEnabled
                        ? 'Say "Hey Jaya" or tap the mic to speak.'
                        : 'Tap the mic to speak with Jaya.')}
              </span>
              {isListening && (
                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-16 h-1.5 rounded-full bg-surface-container overflow-hidden" aria-label="Microphone level">
                    <div
                      className="h-full rounded-full bg-coral-joy transition-[width] duration-75"
                      style={{ width: `${Math.max(12, Math.round(engine.micLevel * 100))}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={finishUtteranceRecording}
                    className="min-h-[28px] min-w-[44px] px-2.5 py-1 rounded-lg bg-coral-joy text-[#FFFDF8] font-friendly text-[11px] font-bold inline-flex items-center justify-center cursor-pointer"
                  >
                    Stop
                  </button>
                </div>
              )}
              {engine.isSpeaking && !isListening && (
                <button
                  type="button"
                  onClick={engine.interruptSpeaking}
                  className="min-h-[28px] min-w-[64px] px-2.5 py-1 rounded-lg bg-meadow-green text-[#FFFDF8] font-friendly text-[11px] font-bold inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  Interrupt
                </button>
              )}
            </div>

            {!engine.draft && !isListening && !isBusy && tryExampleText && (
              <div className="flex items-center gap-1.5 flex-wrap px-0.5">
                <button
                  type="button"
                  onClick={() => void engine.submitTextCommand(tryExampleText)}
                  className="px-2.5 py-1 rounded-full bg-surface-low/90 hover:bg-surface-container border border-outline-variant/80 font-friendly text-[11px] font-semibold text-ink-black/80 transition-colors cursor-pointer"
                >
                  Try: &ldquo;{tryExampleText}&rdquo;
                </button>
              </div>
            )}

            {/* Why the last call failed, which voice spoke, and whether Sarvam is configured. */}
            <div className="flex items-center justify-between gap-2 text-[10.5px] leading-tight font-friendly text-ink-black/55 px-0.5">
              <span className="min-w-0 truncate">
                {engine.lastSarvamError ? (
                  <span className="text-coral-joy font-semibold">{engine.lastSarvamError.message}</span>
                ) : sarvamStatusChecked && !sarvamConfigured ? (
                  <span className="text-on-sun-gold font-semibold">
                    Sarvam AI not configured — using browser fallbacks
                  </span>
                ) : engine.voiceSource === 'sarvam' ? (
                  'Sarvam voice'
                ) : engine.voiceSource === 'device' ? (
                  'Device voice (Sarvam voice unavailable)'
                ) : (
                  ''
                )}
              </span>
              <span className="flex items-center gap-2 shrink-0">
                {engine.lastSarvamError && (
                  <button
                    type="button"
                    onClick={engine.clearLastSarvamError}
                    className="underline cursor-pointer"
                  >
                    dismiss
                  </button>
                )}
              </span>
            </div>

            {/* Desktop centered voice button (on mobile this sits in the middle of the merged nav bar directly below) */}
            <div className="hidden lg:flex items-center justify-between gap-3 pt-1">
              <span className="font-friendly text-[11px] font-medium text-on-surface-variant/70">
                Powered by Sarvam AI
              </span>
              <button
                type="button"
                onClick={() =>
                  isListening ? finishUtteranceRecording() : void startUtteranceCapture(true)
                }
                disabled={isBusy}
                aria-label={isListening ? 'Finish speaking with Jaya' : 'Speak with Jaya'}
                className={`w-12 h-12 rounded-full overflow-hidden bg-white shadow-sm flex items-center justify-center shrink-0 cursor-pointer transition-transform duration-150 disabled:opacity-60 ${
                  isListening
                    ? 'ring-2 ring-coral-joy scale-105'
                    : 'ring-1 ring-outline-variant hover:scale-105'
                }`}
              >
                <img
                  src="/assets/icons/voice-capture.png"
                  alt="Voice mode"
                  className="w-full h-full object-cover scale-[1.38] pointer-events-none select-none"
                />
              </button>
              <span className="font-friendly text-[11px] font-medium text-on-surface-variant/70">
                Saved on this device
              </span>
            </div>
          </section>

          {engine.voiceState === 'SAVED' && (
            <div className="animate-pop-in rounded-2xl bg-cream-card border border-meadow-green/40 p-4 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <img
                  src={APP_IMAGES.celebrationFox.src}
                  width={APP_IMAGES.celebrationFox.width}
                  height={APP_IMAGES.celebrationFox.height}
                  alt="Celebration illustration"
                  loading="lazy"
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-outline-variant"
                />
                <p className="font-playful text-sm font-bold text-ink-black">
                  Memory tucked into your passport!
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {engine.lastSavedEntry && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!engine.lastSavedEntry) return;
                      void shareMemoryWithFamily(engine.lastSavedEntry, profile).then((res) => {
                        if (res.method === 'copied') {
                          pushToast({
                            title: 'Copied keepsake note',
                            subtitle: 'Ready to paste in WhatsApp or Messages.',
                            tone: 'meadow',
                          });
                        } else if (res.method === 'shared') {
                          pushToast({
                            title: 'Shared with family',
                            tone: 'meadow',
                          });
                        }
                      });
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-meadow-light border border-meadow-green/40 font-playful text-xs font-bold text-meadow-green inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share with Family</span>
                  </button>
                )}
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

      {/* Saved Chat History Side Pane */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#171513]/36 dark:bg-black/55 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-label="Chat history"
          onClick={() => setHistoryOpen(false)}
        >
          <aside
            ref={historyDialogRef}
            onClick={(e) => e.stopPropagation()}
            className="history-drawer animate-sheet-enter w-[21.5rem] sm:w-[24.5rem] max-w-[90vw] h-full bg-[var(--hd-surface)] text-[var(--hd-ink)] border-l border-[var(--hd-rule)] shadow-[var(--hd-shadow)] flex flex-col focus:outline-none"
          >
            {/* Header */}
            <div className="px-5 py-4 pt-[max(1rem,env(safe-area-inset-top))] bg-[var(--hd-header)] border-b border-[var(--hd-rule)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-[var(--hd-pine-soft)] text-[var(--hd-pine)] ring-1 ring-inset ring-[var(--hd-pine-ring)] flex items-center justify-center shrink-0">
                  <History className="w-[18px] h-[18px]" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <h2 className="font-storybook text-[19px] font-semibold tracking-[-0.02em] text-[var(--hd-ink)] leading-tight truncate">
                    Chat History
                  </h2>
                  <p className="font-friendly text-[12px] text-[var(--hd-ink-muted)] mt-0.5 truncate">
                    Stored privately on this device
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    engine.startNewChat();
                    setHistoryOpen(false);
                  }}
                  className="min-h-[40px] px-4 rounded-lg bg-[var(--hd-btn-bg)] hover:bg-[var(--hd-btn-hover)] text-[var(--hd-btn-ink)] font-playful text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_1px_2px_rgba(20,24,20,0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--hd-header)]"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
                  <span>New</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close chat history"
                  className="min-w-[40px] min-h-[40px] rounded-lg border border-[var(--hd-rule)] bg-transparent hover:bg-[var(--hd-well)] text-[var(--hd-ink-soft)] hover:text-[var(--hd-ink)] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)]"
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            </div>

            {/* Hands-Free Controls (Compact Secondary Utility Group) */}
            <div className="px-4 py-2.5 border-b border-[var(--hd-rule)] bg-[var(--hd-surface)] flex flex-col gap-1.5">
              <p className="px-0.5 font-playful text-[11px] font-semibold text-[var(--hd-ink-muted)] tracking-[0.01em]">
                Hands-free controls
              </p>
              <div className="rounded-xl border border-[var(--hd-rule)] bg-[var(--hd-card)] overflow-hidden divide-y divide-[var(--hd-rule-soft)]">
                <button
                  type="button"
                  onClick={() => void engine.toggleHandsFree()}
                  className={`w-full min-h-[40px] px-3 py-1.5 flex items-center gap-2.5 font-playful text-[12.5px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--hd-pine)] ${
                    engine.handsFreeEnabled
                      ? 'bg-[var(--hd-pine-soft)] text-[var(--hd-pine)]'
                      : 'bg-transparent text-[var(--hd-ink)] hover:bg-[var(--hd-card-hover)]'
                  }`}
                  title={
                    engine.handsFreeEnabled
                      ? 'Hands-free wake-up ("Hey Jaya") is ON'
                      : 'Turn on automatic voice wake-up ("Hey Jaya")'
                  }
                >
                  <span
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                      engine.handsFreeEnabled
                        ? 'bg-[var(--hd-card)] text-[var(--hd-pine)] ring-1 ring-inset ring-[var(--hd-pine-ring)]'
                        : 'bg-[var(--hd-well)] text-[var(--hd-ink-soft)]'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" strokeWidth={2} />
                  </span>
                  <span className="flex-1 text-left truncate">
                    {engine.handsFreeEnabled ? 'Jaya voice wake' : 'Voice wake'}
                  </span>
                  <span
                    className={`font-friendly text-[11.5px] font-medium whitespace-nowrap shrink-0 ${
                      engine.handsFreeEnabled
                        ? 'text-[var(--hd-pine)]'
                        : 'text-[var(--hd-ink-muted)]'
                    }`}
                  >
                    {engine.handsFreeEnabled ? 'Listening' : 'Off'}
                  </span>
                </button>

                <div className="flex items-stretch">
                  <button
                    type="button"
                    onClick={() => void approvePhotosOnce()}
                    className={`flex-1 min-w-0 min-h-[40px] px-3 py-1.5 flex items-center gap-2.5 font-playful text-[12.5px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--hd-pine)] ${
                      galleryVaultCount > 0
                        ? 'bg-transparent text-[var(--hd-ink)] hover:bg-[var(--hd-card-hover)]'
                        : 'bg-[var(--hd-ochre-soft)] text-[var(--hd-ochre-ink)] hover:brightness-[0.98]'
                    }`}
                    title="One-time photo approval for PC and phone—saves copies privately on this device with no repeat prompts"
                  >
                    <span
                      className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                        galleryVaultCount > 0
                          ? 'bg-[var(--hd-pine-soft)] text-[var(--hd-pine)] ring-1 ring-inset ring-[var(--hd-pine-ring)]'
                          : 'bg-[var(--hd-card)]/85 text-[var(--hd-ochre-ink)] ring-1 ring-inset ring-[var(--hd-ochre-ring)]'
                      }`}
                    >
                      {galleryVaultCount > 0 ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5" strokeWidth={2} />
                      )}
                    </span>
                    <span className="flex-1 text-left truncate">
                      {galleryVaultCount > 0
                        ? `Saved photos (${galleryVaultCount})`
                        : 'Allow photos once'}
                    </span>
                    <span
                      className={`font-friendly text-[11.5px] font-medium whitespace-nowrap shrink-0 tabular-nums ${
                        galleryVaultCount > 0
                          ? 'text-[var(--hd-pine)]'
                          : 'text-[var(--hd-ochre-ink)]'
                      }`}
                    >
                      {galleryVaultCount > 0 ? 'Add' : 'Set up'}
                    </span>
                  </button>
                  {galleryVaultCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void clearVault()}
                      aria-label="Clear saved photos vault"
                      title="Clear saved photos vault (keeps your journal entries)"
                      className="min-w-[40px] min-h-[40px] border-l border-[var(--hd-rule-soft)] text-[var(--hd-ink-muted)] hover:text-[var(--hd-danger)] hover:bg-[var(--hd-danger-soft)] flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--hd-danger)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                    </button>
                  )}
                </div>

                {gallerySupported && !galleryBlockedInIframe && galleryVaultCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void connectGallery()}
                    className="w-full min-h-[40px] px-3 py-1.5 flex items-center gap-2.5 font-playful text-[12.5px] font-semibold bg-transparent text-[var(--hd-ink)] hover:bg-[var(--hd-card-hover)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--hd-pine)]"
                    title={
                      galleryPermissionState === 'prompt'
                        ? 'Allow this folder again to resume automatic photo sync'
                        : 'Photos sync automatically while this folder is allowed'
                    }
                  >
                    <span
                      className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                        galleryConnected
                          ? 'bg-[var(--hd-pine-soft)] text-[var(--hd-pine)] ring-1 ring-inset ring-[var(--hd-pine-ring)]'
                          : 'bg-[var(--hd-well)] text-[var(--hd-ink-soft)]'
                      }`}
                    >
                      <FolderOpen className="w-3.5 h-3.5" strokeWidth={2} />
                    </span>
                    <span className="flex-1 text-left truncate">
                      {galleryConnected || galleryPermissionState === 'prompt'
                        ? `PC folder · ${galleryFolderName || 'Photos'}`
                        : 'Refresh from PC folder'}
                    </span>
                    <span className="font-friendly text-[11.5px] font-medium text-[var(--hd-ink-muted)] whitespace-nowrap shrink-0">
                      {galleryConnected
                        ? 'Auto'
                        : galleryPermissionState === 'prompt'
                          ? 'Auto after allow'
                          : 'Sync'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Segmented Tab Switcher (Compact) */}
            <div className="px-4 py-2 bg-[var(--hd-surface)] border-b border-[var(--hd-rule-soft)]">
              <div
                role="tablist"
                aria-label="History views"
                className="p-0.5 rounded-lg bg-[var(--hd-well)] border border-[var(--hd-rule-soft)] grid grid-cols-2 gap-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyTab === 'chats'}
                  onClick={() => setHistoryTab('chats')}
                  className={`min-h-[32px] px-2.5 rounded-[6px] font-playful text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] ${
                    historyTab === 'chats'
                      ? 'bg-[var(--hd-card)] text-[var(--hd-ink)] shadow-[0_1px_2px_rgba(20,20,18,0.08)] ring-1 ring-[var(--hd-rule)]'
                      : 'text-[var(--hd-ink-muted)] hover:text-[var(--hd-ink)]'
                  }`}
                >
                  Chats · {engine.chatHistory.length}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyTab === 'activity'}
                  onClick={() => setHistoryTab('activity')}
                  className={`min-h-[32px] px-2.5 rounded-[6px] font-playful text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] ${
                    historyTab === 'activity'
                      ? 'bg-[var(--hd-card)] text-[var(--hd-ink)] shadow-[0_1px_2px_rgba(20,20,18,0.08)] ring-1 ring-[var(--hd-rule)]'
                      : 'text-[var(--hd-ink-muted)] hover:text-[var(--hd-ink)]'
                  }`}
                >
                  Activity · {activityLog.length}
                </button>
              </div>
            </div>

            {/* Scrollable Ledger Area */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[var(--hd-surface)] flex flex-col gap-2.5">
              {historyTab === 'activity' ? (
                activityLog.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-12 gap-3">
                    <span className="w-11 h-11 rounded-xl bg-[var(--hd-well)] border border-[var(--hd-rule)] text-[var(--hd-ink-muted)] flex items-center justify-center">
                      <History className="w-5 h-5" strokeWidth={1.75} />
                    </span>
                    <div className="flex flex-col gap-1 max-w-[26ch]">
                      <p className="font-storybook text-[16px] font-semibold text-[var(--hd-ink)]">
                        No Jaya actions yet
                      </p>
                      <p className="font-friendly text-[13px] text-[var(--hd-ink-muted)] leading-relaxed">
                        Saves, deletes, discarded drafts, and paused confirmations are logged locally
                        here so you can review what changed.
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between px-0.5 pb-1">
                      <span className="font-friendly text-[12px] text-[var(--hd-ink-muted)] tabular-nums">
                        Latest {activityLog.length} local actions
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          clearJayaActivityLog();
                          setActivityLog([]);
                        }}
                        className="font-playful text-[12px] font-semibold text-[var(--hd-danger)] hover:underline whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-danger)] rounded"
                      >
                        Clear log
                      </button>
                    </div>
                    {activityLog.map((item) => {
                      const stamp = new Date(item.timestamp);
                      const timeLabel = Number.isNaN(stamp.getTime())
                        ? ''
                        : stamp.toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[var(--hd-rule)] bg-[var(--hd-card)] px-3.5 py-3 flex flex-col gap-1"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-playful text-[13px] font-semibold text-[var(--hd-ink)] truncate">
                              {item.action}
                            </span>
                            <span className="font-friendly text-[11px] text-[var(--hd-ink-muted)] whitespace-nowrap shrink-0 tabular-nums">
                              {timeLabel}
                            </span>
                          </div>
                          <p className="font-friendly text-[12.5px] text-[var(--hd-ink-soft)] leading-snug">
                            {item.summary}
                          </p>
                        </div>
                      );
                    })}
                  </>
                )
              ) : engine.chatHistory.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-12 gap-3">
                  <span className="w-11 h-11 rounded-xl bg-[var(--hd-well)] border border-[var(--hd-rule)] text-[var(--hd-ink-muted)] flex items-center justify-center">
                    <History className="w-5 h-5" strokeWidth={1.75} />
                  </span>
                  <div className="flex flex-col gap-1 max-w-[26ch]">
                    <p className="font-storybook text-[16px] font-semibold text-[var(--hd-ink)]">
                      No saved chats yet
                    </p>
                    <p className="font-friendly text-[13px] text-[var(--hd-ink-muted)] leading-relaxed">
                      Text and voice conversations with Jaya are stored automatically on this device
                      so you can revisit them anytime.
                    </p>
                  </div>
                </div>
              ) : (
                engine.chatHistory.map((session) => {
                  const isCurrent = session.id === engine.activeSessionId && engine.turns.length > 0;
                  const lastReply = [...session.turns].reverse().find((t) => t.role === 'assistant')?.text;
                  const stamp = new Date(session.updatedAt);
                  const dateLabel = Number.isNaN(stamp.getTime())
                    ? ''
                    : stamp.toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: 'numeric',
                        minute: '2-digit',
                      });

                  return (
                    <div
                      key={session.id}
                      className={`rounded-xl border px-3.5 py-3 flex items-start gap-2.5 transition-colors ${
                        isCurrent
                          ? 'bg-[var(--hd-pine-soft)] border-[var(--hd-pine-ring)]'
                          : 'bg-[var(--hd-card)] border-[var(--hd-rule)] hover:bg-[var(--hd-card-hover)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          engine.loadChatSession(session);
                          setHistoryOpen(false);
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] rounded-md"
                      >
                        <p className="font-playful text-[13.5px] font-semibold text-[var(--hd-ink)] truncate">
                          {session.title}
                        </p>
                        {lastReply && (
                          <p className="font-friendly text-[12.5px] text-[var(--hd-ink-soft)] line-clamp-2 mt-1 leading-snug">
                            {lastReply}
                          </p>
                        )}
                        <div className="flex items-center gap-1.5 mt-2 text-[11.5px] font-friendly text-[var(--hd-ink-muted)] tabular-nums">
                          <span>{dateLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {session.turns.length} {session.turns.length === 1 ? 'message' : 'messages'}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => engine.removeChatSession(session.id)}
                        aria-label="Delete saved chat"
                        className="min-w-[40px] min-h-[40px] rounded-lg text-[var(--hd-ink-muted)] hover:text-[var(--hd-danger)] hover:bg-[var(--hd-danger-soft)] flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-danger)]"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.9} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
            <p className="px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[var(--hd-header)] border-t border-[var(--hd-rule)] font-friendly text-[11px] text-[var(--hd-ink-muted)] tabular-nums">
              LOG · {BUILD_STAMP}
            </p>
          </aside>
        </div>
      )}
    </div>
  );
};
