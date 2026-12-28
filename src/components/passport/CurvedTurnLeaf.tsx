import React, { useLayoutEffect, useRef } from 'react';

const STRIP_COUNT = 8;
const TURN_DURATION_MS = 680;
const OVERLAP_PX = 1.0; // hides sub-pixel seams between angled 3D strips

export interface CurvedTurnLeafProps {
  /** Index of the turning inner leaf (1..TOTAL_LEAVES-2). */
  leafIndex: number;
  /** Direction of the turn: 'fwd' lifts right page over to left; 'bwd' reverses. */
  dir: 'fwd' | 'bwd';
  /** DOM element of the real resting leaf's front face to snapshot once. */
  frontSource: HTMLElement | null;
  /** DOM element of the real resting leaf's back face to snapshot once. */
  backSource: HTMLElement | null;
  /** Single page width & height (from PassportScreen PAGE_W / PAGE_H). */
  pageW: number;
  pageH: number;
  /** z-index keeping the turning ribbon cleanly above neighboring stacks. */
  zIndex: number;
  /** Invoked when the turn completes so PassportScreen restores the crisp resting leaf. */
  onComplete: () => void;
}

/**
 * Ease profile with a brisk lift-off, supple mid-swing, and soft paper settle.
 */
function easePaperTurn(p: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return p < 0.45 ? 2.8 * p * p * (1.25 - 0.55 * p) : 1 - Math.pow(1 - p, 2.75);
}

/**
 * Normalized bend weights across the (STRIP_COUNT - 1) flexible paper joints,
 * stiffer near the sewn spine and fuller across the body of the sheet.
 */
const JOINT_WEIGHTS: number[] = (() => {
  const count = STRIP_COUNT - 1;
  const raw = Array.from({ length: count }, (_, j) =>
    Math.sin(((j + 0.7) / (count + 0.4)) * Math.PI),
  );
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((w) => w / sum);
})();

/**
 * Sanitizes a live page face DOM tree ONCE into a static, non-interactive template
 * so individual strip slices can be cloned cheaply without repeated DOM queries.
 */
function prepareBaseClone(source: HTMLElement, pageW: number, pageH: number): HTMLElement {
  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.classList.add('bp-turn-clone');
  clone.style.position = 'absolute';
  clone.style.top = '0px';
  clone.style.left = '0px';
  clone.style.width = `${pageW}px`;
  clone.style.height = `${pageH}px`;
  clone.style.pointerEvents = 'none';
  clone.style.opacity = '1';
  clone.style.visibility = 'visible';

  const nestedIds = clone.querySelectorAll('[id]');
  for (const el of nestedIds) {
    if (!(el instanceof SVGElement)) {
      el.removeAttribute('id');
    }
  }

  const removable = clone.querySelectorAll('audio, .bp-paper-bulge-right, .bp-paper-bulge-left');
  for (const el of removable) {
    el.remove();
  }

  // Snapshot <video> elements instead of deleting them:
  // 1) Prefer the video's poster attribute if present.
  // 2) Otherwise draw the current frame onto a <canvas> when readyState >= 2.
  // 3) Otherwise replace with a quiet placeholder matching dimensions.
  const srcVideos = source.querySelectorAll('video');
  if (srcVideos.length > 0) {
    const dstVideos = clone.querySelectorAll('video');
    srcVideos.forEach((srcVideo, idx) => {
      const dstVideo = dstVideos[idx];
      if (!dstVideo) return;
      const cls = dstVideo.className || 'w-full h-full object-cover';
      if (srcVideo.poster) {
        const posterImg = document.createElement('img');
        posterImg.src = srcVideo.poster;
        posterImg.alt = '';
        posterImg.className = cls;
        dstVideo.replaceWith(posterImg);
        return;
      }
      if (srcVideo.readyState >= 2 && srcVideo.videoWidth > 0 && srcVideo.videoHeight > 0) {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = srcVideo.videoWidth;
          canvas.height = srcVideo.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(srcVideo, 0, 0, canvas.width, canvas.height);
            canvas.className = cls;
            dstVideo.replaceWith(canvas);
            return;
          }
        } catch {
          // Ignore tainted video frame edge cases
        }
      }
      const fallback = document.createElement('div');
      fallback.className = `${cls} bg-[#2e2d29]`;
      fallback.setAttribute('aria-hidden', 'true');
      dstVideo.replaceWith(fallback);
    });
  }

  const focusable = clone.querySelectorAll('button, a, input, select, textarea, [tabindex]');
  for (const el of focusable) {
    el.setAttribute('tabindex', '-1');
    el.setAttribute('aria-hidden', 'true');
  }

  const srcCanvases = source.querySelectorAll('canvas');
  if (srcCanvases.length > 0) {
    const dstCanvases = clone.querySelectorAll('canvas');
    srcCanvases.forEach((srcCanvas, idx) => {
      const dstCanvas = dstCanvases[idx];
      if (!dstCanvas) return;
      try {
        const ctx = dstCanvas.getContext('2d');
        if (ctx) {
          dstCanvas.width = srcCanvas.width;
          dstCanvas.height = srcCanvas.height;
          ctx.drawImage(srcCanvas, 0, 0);
        }
      } catch {
        // Ignore tainted canvas edge cases
      }
    });
  }

  return clone;
}

