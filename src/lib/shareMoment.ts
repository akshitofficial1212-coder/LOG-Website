import { getMilestoneById } from '../data/milestones';
import type { FamilyProfile, JournalEntry } from '../types/log';

export interface ShareResult {
  method: 'shared' | 'copied' | 'cancelled' | 'unavailable';
}

function buildShareText(entry: JournalEntry, profile: FamilyProfile): string {
  const child = profile.childName.trim() || 'Our little one';
  const dateLabel = new Date(entry.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const milestone = entry.milestoneId ? getMilestoneById(entry.milestoneId) : null;
  const header = milestone
    ? `${child} · ${milestone.title} (${dateLabel})`
    : `${child} · ${dateLabel}`;
  return `${header}\n"${entry.transcript.trim()}"\n— Saved in LOG`;
}

export async function shareMemoryWithFamily(
  entry: JournalEntry,
  profile: FamilyProfile,
): Promise<ShareResult> {
  const child = profile.childName.trim() || 'Little One';
  const title = `${child}'s Memory · LOG`;
  const text = buildShareText(entry, profile);

  const imageIdx = entry.mediaTypes.findIndex((t) => t === 'image');
  const imageBlob = imageIdx >= 0 ? entry.mediaBlobs[imageIdx] : undefined;
  const shareFiles: File[] = [];

  if (imageBlob) {
    const ext = imageBlob.type.includes('png') ? 'png' : 'jpg';
    const file =
      imageBlob instanceof File
        ? imageBlob
        : new File([imageBlob], `log-memory-${entry.year}.${ext}`, {
            type: imageBlob.type || 'image/jpeg',
          });
    shareFiles.push(file);
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      if (
        shareFiles.length > 0 &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: shareFiles })
      ) {
        await navigator.share({ title, text, files: shareFiles });
        return { method: 'shared' };
      }
      await navigator.share({ title, text });
      return { method: 'shared' };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return { method: 'cancelled' };
      }
      // Fall through to clipboard copy
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return { method: 'copied' };
    } catch {
      // Clipboard blocked
    }
  }

  return { method: 'unavailable' };
}

export async function shareCardNoteWithFamily(
  title: string,
  caption: string,
  mediaBlob?: Blob,
  mediaKind?: 'image' | 'video',
): Promise<ShareResult> {
  const text = `${title}\n"${caption.trim()}"\n— LOG Yearly Passport`;
  const shareFiles: File[] = [];

  if (mediaBlob && mediaKind !== 'video') {
    const ext = mediaBlob.type.includes('png') ? 'png' : 'jpg';
    const file =
      mediaBlob instanceof File
        ? mediaBlob
        : new File([mediaBlob], `log-passport-card.${ext}`, {
            type: mediaBlob.type || 'image/jpeg',
          });
    shareFiles.push(file);
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      if (
        shareFiles.length > 0 &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: shareFiles })
      ) {
        await navigator.share({ title, text, files: shareFiles });
        return { method: 'shared' };
      }
      await navigator.share({ title, text });
      return { method: 'shared' };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return { method: 'cancelled' };
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return { method: 'copied' };
    } catch {
      // Ignore
    }
  }

  return { method: 'unavailable' };
}
