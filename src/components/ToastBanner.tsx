import React from 'react';
import { X } from 'lucide-react';
import { useLog } from '../context/LogContext';

const TONE_CLASS = {
  gold: 'bg-sun-gold-light border-sun-gold text-on-sun-gold',
  meadow: 'bg-meadow-light border-meadow-green text-meadow-green',
  coral: 'bg-coral-light border-coral-joy text-coral-joy',
} as const;

export const ToastBanner: React.FC = () => {
  const { toasts, dismissToast } = useLog();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none print:hidden"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`animate-pop-in pointer-events-auto rounded-2xl border px-4 py-3 shadow-md flex items-start justify-between gap-2 ${TONE_CLASS[toast.tone]}`}
        >
          <div className="min-w-0">
            <p className="font-playful text-sm font-bold leading-snug">{toast.title}</p>
            {toast.subtitle && (
              <p className="font-friendly text-xs opacity-90 mt-0.5 leading-snug">{toast.subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-xl opacity-75 hover:opacity-100 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
