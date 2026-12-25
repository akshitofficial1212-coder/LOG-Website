export type AppScreen = 'splash' | 'profile' | 'quests' | 'capture' | 'passport';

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
}

export interface FamilyProfile {
  childName: string;
  dob: string; // YYYY-MM-DD
  fatherName: string;
  motherName: string;
  primaryParentName: string;
  languageCode: string;
  appStartYear: number;
  hasCompletedProfileSetup: boolean;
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
  actNumber: 1 | 2 | 3 | 4 | 5;
  actTitle: string;
  actRangeLabel: string;
  code: string; // e.g. "1.1", "3.1"
  title: string;
  summary: string;
  yearBucket: 1 | 2 | 3; // 0-12m, 13-24m, 25-36m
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
  questId: 'q-3-1' | 'q-4-1' | 'q-5-1';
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

export interface JayaToolCall {
  name: 'create_entry' | 'request_photo_picker' | 'request_camera' | 'request_voice_recorder';
  args: {
    format?: EntryFormat;
    transcript?: string;
    follow_up_needed?: boolean;
    milestone_id?: string;
    reason?: string;
    media_type?: 'photo' | 'video';
  };
}

export interface JayaReasoningResult {
  reply: string;
  toolCalls: JayaToolCall[];
  usedFallback: boolean;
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
