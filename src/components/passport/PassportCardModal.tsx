import React from 'react';
import { MessageCircle, Play, Share2, X } from 'lucide-react';
import type { PassportMediaCard } from '../../lib/passportMetrics';
import { generatePhotoPostcardBlob } from '../../lib/postcardGenerator';
import { shareCardNoteWithFamily } from '../../lib/shareMoment';
import type { FamilyProfile, ToastMessage } from '../../types/log';

interface PassportCardModalProps {
  selectedCard: PassportMediaCard | null;
  cardMediaUrl: string | undefined;
  cardDialogRef: React.RefObject<HTMLDivElement | null>;
  profile: FamilyProfile;
  selectedYear: number;
  onClose: () => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
}

export const PassportCardModal: React.FC<PassportCardModalProps> = ({
  selectedCard,
  cardMediaUrl,
  cardDialogRef,
  profile,
  selectedYear,
  onClose,
  pushToast,
}) => {
  if (!selectedCard) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/62 flex items-center justify-center p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={cardDialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={selectedCard.title}
        className="animate-pop-in w-full max-w-sm rounded-xl bg-[#f3f0ea] text-[#1a1917] shadow-2xl overflow-hidden focus:outline-none"
      >
        <div
          className="h-56 relative flex items-center justify-center overflow-hidden"
          style={{ backgroundColor: selectedCard.bg }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close memory preview"
            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {selectedCard.mediaBlob && cardMediaUrl ? (
            selectedCard.mediaKind === 'video' ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption -- user-recorded video; a captions track does not exist for it
              <video
                src={cardMediaUrl}
                controls
                playsInline
                className="w-full h-full object-cover bg-black"
              />
            ) : (
              <img
                src={cardMediaUrl}
                alt={selectedCard.title}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            )
          ) : (
            <div
              className="p-6 text-center flex flex-col items-center justify-center gap-2"
              style={{ color: selectedCard.textColor }}
            >
              {selectedCard.format === 'voice' && <Play className="w-8 h-8" />}
              <span className="bp-font-display text-4xl">{selectedCard.shortCode}</span>
            </div>
          )}
        </div>

        <div className="p-5">
          <div className="bp-font-mono text-[11px] tracking-[0.12em] text-[#1B6B42] uppercase">
            {selectedCard.dateLabel}
            {selectedCard.milestoneTitle ? ` · ${selectedCard.milestoneTitle}` : ''}
          </div>
          <h3 className="bp-font-sans text-xl font-bold mt-1">{selectedCard.title}</h3>
          <p className="bp-font-serif text-[16px] leading-snug text-[#403d37] mt-2">
            {selectedCard.caption}
          </p>
          <div className="mt-4 flex flex-col sm:flex-row items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void shareCardNoteWithFamily(
                  `${selectedCard.title} (${selectedCard.dateLabel})`,
                  selectedCard.caption,
                  selectedCard.mediaBlob,
                  selectedCard.mediaKind,
                ).then((res) => {
                  if (res.method === 'copied') {
                    pushToast({
                      title: 'Copied keepsake note',
                      subtitle: 'Ready to share with family.',
                      tone: 'meadow',
                    });
                  } else if (res.method === 'shared') {
                    pushToast({ title: 'Shared with family', tone: 'meadow' });
                  }
                });
              }}
              className="w-full sm:flex-1 min-h-[44px] px-3 bg-[#e6f0ea] hover:bg-[#d8e8df] text-[#1B6B42] bp-font-sans text-sm font-bold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void (async () => {
                  pushToast({ title: 'Generating Postcard...', tone: 'gold' });
                  const imageUrl = selectedCard.mediaKind === 'image' ? cardMediaUrl : undefined;
                  const blob = await generatePhotoPostcardBlob(
                    {
                      id: selectedCard.id,
                      format: selectedCard.format,
                      transcript: selectedCard.caption,
                      mediaBlobs: selectedCard.mediaBlob ? [selectedCard.mediaBlob] : [],
                      mediaTypes: selectedCard.mediaBlob && selectedCard.mediaKind ? [selectedCard.mediaKind] : [],
                      createdAt: selectedCard.createdAt,
                      year: selectedYear,
                    },
                    profile,
                    imageUrl,
                  );
                  if (!blob) {
                    pushToast({ title: 'Postcard error', tone: 'coral' });
                    return;
                  }
                  const childLabel = profile.childName?.trim() || 'Little One';
                  const slug =
                    childLabel
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, '') || 'child';
                  const file = new File([blob], `${slug}-postcard.png`, { type: 'image/png' });
                  if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    try {
                      await navigator.share({
                        files: [file],
                        title: `${childLabel} - Postcard`,
                        text: selectedCard.caption,
                      });
                      pushToast({ title: 'Shared WhatsApp Postcard', tone: 'meadow' });
                      return;
                    } catch (err) {
                      if ((err as Error)?.name === 'AbortError') {
                        return;
                      }
                    }
                  }
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${slug}-keepsake-postcard.png`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                  pushToast({ title: 'Postcard ready', subtitle: 'Saved for WhatsApp sharing!', tone: 'meadow' });
                })();
              }}
              className="w-full sm:flex-1 min-h-[44px] px-3 bg-[#C9FD06] hover:bg-[#b8eb02] text-[#1C1B19] bp-font-sans text-sm font-bold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>WhatsApp Postcard</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] px-4 bg-[#1B6B42] hover:bg-[#145333] text-[#FFFDF8] bp-font-sans text-sm font-bold rounded-lg cursor-pointer transition-colors"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
