import { FamilyProfile, JournalEntry } from '../types/log';

export async function generatePhotoPostcardBlob(
  entry: JournalEntry,
  profile: FamilyProfile,
  photoUrl?: string
): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background - Warm Cream / Parchment
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(0, 0, 1080, 1350);

  // Decorative border
  ctx.strokeStyle = '#E8E2D5';
  ctx.lineWidth = 16;
  ctx.strokeRect(32, 32, 1016, 1286);

  // Header banner / Brand
  const childLabel = profile.childName?.trim() || 'Little One';
  ctx.fillStyle = '#1C1B19';
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LOG — ${childLabel}`, 80, 105, 620);

  const parsedDate = new Date(entry.createdAt);
  const displayDate = Number.isNaN(parsedDate.getTime())
    ? new Date(entry.year || new Date().getFullYear(), 0, 1)
    : parsedDate;
  const dateStr = displayDate.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  ctx.fillStyle = '#686055';
  ctx.font = '28px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(dateStr, 1000, 105);

  // Divider line
  ctx.strokeStyle = '#E8E2D5';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(80, 135);
  ctx.lineTo(1000, 135);
  ctx.stroke();

  let currentY = 175;

  // Render Image if available
  if (photoUrl) {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = photoUrl;
      });

      const imgW = img.naturalWidth || img.width;
      const imgH = img.naturalHeight || img.height;
      if (imgW <= 0 || imgH <= 0) {
        throw new Error('Zero-dimension image');
      }

      // Draw photo container with rounded shadow effect
      const photoWidth = 920;
      const photoHeight = 720;
      const photoX = 80;
      const photoY = currentY;

      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(28, 27, 25, 0.12)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 8;
      ctx.fillRect(photoX, photoY, photoWidth, photoHeight);
      ctx.restore();

      // Clip and draw image maintaining aspect ratio
      ctx.save();
      ctx.beginPath();
      ctx.rect(photoX, photoY, photoWidth, photoHeight);
      ctx.clip();

      const imgAspect = imgW / imgH;
      const targetAspect = photoWidth / photoHeight;
      let drawW = photoWidth;
      let drawH = photoHeight;
      let drawX = photoX;
      let drawY = photoY;

      if (imgAspect > targetAspect) {
        drawH = photoHeight;
        drawW = photoHeight * imgAspect;
        drawX = photoX - (drawW - photoWidth) / 2;
      } else {
        drawW = photoWidth;
        drawH = photoWidth / imgAspect;
        drawY = photoY - (drawH - photoHeight) / 2;
      }

      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();

      currentY += photoHeight + 50;
    } catch {
      // Fallback if image fails to load
      currentY += 40;
    }
  } else {
    currentY += 40;
  }

  // Quote / Transcript text box (strictly bounded above footer badge at y=1180)
  const textX = 80;
  const textWidth = 920;
  const lineHeight = 48;
  const maxTextBottom = 1145;
  ctx.fillStyle = '#1C1B19';
  ctx.font = '36px sans-serif';
  ctx.textAlign = 'left';

  const paragraphs = (entry.transcript || '').trim().split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= textWidth) {
        line = candidate;
      } else {
        if (line) lines.push(line);
        if (ctx.measureText(word).width <= textWidth) {
          line = word;
        } else {
          // Break oversized token safely so it never overflows horizontally
          let chunk = '';
          for (const ch of Array.from(word)) {
            if (ctx.measureText(chunk + ch).width > textWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          line = chunk;
        }
      }
    }
    if (line) lines.push(line);
  }

  const maxFittingLines = Math.max(1, Math.floor((maxTextBottom - currentY) / lineHeight));
  const displayLines = lines.slice(0, maxFittingLines);
  if (lines.length > displayLines.length && displayLines.length > 0) {
    const lastIdx = displayLines.length - 1;
    let last = displayLines[lastIdx];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > textWidth) {
      last = last.slice(0, -1);
    }
    displayLines[lastIdx] = `${last.trimEnd()}…`;
  }

  for (const l of displayLines) {
    ctx.fillText(l.trim(), textX, currentY);
    currentY += lineHeight;
  }

  // Footer Badge
  ctx.fillStyle = '#C9FD06';
  ctx.beginPath();
  ctx.roundRect(80, 1180, 240, 60, 16);
  ctx.fill();

  ctx.fillStyle = '#1C1B19';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('✨ LOG Keepsake', 110, 1220);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob);
    }, 'image/png', 0.95);
  });
}
