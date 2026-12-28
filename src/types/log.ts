import type { MascotKind } from '../lib/mascots';

export type AppScreen = 'splash' | 'profile' | 'quests' | 'capture' | 'passport' | 'family';

export type EntryFormat = 'text' | 'voice';
export type MediaKind = 'image' | 'video';
export type VerificationStatus = 'verified' | 'overridden' | 'unverified_note';
export type ThemeOverride = 'auto' | 'light' | 'dark' | 'starry';

export interface JournalEntry {
  id: string;
  format: EntryFormat;
  transcript: string;
  audioBlob?: Blob; // ONLY populated if format === 'voice'
  mediaBlobs: Blob[]; // 0 to 3 photos/videos (app-enforced max 3)
  mediaTypes: MediaKind[];
  createdAt: string; // ISO date string
  year: number; // derived year for yearly wrapped passport booklets
  milestoneId?: string;
  verificationStatus?: VerificationStatus;
  verificationReason?: string;
  isSample?: boolean;
}

export const CURRENT_CONSENT_POLICY_VERSION = '2026-12-26';

export interface FamilyProfile {
  childName: string;
  dob: string; // YYYY-MM-DD
  fatherName: string;
  motherName: string;
  primaryParentName: string;
  languageCode: string;
  secondParentLanguageCode?: string;
  appStartYear: number;
  hasCompletedProfileSetup: boolean;
  consentAt?: string;
  consentPolicyVersion?: string;
  /** The child's companion, picked on the last onboarding slide. */
  mascotId?: MascotKind;
  /** ISO time the guided walkthrough was finished or skipped. */
  tourDoneAt?: string;
}

export type JayaActivityOutcome = 'done' | 'needs_confirmation' | 'blocked' | 'info';

export interface JayaActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  summary: string;
  outcome: JayaActivityOutcome;
}

export interface SideQuest {
  id: string;
  title: string;
  avgTime: string;
  detail: string;
  toothNumbers?: number[];
}

export interface MilestoneDefinition {
  id: string;
  actNumber: number;
  actTitle: string;
  actRangeLabel: string;
  code: string; // e.g. "2.1", "6.1", "10.2"
  title: string;
  summary: string;
  yearBucket: number; // 1..18+ year bucket
  avgWindowLabel: string;
  avgWindowMonths: [number, number];
  plausibleWindowMonths: [number, number];
  prerequisites: string[];
  sideQuests: SideQuest[];
  upcomingTeaser: string;
  unlockedRewardFact: string;
  guardrailNote: string;
  matchKeywords: string[];
  isDentalQuest?: boolean;
}

export interface ToothDefinition {
  id: string;
  number: number; // 1 to 20 (order of typical eruption)
  arch: 'lower' | 'upper';
  label: string;
  groupLabel: string;
  avgMonths: [number, number];
  questId: string;
  requiresAnyOf?: string[];
  slotIndex: number; // visual ordering left -> right across arch (0..9)
}

export interface MilestoneProgress {
  questId: string;
  achievedAt: string;
  ageAtAchievementMonths: number | null;
  linkedEntryId?: string;
  status: VerificationStatus;
  verificationReason?: string;
  completedSideQuestIds: string[];
  loggedToothIds: string[];
  isCompleted?: boolean;
  isSample?: boolean;
}

export function isMilestoneCompleted(progress?: MilestoneProgress | null): boolean {
  return Boolean(progress && progress.isCompleted !== false);
}

export interface VerificationIssue {
  kind: 'age_window' | 'prerequisite' | 'asr_disambiguation';
  milestoneId?: string;
  headline: string;
  question: string;
  detail: string;
  suggestedCorrection?: string;
}

export type VoiceState =
  | 'IDLE_WAKE_LISTENING'
  | 'GREETED_LISTENING'
  | 'TRANSCRIBING'
  | 'THINKING'
  | 'NEEDS_VERIFICATION'
  | 'AWAITING_CONFIRM_OR_MEDIA'
  | 'SAVED';

export interface DraftEntry {
  format: EntryFormat;
  transcript: string;
  followUpNeeded: boolean;
  audioBlob?: Blob;
  mediaBlobs: Blob[];
  mediaTypes: MediaKind[];
  milestoneId?: string;
  verificationStatus?: VerificationStatus;
  verificationReason?: string;
  verificationIssue?: VerificationIssue | null;
  hasPlaceholderLabel?: boolean;
  createdAt?: string;
}

export interface DialogueTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface ChatSession {
  id: string;
  title: string;
  turns: DialogueTurn[];
  createdAt: string;
  updatedAt: string;
}

export type JayaToolName =
  | 'create_entry'
  | 'save_entry'
  | 'discard_draft'
  | 'delete_entry'
  | 'list_recent_entries'
  | 'navigate_to'
  | 'check_gallery_status'
  | 'scan_and_attach_gallery_photo'
  | 'request_photo_picker'
  | 'request_camera'
  | 'request_voice_recorder';

export interface GalleryStatusSnapshot {
  supported: boolean;
  connected: boolean;
  permissionState: 'granted' | 'prompt' | 'denied' | 'none';
  folderName: string | null;
  blockedInIframe?: boolean;
  vaultCount?: number;
  ready?: boolean;
}

export type ConversationMode = 'fresh_greeting' | 'continuation';

