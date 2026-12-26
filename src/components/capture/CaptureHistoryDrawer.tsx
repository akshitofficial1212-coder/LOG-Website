import React from 'react';
import {
  Check,
  FolderOpen,
  History,
  ImagePlus,
  Mic,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { BUILD_STAMP } from '../../lib/buildInfo';
import { clearJayaActivityLog } from '../../lib/storage';
import type { ChatSession, JayaActivityEntry } from '../../types/log';
import type { GalleryPermissionState } from '../../lib/galleryScanner';

interface CaptureHistoryDrawerProps {
  open: boolean;
  dialogRef: React.RefObject<HTMLElement | null>;
  historyTab: 'chats' | 'activity';
  onChangeTab: (tab: 'chats' | 'activity') => void;
  onClose: () => void;
  onStartNewChat: () => void;
  handsFreeEnabled: boolean;
  onToggleHandsFree: () => Promise<void>;
  gallerySupported: boolean;
  galleryConnected: boolean;
  galleryPermissionState: GalleryPermissionState;
  galleryFolderName: string | null;
  galleryBlockedInIframe: boolean;
  galleryVaultCount: number;
  onApprovePhotosOnce: () => Promise<void>;
  onClearVault: () => Promise<void>;
  onConnectGallery: () => Promise<void>;
  activityLog: JayaActivityEntry[];
  onClearActivityLog: () => void;
  chatHistory: ChatSession[];
  activeSessionId: string;
  hasActiveTurns: boolean;
  onLoadChatSession: (session: ChatSession) => void;
  onRemoveChatSession: (id: string) => void;
}

export const CaptureHistoryDrawer: React.FC<CaptureHistoryDrawerProps> = ({
  open,
  dialogRef,
  historyTab,
  onChangeTab,
  onClose,
  onStartNewChat,
  handsFreeEnabled,
  onToggleHandsFree,
  gallerySupported,
  galleryConnected,
  galleryPermissionState,
  galleryFolderName,
  galleryBlockedInIframe,
  galleryVaultCount,
  onApprovePhotosOnce,
  onClearVault,
  onConnectGallery,
  activityLog,
  onClearActivityLog,
  chatHistory,
  activeSessionId,
  hasActiveTurns,
  onLoadChatSession,
  onRemoveChatSession,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#171513]/36 dark:bg-black/55 backdrop-blur-[3px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Chat history"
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
              <p className="font-friendly text-xs text-[var(--hd-ink-muted)] mt-0.5 truncate">
                Stored privately on this device
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onStartNewChat();
                onClose();
              }}
              className="min-h-[40px] px-4 rounded-lg bg-[var(--hd-btn-bg)] hover:bg-[var(--hd-btn-hover)] text-[var(--hd-btn-ink)] font-friendly text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_1px_2px_rgba(20,24,20,0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--hd-header)]"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chat history"
              className="min-w-[40px] min-h-[40px] rounded-lg border border-[var(--hd-rule)] bg-transparent hover:bg-[var(--hd-well)] text-[var(--hd-ink-soft)] hover:text-[var(--hd-ink)] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)]"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Hands-Free Controls */}
        <div className="px-4 py-2.5 border-b border-[var(--hd-rule)] bg-[var(--hd-surface)] flex flex-col gap-1.5">
          <p className="px-0.5 font-friendly text-xs font-semibold text-[var(--hd-ink-muted)] tracking-[0.01em]">
            Hands-free controls
          </p>
          <div className="rounded-xl border border-[var(--hd-rule)] bg-[var(--hd-card)] overflow-hidden divide-y divide-[var(--hd-rule-soft)]">
            <button
              type="button"
              onClick={() => void onToggleHandsFree()}
              className={`w-full min-h-[40px] px-3 py-1.5 flex items-center gap-2.5 font-friendly text-[12.5px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--hd-pine)] ${
                handsFreeEnabled
                  ? 'bg-[var(--hd-pine-soft)] text-[var(--hd-pine)]'
                  : 'bg-transparent text-[var(--hd-ink)] hover:bg-[var(--hd-card-hover)]'
              }`}
              title={
                handsFreeEnabled
                  ? 'Hands-free wake-up ("Hey Jaya") is ON'
                  : 'Turn on automatic voice wake-up ("Hey Jaya")'
              }
            >
              <span
                className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                  handsFreeEnabled
                    ? 'bg-[var(--hd-card)] text-[var(--hd-pine)] ring-1 ring-inset ring-[var(--hd-pine-ring)]'
                    : 'bg-[var(--hd-well)] text-[var(--hd-ink-soft)]'
                }`}
              >
                <Mic className="w-3.5 h-3.5" strokeWidth={2} />
              </span>
              <span className="flex-1 text-left truncate">
                {handsFreeEnabled ? 'Jaya voice wake' : 'Voice wake'}
              </span>
              <span
                className={`font-friendly text-xs font-medium whitespace-nowrap shrink-0 ${
                  handsFreeEnabled
                    ? 'text-[var(--hd-pine)]'
                    : 'text-[var(--hd-ink-muted)]'
                }`}
              >
                {handsFreeEnabled ? 'Listening' : 'Off'}
              </span>
            </button>

            <div className="flex items-stretch">
              <button
                type="button"
                onClick={() => void onApprovePhotosOnce()}
                className={`flex-1 min-w-0 min-h-[40px] px-3 py-1.5 flex items-center gap-2.5 font-friendly text-[12.5px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--hd-pine)] ${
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
                  className={`font-friendly text-xs font-medium whitespace-nowrap shrink-0 tabular-nums ${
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
                  onClick={() => void onClearVault()}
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
                onClick={() => void onConnectGallery()}
                className="w-full min-h-[40px] px-3 py-1.5 flex items-center gap-2.5 font-friendly text-[12.5px] font-semibold bg-transparent text-[var(--hd-ink)] hover:bg-[var(--hd-card-hover)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--hd-pine)]"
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
                <span className="font-friendly text-xs font-medium text-[var(--hd-ink-muted)] whitespace-nowrap shrink-0">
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

        {/* Segmented Tab Switcher */}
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
              onClick={() => onChangeTab('chats')}
              className={`min-h-[32px] px-2.5 rounded-[6px] font-friendly text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] ${
                historyTab === 'chats'
                  ? 'bg-[var(--hd-card)] text-[var(--hd-ink)] shadow-[0_1px_2px_rgba(20,20,18,0.08)] ring-1 ring-[var(--hd-rule)]'
                  : 'text-[var(--hd-ink-muted)] hover:text-[var(--hd-ink)]'
              }`}
            >
              Chats · {chatHistory.length}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={historyTab === 'activity'}
              onClick={() => onChangeTab('activity')}
              className={`min-h-[32px] px-2.5 rounded-[6px] font-friendly text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] ${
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
                  <p className="font-storybook text-base font-semibold text-[var(--hd-ink)]">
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
                  <span className="font-friendly text-xs text-[var(--hd-ink-muted)] tabular-nums">
                    Latest {activityLog.length} local actions
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearJayaActivityLog();
                      onClearActivityLog();
                    }}
                    className="font-friendly text-xs font-semibold text-[var(--hd-danger)] hover:underline whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-danger)] rounded"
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
                        <span className="font-friendly text-[13px] font-semibold text-[var(--hd-ink)] truncate">
                          {item.action}
                        </span>
                        <span className="font-friendly text-xs text-[var(--hd-ink-muted)] whitespace-nowrap shrink-0 tabular-nums">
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
          ) : chatHistory.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-12 gap-3">
              <span className="w-11 h-11 rounded-xl bg-[var(--hd-well)] border border-[var(--hd-rule)] text-[var(--hd-ink-muted)] flex items-center justify-center">
                <History className="w-5 h-5" strokeWidth={1.75} />
              </span>
              <div className="flex flex-col gap-1 max-w-[26ch]">
                <p className="font-storybook text-base font-semibold text-[var(--hd-ink)]">
                  No saved chats yet
                </p>
                <p className="font-friendly text-[13px] text-[var(--hd-ink-muted)] leading-relaxed">
                  Text and voice conversations with Jaya are stored automatically on this device
                  so you can revisit them anytime.
                </p>
              </div>
            </div>
          ) : (
            chatHistory.map((session) => {
              const isCurrent = session.id === activeSessionId && hasActiveTurns;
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
                      onLoadChatSession(session);
                      onClose();
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] rounded-md"
                  >
                    <p className="font-friendly text-[13.5px] font-semibold text-[var(--hd-ink)] truncate">
                      {session.title}
                    </p>
                    {lastReply && (
                      <p className="font-friendly text-[12.5px] text-[var(--hd-ink-soft)] line-clamp-2 mt-1 leading-snug">
                        {lastReply}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5 mt-2 text-xs font-friendly text-[var(--hd-ink-muted)] tabular-nums">
                      <span>{dateLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {session.turns.length} {session.turns.length === 1 ? 'message' : 'messages'}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveChatSession(session.id)}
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
        <p className="px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[var(--hd-header)] border-t border-[var(--hd-rule)] font-friendly text-xs text-[var(--hd-ink-muted)] tabular-nums">
          LOG · {BUILD_STAMP}
        </p>
      </aside>
    </div>
  );
};