/**
 * Cylindrical 8-strip nested CSS 3D turning leaf.
 * Uses single-pass DOM templating, backface culling, and C0-continuous edge shading
 * ramps (opacity-only updates, zero per-frame repaints, zero vertical strip seams).
 */
export const CurvedTurnLeaf: React.FC<CurvedTurnLeafProps> = ({
  leafIndex,
  dir,
  frontSource,
  backSource,
  pageW,
  pageH,
  zIndex,
  onComplete,
}) => {
  const shadowRightRef = useRef<HTMLDivElement | null>(null);
  const shadowLeftRef = useRef<HTMLDivElement | null>(null);
  const stripRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frontFaceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const backFaceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frontDarkLeftRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frontDarkRightRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frontLightLeftRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frontLightRightRefs = useRef<(HTMLDivElement | null)[]>([]);
  const backDarkLeftRefs = useRef<(HTMLDivElement | null)[]>([]);
  const backDarkRightRefs = useRef<(HTMLDivElement | null)[]>([]);
  const backLightLeftRefs = useRef<(HTMLDivElement | null)[]>([]);
  const backLightRightRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frontSlotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const backSlotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const stripW = pageW / STRIP_COUNT;

  useLayoutEffect(() => {
    if (!frontSource || !backSource) {
      onCompleteRef.current();
      return;
    }

    const baseFront = prepareBaseClone(frontSource, pageW, pageH);
    const baseBack = prepareBaseClone(backSource, pageW, pageH);

    for (let k = 0; k < STRIP_COUNT; k += 1) {
      const frontSlot = frontSlotRefs.current[k];
      if (frontSlot) {
        const slice = k === STRIP_COUNT - 1 ? baseFront : (baseFront.cloneNode(true) as HTMLElement);
        slice.style.left = `${-k * stripW}px`;
        frontSlot.replaceChildren(slice);
      }

      const backSlot = backSlotRefs.current[k];
      if (backSlot) {
        const slice = k === STRIP_COUNT - 1 ? baseBack : (baseBack.cloneNode(true) as HTMLElement);
        slice.style.left = `${-(STRIP_COUNT - 1 - k) * stripW}px`;
        backSlot.replaceChildren(slice);
      }
    }

    const isFwd = dir === 'fwd';
    const edgeDark = new Float32Array(STRIP_COUNT + 1);
    const edgeFrontLight = new Float32Array(STRIP_COUNT + 1);
    const edgeBackLight = new Float32Array(STRIP_COUNT + 1);
    const stripCos = new Float32Array(STRIP_COUNT);

    const applyFrame = (t: number) => {
      const bend = Math.sin(Math.PI * t);
      const leadOffset = 28 * Math.pow(bend, 0.92);
      const totalLag = 52 * Math.pow(bend, 0.88);
      const rootDeg = isFwd ? -180 * t - leadOffset : -180 * t + leadOffset;
      const lagSign = isFwd ? 1 : -1;

      let cumulativeDeg = 0;
      for (let k = 0; k < STRIP_COUNT; k += 1) {
        const localDeg = k === 0 ? rootDeg : lagSign * totalLag * JOINT_WEIGHTS[k - 1];
        cumulativeDeg += localDeg;

        const stripEl = stripRefs.current[k];
        if (stripEl) {
          stripEl.style.transform = `rotateY(${localDeg.toFixed(2)}deg)`;
        }

        const rad = (cumulativeDeg * Math.PI) / 180;
        const sinA = Math.sin(rad);
        const cosA = Math.cos(rad);
        stripCos[k] = cosA;

        const steepness = Math.abs(sinA);
        const spineProx = Math.max(0, 1 - k / 2.2);
        edgeDark[k] = Math.min(0.65, steepness * 0.44 * bend + spineProx * 0.24);
        const archBell = Math.sin((k / STRIP_COUNT) * Math.PI);
        edgeFrontLight[k] = Math.max(0, cosA * 0.36 * bend * archBell);
        edgeBackLight[k] = Math.max(0, -cosA * 0.36 * bend * archBell);
      }

      // Outer edge boundary (b = STRIP_COUNT)
      {
        const rad = (cumulativeDeg * Math.PI) / 180;
        const steepness = Math.abs(Math.sin(rad));
        edgeDark[STRIP_COUNT] = Math.min(0.55, steepness * 0.38 * bend);
        edgeFrontLight[STRIP_COUNT] = 0;
        edgeBackLight[STRIP_COUNT] = 0;
      }

      // Apply C0-continuous edge ramps & backface culling per strip
      for (let k = 0; k < STRIP_COUNT; k += 1) {
        const cosA = stripCos[k];
        const d0 = edgeDark[k].toFixed(3);
        const d1 = edgeDark[k + 1].toFixed(3);

        const frontFace = frontFaceRefs.current[k];
        const showFront = cosA >= -0.22;
        if (frontFace) {
          frontFace.style.visibility = showFront ? 'visible' : 'hidden';
        }
        if (showFront) {
          const fdl = frontDarkLeftRefs.current[k];
          const fdr = frontDarkRightRefs.current[k];
          const fll = frontLightLeftRefs.current[k];
          const flr = frontLightRightRefs.current[k];
          if (fdl) fdl.style.opacity = d0;
          if (fdr) fdr.style.opacity = d1;
          if (fll) fll.style.opacity = edgeFrontLight[k].toFixed(3);
          if (flr) flr.style.opacity = edgeFrontLight[k + 1].toFixed(3);
        }

        const backFace = backFaceRefs.current[k];
        const showBack = cosA <= 0.22;
        if (backFace) {
          backFace.style.visibility = showBack ? 'visible' : 'hidden';
        }
        if (showBack) {
          // Back face is rotated 180deg around Y, so local left = boundary k+1 and local right = boundary k
          const bdl = backDarkLeftRefs.current[k];
          const bdr = backDarkRightRefs.current[k];
          const bll = backLightLeftRefs.current[k];
          const blr = backLightRightRefs.current[k];
          if (bdl) bdl.style.opacity = d1;
          if (bdr) bdr.style.opacity = d0;
          if (bll) bll.style.opacity = edgeBackLight[k + 1].toFixed(3);
          if (blr) blr.style.opacity = edgeBackLight[k].toFixed(3);
        }
      }

      // Soft cast shadow sweeping over the resting right and left spreads beneath the arching page
      const shadowRight = shadowRightRef.current;
      if (shadowRight) {
        const rightStrength = Math.max(0, Math.min(0.32, bend * (1 - t * 0.85) * 0.34));
        const rightSpread = 16 + (1 - t) * 58;
        shadowRight.style.opacity = rightStrength.toFixed(3);
        shadowRight.style.transform = `scaleX(${(rightSpread / 100).toFixed(3)})`;
      }
      const shadowLeft = shadowLeftRef.current;
      if (shadowLeft) {
        const leftStrength = Math.max(0, Math.min(0.3, bend * (t * 0.95) * 0.34));
        const leftSpread = 16 + t * 58;
        shadowLeft.style.opacity = leftStrength.toFixed(3);
        shadowLeft.style.transform = `scaleX(${(leftSpread / 100).toFixed(3)})`;
      }
    };

    applyFrame(isFwd ? 0 : 1);

    let startTime: number | null = null;
    let rafId = 0;

    const tick = (now: number) => {
      if (startTime === null) {
        startTime = now - 16;
      }
      const elapsed = now - startTime;
      const p = Math.min(1, elapsed / TURN_DURATION_MS);
      const eased = easePaperTurn(p);
      const t = isFwd ? eased : 1 - eased;
      applyFrame(t);

      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        onCompleteRef.current();
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [leafIndex, dir, frontSource, backSource, pageW, pageH, stripW]);

  const renderChain = (k: number): React.ReactNode => {
    const isOuterEdge = k === STRIP_COUNT - 1;
    const isSpineEdge = k === 0;
    const frontFaceW = stripW + (isOuterEdge ? 0 : OVERLAP_PX);
    const backFaceW = stripW + (isSpineEdge ? 0 : OVERLAP_PX);
    const radiusClass = isOuterEdge
      ? 'rounded-r-[14px]'
      : isSpineEdge
        ? 'rounded-l-[2px]'
        : '';
    const backRadiusClass = isOuterEdge
      ? 'rounded-l-[14px]'
      : isSpineEdge
        ? 'rounded-r-[2px]'
        : '';

    return (
      <div
        ref={(el) => {
          stripRefs.current[k] = el;
        }}
        className="bp-turn-strip"
        style={{
          left: k === 0 ? '0px' : `${stripW}px`,
          width: `${stripW}px`,
          height: `${pageH}px`,
        }}
      >
        {/* Front face slice */}
        <div
          ref={(el) => {
            frontFaceRefs.current[k] = el;
          }}
          className={`bp-leaf-face bp-turn-strip-face ${radiusClass}`}
          style={{
            width: `${frontFaceW}px`,
            height: `${pageH}px`,
          }}
        >
          <div ref={(el) => { frontSlotRefs.current[k] = el; }} className="relative w-full h-full" />
          {/* Shading wrapper covers the full face width (including the 1px overlap)
              so the overlap is never left unshaded as a bright vertical seam. */}
          <div
            className="pointer-events-none absolute top-0 left-0 bottom-0"
            style={{ width: `${frontFaceW}px` }}
          >
            <div
              ref={(el) => { frontDarkLeftRefs.current[k] = el; }}
              className="bp-turn-dark-left absolute inset-0"
              style={{ opacity: 0 }}
            />
            <div
              ref={(el) => { frontDarkRightRefs.current[k] = el; }}
              className="bp-turn-dark-right absolute inset-0"
              style={{ opacity: 0 }}
            />
            <div
              ref={(el) => { frontLightLeftRefs.current[k] = el; }}
              className="bp-turn-light-left absolute inset-0"
              style={{ opacity: 0 }}
            />
            <div
              ref={(el) => { frontLightRightRefs.current[k] = el; }}
              className="bp-turn-light-right absolute inset-0"
              style={{ opacity: 0 }}
            />
          </div>
        </div>

        {/* Back face slice (rotated 180deg around stripW/2 so strips align to the exact pixel) */}
        <div
          ref={(el) => {
            backFaceRefs.current[k] = el;
          }}
          className={`bp-leaf-face bp-leaf-back bp-turn-strip-face ${backRadiusClass}`}
          style={{
            width: `${backFaceW}px`,
            height: `${pageH}px`,
            transformOrigin: `${stripW / 2}px center`,
          }}
        >
          <div ref={(el) => { backSlotRefs.current[k] = el; }} className="relative w-full h-full" />
          <div
            className="pointer-events-none absolute top-0 left-0 bottom-0"
            style={{ width: `${backFaceW}px` }}
          >
            <div
              ref={(el) => { backDarkLeftRefs.current[k] = el; }}
              className="bp-turn-dark-left absolute inset-0"
              style={{ opacity: 0 }}
            />
            <div
              ref={(el) => { backDarkRightRefs.current[k] = el; }}
              className="bp-turn-dark-right absolute inset-0"
              style={{ opacity: 0 }}
            />
            <div
              ref={(el) => { backLightLeftRefs.current[k] = el; }}
              className="bp-turn-light-left absolute inset-0"
              style={{ opacity: 0 }}
            />
            <div
              ref={(el) => { backLightRightRefs.current[k] = el; }}
              className="bp-turn-light-right absolute inset-0"
              style={{ opacity: 0 }}
            />
          </div>
        </div>

        {k < STRIP_COUNT - 1 ? renderChain(k + 1) : null}
      </div>
    );
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0"
      style={{
        width: `${pageW * 2}px`,
        height: `${pageH}px`,
        zIndex,
        transformStyle: 'preserve-3d',
      }}
    >
      {/* Cast shadow falling across the resting left page */}
      <div
        ref={shadowLeftRef}
        className="pointer-events-none absolute top-0 origin-right rounded-l-[14px]"
        style={{
          left: '0px',
          width: `${pageW}px`,
          height: `${pageH}px`,
          opacity: 0,
          willChange: 'transform, opacity',
          background:
            'linear-gradient(270deg, rgba(16,12,6,0.68) 0%, rgba(16,12,6,0.28) 42%, rgba(16,12,6,0) 100%)',
          transform: 'scaleX(0.2)',
        }}
      />

      {/* Cast shadow falling across the resting right page */}
      <div
        ref={shadowRightRef}
        className="pointer-events-none absolute top-0 origin-left rounded-r-[14px]"
        style={{
          left: `${pageW}px`,
          width: `${pageW}px`,
          height: `${pageH}px`,
          opacity: 0,
          willChange: 'transform, opacity',
          background:
            'linear-gradient(90deg, rgba(16,12,6,0.68) 0%, rgba(16,12,6,0.28) 42%, rgba(16,12,6,0) 100%)',
          transform: 'scaleX(0.2)',
        }}
      />

      {/* Nested cylindrical 8-strip ribbon anchored at the spine (left: pageW) */}
      <div
        className="absolute top-0"
        style={{
          left: `${pageW}px`,
          width: `${stripW}px`,
          height: `${pageH}px`,
          transformStyle: 'preserve-3d',
          transform: 'translateZ(2px)',
        }}
      >
        {renderChain(0)}
      </div>
    </div>
  );
};