export interface JayaToolCallWire {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export type JayaChatMessage =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: JayaToolCallWire[] }
  | { role: 'tool'; tool_call_id: string; name: string; content: string };

export interface JayaConversationState {
  conversationMode: ConversationMode;
  hasActiveDraft: boolean;
  lastAssistantAction: string;
  recentToolEvents?: string[];
  sessionStateNote?: string;
}

export interface JayaToolCall {
  id?: string;
  name: JayaToolName;
  args: {
    format?: EntryFormat;
    transcript?: string;
    merge_mode?: 'replace' | 'append';
    follow_up_needed?: boolean;
    milestone_id?: string;
    reason?: string;
    media_type?: 'photo' | 'video';
    status?: VerificationStatus;
    target?: 'latest' | 'by_keyword';
    keyword?: string;
    limit?: number;
    screen?: AppScreen;
    pick_latest?: boolean;
    count?: number;
    index?: number;
    indices?: number[];
    order?: 'latest' | 'oldest';
    query?: string;
    auto_start?: boolean;
    confirm?: boolean;
  };
}

export type ToolExecutionResult =
  | {
      ok: true;
      draft: {
        format: EntryFormat;
        transcript: string;
        milestoneId?: string;
        mediaCount: number;
        hasAudioClip?: boolean;
      };
      rejectedMilestoneId?: string;
      suggestedMilestoneId?: string;
    }
  | {
      ok: true;
      attachedCount: number;
      filenames: string[];
      source?: 'folder' | 'vault';
      availableCount?: number;
    }
  | {
      ok: true;
      supported: boolean;
      connected: boolean;
      permissionState: 'granted' | 'prompt' | 'denied' | 'none';
      folderName: string | null;
      blockedInIframe: boolean;
      vaultCount?: number;
      ready?: boolean;
    }
  | {
      ok: false;
      reason:
        | 'not_supported'
        | 'blocked_in_iframe'
        | 'not_connected'
        | 'permission_prompt'
        | 'permission_denied'
        | 'empty';
      fallbackOpened?: 'manual_picker';
      needsTap?: boolean;
      needsOneTimeSetup?: boolean;
      vaultCount?: number;
      folderName?: string;
      availableCount?: number;
    }
  | { ok: false; reason: 'use_vault'; hint: string }
  | { ok: false; reason: 'media_limit_reached'; maxItems: number }
  | { ok: true; savedId: string; year: number }
  | { ok: false; reason: 'verification_issue'; question: string }
  | { ok: false; reason: 'no_draft' | 'save_failed' | 'deferred_waiting_for_hardware' }
  | { ok: true; deletedTranscript: string }
  | { ok: false; reason: 'not_found' }
  | {
      ok: false;
      reason: 'needs_confirmation';
      entryId?: string;
      preview: string;
      question: string;
    }
  | {
      ok: true;
      totalSavedEntries: number;
      entries: Array<{
        id: string;
        createdAt: string;
        format: EntryFormat;
        transcript: string;
        milestoneId?: string;
        mediaCount: number;
      }>;
    }
  | { ok: true; status: 'recording_started_waiting_for_audio' }
  | { ok: true; status: 'manual_picker_opened_waiting_for_media'; needsTap?: boolean }
  | { ok: true; status: 'camera_opened_waiting_for_media'; mediaType: 'photo' | 'video'; needsTap?: boolean }
  | { ok: true; discarded: true }
  | { ok: true; screen: AppScreen }
  | { ok: false; reason: 'invalid_screen' };

export interface JayaReasoningResult {
  reply: string;
  toolCalls: JayaToolCall[];
  /** Calls the model asked for that the app refused (unknown name, unparseable args). */
  rejectedToolCalls?: JayaRejectedToolCall[];
  usedFallback: boolean;
  error?: import('../lib/sarvamError').SarvamErrorEntry;
  rawAssistantMessage?: {
    role: 'assistant';
    content: string | null;
    tool_calls?: JayaToolCallWire[];
  };
}

export interface JayaRejectedToolCall {
  id: string;
  name: string;
  reason: 'unknown_tool' | 'bad_arguments';
}

export interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  tone: 'gold' | 'meadow' | 'coral';
}

export const MAX_MEDIA_ITEMS = 3;

export const SUPPORTED_LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { code: 'bn-IN', label: 'Bengali (বাংলা)' },
  { code: 'ta-IN', label: 'Tamil (தமிழ்)' },
  { code: 'te-IN', label: 'Telugu (తెలుగు)' },
  { code: 'kn-IN', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'ml-IN', label: 'Malayalam (മലയാളം)' },
  { code: 'mr-IN', label: 'Marathi (मराठी)' },
  { code: 'gu-IN', label: 'Gujarati (ગુજરાતી)' },
  { code: 'pa-IN', label: 'Punjabi (ਪੰਜਾਬੀ)' },
  { code: 'od-IN', label: 'Odia (ଓଡ଼ିଆ)' },
] as const;

export const WAKE_PHRASES = [
  'hello jaya',
  'hello jyā',
  'hello jya',
  'hello jiya',
  'hey jaya',
  'hey jyā',
  'hey jya',
  'hey jiya',
  'hi jaya',
  'hi jya',
  'jaya',
  'jya',
  'jyā',
  'ज्या',
  'जिया',
] as const;
