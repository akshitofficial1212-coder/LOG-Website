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
  ctx.fillStyle = '#1C1B19';
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LOG — ' + profile.childName, 80, 105);

  const dateStr = new Date(entry.createdAt).toLocaleDateString(undefined, {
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

      const imgAspect = img.width / img.height;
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

  // Quote / Transcript text box
  const textX = 80;
  const textWidth = 920;
  ctx.fillStyle = '#1C1B19';
  ctx.font = '36px sans-serif';
  ctx.textAlign = 'left';

  const words = entry.transcript.split(' ');
  let line = '';
  const lines: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > textWidth && i > 0) {
      lines.push(line);
      line = words[i] + ' ';
    } else {
      line = testLine;
    }
  }
  lines.push(line);

  // Render text lines (max 5 lines to fit)
  const displayLines = lines.slice(0, 5);
  for (const l of displayLines) {
    ctx.fillText(l.trim(), textX, currentY);
    currentY += 50;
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
