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
      className="fixed inset-0 z-50 flex justify-end bg-[#171513]/42 dark:bg-black/58"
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
        className="history-drawer animate-sheet-enter w-[21.5rem] sm:w-[24.5rem] max-w-[90vw] h-full bg-[var(--hd-surface)] text-[var(--hd-ink)] border-l border-[var(--hd-neu-edge)] shadow-[var(--hd-shadow)] flex flex-col focus:outline-none"
      >
        {/* Header */}
        <div className="px-5 pt-[max(1.15rem,env(safe-area-inset-top))] pb-3.5 bg-[var(--hd-header)] flex items-center justify-between gap-3">
          <div className="flex items-center min-w-0">
            <h2 className="font-storybook text-[18px] sm:text-[19px] font-semibold tracking-[-0.02em] text-[var(--hd-ink)] leading-tight whitespace-nowrap">
              Chat History
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onStartNewChat();
                onClose();
              }}
              className="hd-neu-raised min-h-[40px] px-4 rounded-full text-[var(--hd-pine)] font-friendly text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--hd-header)]"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chat history"
              className="hd-neu-raised min-w-[40px] min-h-[40px] rounded-full text-[var(--hd-ink-soft)] hover:text-[var(--hd-ink)] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)]"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Hands-Free Controls */}
        <div className="px-5 pt-1 pb-3.5 bg-[var(--hd-surface)] flex flex-col gap-2.5">
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => void onToggleHandsFree()}
              className={`w-full min-h-[48px] px-3 py-2 rounded-2xl flex items-center gap-3 font-friendly text-[12.5px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] ${
                handsFreeEnabled
                  ? 'hd-neu-pressed text-[var(--hd-pine)]'
                  : 'hd-neu-raised text-[var(--hd-ink)]'
              }`}
              title={
                handsFreeEnabled
                  ? 'Hands-free wake-up ("Hey Jaya") is ON'
                  : 'Turn on automatic voice wake-up ("Hey Jaya")'
              }
            >
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  handsFreeEnabled
                    ? 'hd-neu-ring text-[var(--hd-pine)]'
                    : 'hd-neu-pressed text-[var(--hd-ink-soft)]'
                }`}
              >
                <Mic className="w-3.5 h-3.5" strokeWidth={2} />
              </span>
              <span className="flex-1 text-left truncate">
                {handsFreeEnabled ? 'Jaya voice wake' : 'Voice wake'}
              </span>
              <span
                className={`font-friendly text-xs font-semibold whitespace-nowrap shrink-0 pr-1 ${
                  handsFreeEnabled
                    ? 'text-[var(--hd-pine)]'
                    : 'text-[var(--hd-ink-muted)]'
                }`}
              >
                {handsFreeEnabled ? 'Listening' : 'Off'}
              </span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                data-tour="allow-photos-button"
                onClick={() => void onApprovePhotosOnce()}
                className="hd-neu-raised flex-1 min-w-0 min-h-[48px] px-3 py-2 rounded-2xl flex items-center gap-3 font-friendly text-[12.5px] font-semibold text-[var(--hd-ink)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)]"
                title="One-time photo approval for PC and phone—saves copies privately on this device with no repeat prompts"
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    galleryVaultCount > 0
                      ? 'hd-neu-ring text-[var(--hd-pine)]'
                      : 'hd-neu-pressed text-[var(--hd-ochre-ink)]'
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
                    : 'Allow Photo'}
                </span>
                <span
                  className={`font-friendly text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums pr-1 ${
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
                  className="hd-neu-raised min-w-[48px] min-h-[48px] rounded-2xl text-[var(--hd-ink-muted)] hover:text-[var(--hd-danger)] flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-danger)]"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.9} />
                </button>
              )}
            </div>

            {gallerySupported && !galleryBlockedInIframe && galleryVaultCount > 0 && (
              <button
                type="button"
                onClick={() => void onConnectGallery()}
                className={`w-full min-h-[48px] px-3 py-2 rounded-2xl flex items-center gap-3 font-friendly text-[12.5px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] ${
                  galleryConnected
                    ? 'hd-neu-pressed text-[var(--hd-pine)]'
                    : 'hd-neu-raised text-[var(--hd-ink)]'
                }`}
                title={
                  galleryPermissionState === 'prompt'
                    ? 'Allow this folder again to resume automatic photo sync'
                    : 'Photos sync automatically while this folder is allowed'
                }
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    galleryConnected
                      ? 'hd-neu-ring text-[var(--hd-pine)]'
                      : 'hd-neu-pressed text-[var(--hd-ink-soft)]'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" strokeWidth={2} />
                </span>
                <span className="flex-1 text-left truncate">
                  {galleryConnected || galleryPermissionState === 'prompt'
                    ? `PC folder · ${galleryFolderName || 'Photos'}`
                    : 'Refresh from PC folder'}
                </span>
                <span className="font-friendly text-xs font-semibold text-[var(--hd-ink-muted)] whitespace-nowrap shrink-0 pr-1">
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
        <div className="px-5 py-2.5 bg-[var(--hd-surface)]">
          <div
            role="tablist"
            aria-label="History views"
            className="hd-neu-pressed p-1.5 rounded-full grid grid-cols-2 gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={historyTab === 'chats'}
              onClick={() => onChangeTab('chats')}
              className={`min-h-[36px] px-3 rounded-full font-friendly text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] ${
                historyTab === 'chats'
                  ? 'hd-neu-raised text-[var(--hd-pine)]'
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
              className={`min-h-[36px] px-3 rounded-full font-friendly text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] ${
                historyTab === 'activity'
                  ? 'hd-neu-raised text-[var(--hd-pine)]'
                  : 'text-[var(--hd-ink-muted)] hover:text-[var(--hd-ink)]'
              }`}
            >
              Activity · {activityLog.length}
            </button>
          </div>
        </div>

        {/* Scrollable Ledger Area */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[var(--hd-surface)] flex flex-col gap-3.5">
          {historyTab === 'activity' ? (
            activityLog.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-12 gap-4">
                <span className="hd-neu-ring w-16 h-16 rounded-full text-[var(--hd-ink-muted)] flex items-center justify-center">
                  <History className="w-6 h-6" strokeWidth={1.75} />
                </span>
                <div className="flex flex-col gap-1.5 max-w-[26ch]">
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
                <div className="flex items-center justify-between px-1 pb-0.5">
                  <span className="font-friendly text-xs font-medium text-[var(--hd-ink-muted)] tabular-nums">
                    Latest {activityLog.length} local actions
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearJayaActivityLog();
                      onClearActivityLog();
                    }}
                    className="hd-neu-raised min-h-[32px] px-3 rounded-full font-friendly text-xs font-semibold text-[var(--hd-danger)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-danger)]"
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
                      className="cv-list-row hd-neu-raised rounded-2xl px-4 py-3.5 flex flex-col gap-1.5"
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
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-12 gap-4">
              <span className="hd-neu-ring w-16 h-16 rounded-2xl text-[var(--hd-ink-muted)] flex items-center justify-center">
                <History className="w-6 h-6" strokeWidth={1.75} />
              </span>
              <div className="flex flex-col gap-1.5 max-w-[26ch]">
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
                  className={`cv-list-row rounded-2xl px-3.5 py-3 flex items-center gap-3 ${
                    isCurrent
                      ? 'hd-neu-pressed'
                      : 'hd-neu-raised hd-neu-card-interactive'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onLoadChatSession(session);
                      onClose();
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-pine)] rounded-lg"
                  >
                    <p
                      className={`font-friendly text-[13.5px] font-semibold truncate ${
                        isCurrent ? 'text-[var(--hd-pine)]' : 'text-[var(--hd-ink)]'
                      }`}
                    >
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
                    className="hd-neu-raised min-w-[40px] min-h-[40px] rounded-full text-[var(--hd-ink-muted)] hover:text-[var(--hd-danger)] flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hd-danger)]"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.9} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
};
