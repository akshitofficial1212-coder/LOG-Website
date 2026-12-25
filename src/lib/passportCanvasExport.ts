import type { PassportYearStats } from './passportMetrics';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, -1)}…` : `${last}…`;
  }
  return lines;
}

/**
 * Renders a crisp 960x1220 2D Canvas Keepsake Card PNG with loaded Fraunces/Nunito fonts,
 * decoded & center-cropped baby photo (if available), and Web Share / download export.
 */
export async function exportPassportKeepsakePng(
  stats: PassportYearStats,
  theme: 'light' | 'dark' | 'starry',
): Promise<'shared' | 'downloaded'> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await Promise.allSettled([
      document.fonts.load('700 48px Fraunces'),
      document.fonts.load('600 18px Nunito'),
      document.fonts.load('500 14px "DM Mono"'),
    ]);
  }

  const W = 960;
  const H = 1220;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const isStarry = theme === 'starry';
  const clothColor = isStarry ? '#1E1B4B' : '#1B6B42';
  const clothDeep = isStarry ? '#151238' : '#145333';
  const gold = '#F4CE54';
  const paper = '#F6F2EA';
  const ink = '#1C1B19';
  const muted = '#5C5750';

  // Background paper
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);

  // Cloth header band
  const grad = ctx.createLinearGradient(0, 0, W, 240);
  grad.addColorStop(0, clothColor);
  grad.addColorStop(1, clothDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 244);

  // Gold foil border line under cloth band
  ctx.fillStyle = gold;
  ctx.fillRect(0, 240, W, 6);

  // Header metadata
  ctx.fillStyle = gold;
  ctx.font = '500 20px "DM Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.fillText(`LOG · YOUR CHILD'S BOOK`, 64, 52);

  ctx.textAlign = 'right';
  ctx.fillText(`PASSPORT · ${stats.selectedYear}`, W - 64, 52);
  ctx.textAlign = 'left';

  // Child name hero title
  ctx.fillStyle = '#FFFDF8';
  const nameSize = stats.childName.length > 10 ? 64 : 80;
  ctx.font = `800 ${nameSize}px Fraunces, Georgia, serif`;
  ctx.fillText(stats.childName, 64, 102, W - 128);

  // Subtitle on paper below band
  ctx.fillStyle = muted;
  ctx.font = '600 24px Nunito, sans-serif';
  ctx.fillText(`${stats.ageLabel} · ${stats.ageSpanLabel}`, 64, 286);

  // Portrait frame (left)
  const frameX = 64;
  const frameY = 348;
  const frameW = 360;
  const frameH = 400;

  // Coral offset shadow
  ctx.fillStyle = '#E85D75';
  drawRoundedRect(ctx, frameX + 14, frameY + 14, frameW, frameH, 16);
  ctx.fill();

  ctx.save();
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 16);
  ctx.fillStyle = '#EAE4D8';
  ctx.fill();
  ctx.clip();

  if (stats.latestPhotoBlob) {
    const objectUrl = URL.createObjectURL(stats.latestPhotoBlob);
    try {
      const img = new Image();
      img.src = objectUrl;
      await img.decode();

      // Center-crop cover math (sx, sy, sw, sh)
      const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const boxRatio = frameW / frameH;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (imgRatio > boxRatio) {
        sw = img.naturalHeight * boxRatio;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / boxRatio;
        sy = (img.naturalHeight - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, frameX, frameY, frameW, frameH);
    } catch {
      // Fallback monogram drawn below if decode fails
      ctx.fillStyle = clothColor;
      ctx.fillRect(frameX, frameY, frameW, frameH);
      ctx.fillStyle = gold;
      ctx.font = '800 108px Fraunces, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stats.childInitials, frameX + frameW / 2, frameY + frameH / 2);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } else {
    ctx.fillStyle = clothColor;
    ctx.fillRect(frameX, frameY, frameW, frameH);
    ctx.fillStyle = gold;
    ctx.font = '800 112px Fraunces, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stats.childInitials, frameX + frameW / 2, frameY + frameH / 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }
  ctx.restore();

  // Frame border
  ctx.strokeStyle = clothColor;
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 16);
  ctx.stroke();

  // Right-side KPI cards
  const kpiX = 468;
  const kpiW = W - kpiX - 64;
  const kpis = [
    { label: 'MEMORIES SAVED', value: String(stats.totalEntries), accent: clothColor },
    { label: 'DAYS CHERISHED', value: String(stats.distinctDaysCount), accent: '#C2410C' },
    { label: 'QUESTS UNLOCKED', value: `${stats.unlockedMilestonesCount}/${stats.totalMilestonesCount}`, accent: '#14746F' },
    { label: 'TEETH LOGGED', value: `${stats.eruptedTeethCount}/20`, accent: '#9A6700' },
  ];

  kpis.forEach((k, i) => {
    const ky = frameY + i * 102;
    ctx.fillStyle = '#FFFDF8';
    drawRoundedRect(ctx, kpiX, ky, kpiW, 88, 14);
    ctx.fill();
    ctx.strokeStyle = '#DDD6C8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = '500 15px "DM Mono", monospace';
    ctx.fillText(k.label, kpiX + 22, ky + 16);

    ctx.fillStyle = k.accent;
    ctx.font = '800 36px Fraunces, Georgia, serif';
    ctx.fillText(k.value, kpiX + 22, ky + 38);
  });

  // Featured story quote box
  const quoteY = 804;
  ctx.fillStyle = '#FFFDF8';
  drawRoundedRect(ctx, 64, quoteY, W - 128, 232, 18);
  ctx.fill();
  ctx.strokeStyle = '#D8D1C4';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = clothColor;
  ctx.font = '500 16px "DM Mono", monospace';
  ctx.fillText(`HIGHLIGHT FROM ${stats.selectedYear}`, 94, quoteY + 26);

  ctx.fillStyle = ink;
  ctx.font = '600 28px Nunito, sans-serif';
  const quoteLines = wrapLines(ctx, `“${stats.featuredStory}”`, W - 188, 4);
  quoteLines.forEach((line, i) => {
    ctx.fillText(line, 94, quoteY + 64 + i * 38);
  });

  // Bottom MRZ & Privacy seal
  ctx.fillStyle = '#E6E1D6';
  drawRoundedRect(ctx, 64, 1068, W - 128, 92, 12);
  ctx.fill();

  ctx.fillStyle = '#3B3832';
  ctx.font = '500 17px "DM Mono", monospace';
  ctx.fillText(stats.mrzLine1, 88, 1086, W - 176);
  ctx.fillText(stats.mrzLine2, 88, 1118, W - 176);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not generate PNG'))), 'image/png');
  });

  const slug = stats.childName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'child';
  const fileName = `log-passport-${slug}-${stats.selectedYear}.png`;
  const pngFile = new File([blob], fileName, { type: 'image/png' });

  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [pngFile] })) {
    try {
      await navigator.share({
        files: [pngFile],
        title: `${stats.childName}'s ${stats.selectedYear} Passport`,
      });
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return 'shared';
      }
      // Fall through to anchor download if share fails
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
