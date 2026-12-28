import React, { useCallback, useEffect, useRef } from 'react';
import { shouldUseLiteMode } from '../hooks/useLiteMode';
import { APP_IMAGES } from '../lib/images';
import type { AppScreen } from '../types/log';

interface StorybookBackdropProps {
  screen: AppScreen;
  theme: 'light' | 'dark' | 'starry';
}

const SCENE_IMAGE: Record<
  AppScreen,
  { src: string; width: number; height: number; alt: string; outdoor: boolean }
> = {
  splash: {
    ...APP_IMAGES.storybookTownMap,
    alt: 'Animated storybook valley welcome background',
    outdoor: true,
  },
  profile: {
    ...APP_IMAGES.cottageFoxRoom,
    alt: 'Animated cozy fox cottage background',
    outdoor: false,
  },
  quests: {
    ...APP_IMAGES.storybookTownMap,
    alt: 'Animated storybook valley map background',
    outdoor: true,
  },
  capture: {
    ...APP_IMAGES.storyFoxTable,
    alt: 'Animated cozy fox writing desk background',
    outdoor: false,
  },
  passport: {
    ...APP_IMAGES.memoryGardenHill,
    alt: 'Animated sunny memory garden background',
    outdoor: true,
  },
  family: {
    ...APP_IMAGES.storybookTownMap,
    alt: 'Animated storybook valley map background',
    outdoor: true,
  },
};

interface FireflySpec {
  top: string;
  left: string;
  core: number;
  bloom: number;
  halo: number;
  driftX: number;
  driftY: number;
  driftDuration: string;
  driftDelay: string;
  glowDuration: string;
  glowDelay: string;
}

const FIREFLIES: FireflySpec[] = [
  { top: '11%', left: '12%', core: 2, bloom: 5, halo: 11, driftX: 15, driftY: 9, driftDuration: '14.5s', driftDelay: '-2.1s', glowDuration: '4.6s', glowDelay: '-0.8s' },
  { top: '19%', left: '84%', core: 2, bloom: 5, halo: 12, driftX: -14, driftY: 10, driftDuration: '16.2s', driftDelay: '-6.4s', glowDuration: '5.4s', glowDelay: '-2.7s' },
  { top: '34%', left: '22%', core: 1.5, bloom: 4, halo: 10, driftX: 11, driftY: -7, driftDuration: '12.8s', driftDelay: '-9.2s', glowDuration: '3.9s', glowDelay: '-1.5s' },
  { top: '52%', left: '90%', core: 2, bloom: 5, halo: 11, driftX: -16, driftY: 8, driftDuration: '15.4s', driftDelay: '-4.0s', glowDuration: '5.8s', glowDelay: '-3.9s' },
  { top: '72%', left: '14%', core: 2, bloom: 5, halo: 12, driftX: 13, driftY: -9, driftDuration: '17.1s', driftDelay: '-11.3s', glowDuration: '4.9s', glowDelay: '-0.4s' },
  { top: '14%', left: '49%', core: 1.5, bloom: 4, halo: 9, driftX: -10, driftY: 6, driftDuration: '11.6s', driftDelay: '-3.5s', glowDuration: '3.7s', glowDelay: '-2.1s' },
  { top: '65%', left: '66%', core: 2, bloom: 5, halo: 11, driftX: 14, driftY: 8, driftDuration: '15.9s', driftDelay: '-8.7s', glowDuration: '6.2s', glowDelay: '-4.6s' },
  { top: '83%', left: '79%', core: 1.5, bloom: 4, halo: 10, driftX: -12, driftY: -8, driftDuration: '13.4s', driftDelay: '-1.8s', glowDuration: '4.3s', glowDelay: '-1.2s' },
  { top: '28%', left: '71%', core: 1.5, bloom: 4, halo: 9, driftX: 9, driftY: 7, driftDuration: '10.9s', driftDelay: '-5.6s', glowDuration: '4.1s', glowDelay: '-3.1s' },
  { top: '44%', left: '6%', core: 1.5, bloom: 4, halo: 10, driftX: 12, driftY: -6, driftDuration: '14.1s', driftDelay: '-10.4s', glowDuration: '5.1s', glowDelay: '-0.6s' },
  { top: '86%', left: '34%', core: 2, bloom: 5, halo: 11, driftX: -13, driftY: 9, driftDuration: '16.8s', driftDelay: '-7.1s', glowDuration: '6.6s', glowDelay: '-5.2s' },
  { top: '23%', left: '35%', core: 1.5, bloom: 4, halo: 10, driftX: -11, driftY: -8, driftDuration: '12.2s', driftDelay: '-0.9s', glowDuration: '4.5s', glowDelay: '-2.9s' },
];

const CLOUDS = [
  { top: '7%', scale: 1.0, duration: '46s', delay: '-6s', opacity: 0.72 },
  { top: '16%', scale: 0.72, duration: '62s', delay: '-28s', opacity: 0.55 },
  { top: '11%', scale: 0.85, duration: '54s', delay: '-41s', opacity: 0.6 },
];

const BUTTERFLIES = [
  { top: '28%', left: '12%', duration: '18s', delay: '0s', color: '#F59E0B', wing: '#FDE68A' },
  { top: '52%', left: '72%', duration: '22s', delay: '-7s', color: '#EC4899', wing: '#FBCFE8' },
  { top: '70%', left: '30%', duration: '20s', delay: '-13s', color: '#38BDF8', wing: '#BAE6FD' },
];

export const StorybookBackdrop: React.FC<StorybookBackdropProps> = ({ screen, theme }) => {
  const backdropRootRef = useRef<HTMLDivElement | null>(null);
  const butterflyLayerRef = useRef<HTMLDivElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const burstContainerRef = useRef<HTMLDivElement | null>(null);
  const butterflyRefs = useRef<Array<HTMLDivElement | null>>([]);
  const activeFlightsRef = useRef<Map<number, { anim: Animation; timer?: number }>>(new Map());
  const activeKey: AppScreen = screen;
  const isOutdoor = SCENE_IMAGE[activeKey].outdoor;
  const isDark = theme === 'dark' || theme === 'starry';
  const showButterflies = isOutdoor && (!isDark || activeKey === 'quests');

  const emitSparklesAt = useCallback((x: number, y: number, count = 8) => {
    const container = burstContainerRef.current;
    if (!container) return;
    const colors =
      theme === 'starry'
        ? ['#FDE68A', '#F4CE54', '#C4B5FD', '#FFFFFF']
        : ['#F59E0B', '#FB7185', '#10B981', '#FDE68A'];

    for (let i = 0; i < count; i += 1) {
      const dot = document.createElement('span');
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 24 + Math.random() * 40;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;
      dot.className = 'storybook-burst-spark';
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;
      dot.style.backgroundColor = colors[i % colors.length];
      dot.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      dot.style.setProperty('--dy', `${dy.toFixed(1)}px`);
      container.appendChild(dot);
      window.setTimeout(() => dot.remove(), 750);
    }
  }, [theme]);

  // Unified GPU-composited cursor + phone/tablet gyroscope parallax (no React re-renders)
  useEffect(() => {
    const el = layerRef.current;
    if (!el || shouldUseLiteMode()) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId = 0;
    let hasGyroData = false;
    let baseTiltX: number | null = null;
    let baseTiltY: number | null = null;

    const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

    const getScreenAngle = () => {
      if (typeof window.screen?.orientation?.angle === 'number') {
        return window.screen.orientation.angle;
      }
      const legacy = (window as unknown as { orientation?: number }).orientation;
      return typeof legacy === 'number' ? legacy : 0;
    };

    const tick = () => {
      if (document.visibilityState !== 'visible') {
        rafId = 0;
        return;
      }
      const dx = targetX - currentX;
      const dy = targetY - currentY;
      if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) {
        rafId = 0;
        return;
      }
      currentX += dx * 0.12;
      currentY += dy * 0.12;
      el.style.setProperty('--parallax-x', `${currentX.toFixed(2)}px`);
      el.style.setProperty('--parallax-y', `${currentY.toFixed(2)}px`);
      rafId = window.requestAnimationFrame(tick);
    };
    const scheduleTick = () => {
      if (rafId === 0 && document.visibilityState === 'visible') {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleTick();
      } else if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Pause offscreen backdrop loops via IntersectionObserver (e.g. when covered/scrolled away)
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined' && backdropRootRef.current) {
      io = new IntersectionObserver(
        ([entry]) => {
          const asleep = !entry.isIntersecting;
          backdropRootRef.current?.classList.toggle('storybook-asleep', asleep);
          butterflyLayerRef.current?.classList.toggle('storybook-asleep', asleep);
        },
        { rootMargin: '120px' },
      );
      io.observe(backdropRootRef.current);
    }

    const handlePointerMove = (e: PointerEvent) => {
      // Let gyroscope own tilt on touch phones/tablets when active; use cursor on mouse/trackpad
      if (e.pointerType === 'touch' && hasGyroData) return;
      const nx = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1);
      const ny = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1);
      targetX = -nx * 16;
      targetY = -ny * 12;
      scheduleTick();
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (hasGyroData || e.touches.length === 0) return;
      const t = e.touches[0];
      const nx = clamp((t.clientX / window.innerWidth - 0.5) * 2, -1, 1);
      const ny = clamp((t.clientY / window.innerHeight - 0.5) * 2, -1, 1);
      targetX = -nx * 16;
      targetY = -ny * 12;
      scheduleTick();
    };

    const applyTilt = (rawX: number, rawY: number) => {
      if (baseTiltX === null || baseTiltY === null) {
        baseTiltX = rawX;
        baseTiltY = rawY;
      }
      // Gently re-center resting hold angle over time so changing posture stays comfortable
      baseTiltX += (rawX - baseTiltX) * 0.008;
      baseTiltY += (rawY - baseTiltY) * 0.008;

      const deltaX = clamp((rawX - baseTiltX) / 24, -1, 1);
      const deltaY = clamp((rawY - baseTiltY) / 24, -1, 1);
      targetX = -deltaX * 22;
      targetY = -deltaY * 16;
      scheduleTick();
    };

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      hasGyroData = true;
      const angle = ((getScreenAngle() % 360) + 360) % 360;
      let tiltX = e.gamma;
      let tiltY = e.beta;

      if (angle === 90) {
        tiltX = e.beta;
        tiltY = -e.gamma;
      } else if (angle === 270) {
        tiltX = -e.beta;
        tiltY = e.gamma;
      } else if (angle === 180) {
        tiltX = -e.gamma;
        tiltY = -e.beta;
      }
      applyTilt(tiltX, tiltY);
    };

    const handleMotion = (e: DeviceMotionEvent) => {
      if (hasGyroData) return;
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.x === null || acc.y === null) return;
      const angle = ((getScreenAngle() % 360) + 360) % 360;
      // Convert gravity m/s^2 roughly into degree-like range [-24, 24]
      let gx = (acc.x / 9.81) * 45;
      let gy = (acc.y / 9.81) * 45;
      if (angle === 90) {
        const tmp = gx;
        gx = gy;
        gy = -tmp;
      } else if (angle === 270) {
        const tmp = gx;
        gx = -gy;
        gy = tmp;
      } else if (angle === 180) {
        gx = -gx;
        gy = -gy;
      }
      applyTilt(-gx, gy);
    };

    const attachSensors = () => {
      window.addEventListener('deviceorientation', handleOrientation, { passive: true });
      window.addEventListener('devicemotion', handleMotion, { passive: true });
    };

    // iOS 13+ / iPadOS requires DeviceOrientationEvent.requestPermission() from a user gesture
    type PermissionApi = { requestPermission?: () => Promise<'granted' | 'denied'> };
    const orientationApi = typeof DeviceOrientationEvent !== 'undefined'
      ? (DeviceOrientationEvent as unknown as PermissionApi)
      : undefined;
    const needsPermission = typeof orientationApi?.requestPermission === 'function';

    let gestureHooked = false;
    const requestOnFirstTouch = () => {
      if (!needsPermission || !orientationApi?.requestPermission) return;
      void orientationApi
        .requestPermission()
        .then((res) => {
          if (res === 'granted') attachSensors();
        })
        .catch(() => {
          // Denied or unsupported in container
        });
    };

    if (needsPermission) {
      gestureHooked = true;
      window.addEventListener('touchend', requestOnFirstTouch, { once: true, passive: true });
    } else {
      attachSensors();
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      io?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('deviceorientation', handleOrientation);
      window.removeEventListener('devicemotion', handleMotion);
      if (gestureHooked) {
        window.removeEventListener('touchend', requestOnFirstTouch);
      }
    };
  }, []);

  // Playable tap/click sparkles when tapping open areas of the cartoon backdrop
  useEffect(() => {
    const spawnBurst = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('button, a, input, textarea, select, [role="dialog"], article, form, section')
      ) {
        return;
      }
      emitSparklesAt(e.clientX, e.clientY, 8);
    };

    window.addEventListener('pointerdown', spawnBurst, { passive: true });
    return () => window.removeEventListener('pointerdown', spawnBurst);
  }, [theme, emitSparklesAt]);

  // Random, unpredictable butterfly flights to the active milestone medallion & back home
  useEffect(() => {
    if (activeKey !== 'quests' || !showButterflies || shouldUseLiteMode()) return;

    let cancelled = false;
    let scheduleTimer: number | undefined;
    // Captured once so the cleanup below tears down exactly what this run started.
    const flights = activeFlightsRef.current;
    const butterflies = butterflyRefs.current;

    const sendButterflyHome = (idx: number, fromTap = false) => {
      const bfEl = butterflyRefs.current[idx];
      const existing = activeFlightsRef.current.get(idx);
      const curRect = bfEl?.getBoundingClientRect();
      if (existing) {
        if (existing.timer) window.clearTimeout(existing.timer);
        existing.anim.cancel();
      }
      if (!bfEl || !curRect) {
        activeFlightsRef.current.delete(idx);
        return;
      }

      const bf = BUTTERFLIES[idx];
      const parentRect = bfEl.parentElement?.getBoundingClientRect();
      if (!parentRect) {
        activeFlightsRef.current.delete(idx);
        return;
      }

      const homeLeft = parentRect.left + (parseFloat(bf.left) / 100) * parentRect.width;
      const homeTop = parentRect.top + (parseFloat(bf.top) / 100) * parentRect.height;
      const curDx = curRect.left - homeLeft;
      const curDy = curRect.top - homeTop;

      const returnAnim = bfEl.animate(
        [
          { transform: `translate3d(${curDx.toFixed(1)}px, ${curDy.toFixed(1)}px, 0) rotate(${fromTap ? 14 : 8}deg) scale(${fromTap ? 1.22 : 1.08})` },
          { transform: `translate3d(${(curDx * 0.45 + (Math.random() > 0.5 ? 45 : -45)).toFixed(1)}px, ${(curDy * 0.4 - 42).toFixed(1)}px, 0) rotate(-10deg) scale(1.03)` },
          { transform: 'translate3d(0px, 0px, 0) rotate(0deg) scale(1)' },
        ],
        {
          duration: fromTap ? 1350 : 2100 + Math.random() * 900,
          easing: 'cubic-bezier(0.37, 0, 0.25, 1)',
          fill: 'none',
        }
      );

      activeFlightsRef.current.set(idx, { anim: returnAnim });
      returnAnim.onfinish = () => {
        if (cancelled) return;
        const inner = bfEl.firstElementChild as HTMLElement | null;
        if (inner) inner.style.animationPlayState = 'running';
        activeFlightsRef.current.delete(idx);
      };
    };

    const launchVisit = () => {
      if (cancelled) return;
      const scheduleNext = (minMs = 5200, maxMs = 14500) => {
        if (cancelled) return;
        const delay = minMs + Math.random() * (maxMs - minMs);
        scheduleTimer = window.setTimeout(launchVisit, delay);
      };

      // Skip while a dialog modal is open
      if (document.querySelector('[role="dialog"]')) {
        scheduleNext(3500, 6500);
        return;
      }

      const targetEl = document.querySelector('[data-active-milestone="true"]') as HTMLElement | null;
      if (!targetEl) {
        scheduleNext(3500, 6500);
        return;
      }

      const targetRect = targetEl.getBoundingClientRect();
      // Only fly if the active medallion is visible on screen
      const isVisible =
        targetRect.bottom > 40 &&
        targetRect.top < window.innerHeight - 40 &&
        targetRect.right > 20 &&
        targetRect.left < window.innerWidth - 20;

      if (!isVisible) {
        scheduleNext(2800, 5800);
        return;
      }

      // Pick a random idle butterfly
      const idleIndices = BUTTERFLIES.map((_, i) => i).filter(
        (i) => !activeFlightsRef.current.has(i) && Boolean(butterflyRefs.current[i])
      );
      if (idleIndices.length === 0) {
        scheduleNext(4000, 8000);
        return;
      }

      const idx = idleIndices[Math.floor(Math.random() * idleIndices.length)];
      const bfEl = butterflyRefs.current[idx];
      const bf = BUTTERFLIES[idx];
      if (!bfEl || !bfEl.parentElement) {
        scheduleNext(4000, 7000);
        return;
      }

      const parentRect = bfEl.parentElement.getBoundingClientRect();
      const homeX = parentRect.left + (parseFloat(bf.left) / 100) * parentRect.width;
      const homeY = parentRect.top + (parseFloat(bf.top) / 100) * parentRect.height;

      const curRect = bfEl.getBoundingClientRect();
      const startDx = curRect.left - homeX;
      const startDy = curRect.top - homeY;

      // Pick a natural perch spot along the upper/outer rim so it stays clear of the tap center
      const perchAngles = [-2.45, -0.68, 0.38, 2.72];
      const angle = perchAngles[Math.floor(Math.random() * perchAngles.length)] + (Math.random() - 0.5) * 0.4;
      const radius = Math.max(targetRect.width, targetRect.height) * 0.5 + 8;
      const targetCenterX = targetRect.left + targetRect.width / 2;
      const targetCenterY = targetRect.top + targetRect.height / 2;

      const destDx = targetCenterX + Math.cos(angle) * radius - homeX - 14;
      const destDy = targetCenterY + Math.sin(angle) * radius - homeY - 12;

      const arcSide = Math.random() > 0.5 ? 1 : -1;
      const mid1x = startDx + (destDx - startDx) * 0.35 + arcSide * (50 + Math.random() * 55);
      const mid1y = startDy + (destDy - startDy) * 0.28 - (35 + Math.random() * 45);
      const mid2x = startDx + (destDx - startDx) * 0.72 - arcSide * (30 + Math.random() * 40);
      const mid2y = startDy + (destDy - startDy) * 0.8 + (Math.random() - 0.5) * 32;

      // Pause inner ambient float cleanly while flying out on the outer wrapper
      const inner = bfEl.firstElementChild as HTMLElement | null;
      if (inner) inner.style.animationPlayState = 'paused';

      const visitDuration = 2200 + Math.random() * 1100;
      const lingerDuration = 2500 + Math.random() * 2400;

      const flyAnim = bfEl.animate(
        [
          { transform: `translate3d(${startDx.toFixed(1)}px, ${startDy.toFixed(1)}px, 0) rotate(-6deg) scale(1)` },
          { transform: `translate3d(${mid1x.toFixed(1)}px, ${mid1y.toFixed(1)}px, 0) rotate(${arcSide * 14}deg) scale(1.08)`, offset: 0.36 },
          { transform: `translate3d(${mid2x.toFixed(1)}px, ${mid2y.toFixed(1)}px, 0) rotate(${-arcSide * 11}deg) scale(1.12)`, offset: 0.72 },
          { transform: `translate3d(${destDx.toFixed(1)}px, ${destDy.toFixed(1)}px, 0) rotate(${arcSide * 5}deg) scale(1.16)` },
        ],
        {
          duration: visitDuration,
          easing: 'cubic-bezier(0.28, 0.08, 0.25, 1)',
          fill: 'forwards',
        }
      );

      activeFlightsRef.current.set(idx, { anim: flyAnim });

      flyAnim.onfinish = () => {
        if (cancelled) return;
        emitSparklesAt(
          targetCenterX + Math.cos(angle) * radius,
          targetCenterY + Math.sin(angle) * radius,
          6
        );

        const bobAnim = bfEl.animate(
          [
            { transform: `translate3d(${destDx.toFixed(1)}px, ${destDy.toFixed(1)}px, 0) rotate(${arcSide * 4}deg) scale(1.16)` },
            { transform: `translate3d(${(destDx + 5).toFixed(1)}px, ${(destDy - 8).toFixed(1)}px, 0) rotate(${-arcSide * 6}deg) scale(1.2)` },
            { transform: `translate3d(${(destDx - 4).toFixed(1)}px, ${(destDy - 2).toFixed(1)}px, 0) rotate(${arcSide * 7}deg) scale(1.14)` },
            { transform: `translate3d(${destDx.toFixed(1)}px, ${destDy.toFixed(1)}px, 0) rotate(${arcSide * 4}deg) scale(1.16)` },
          ],
          {
            duration: 1400,
            iterations: Math.ceil(lingerDuration / 1400),
            easing: 'ease-in-out',
            fill: 'forwards',
          }
        );

        const returnTimer = window.setTimeout(() => {
          if (cancelled) return;
          sendButterflyHome(idx, false);
        }, lingerDuration);

        activeFlightsRef.current.set(idx, { anim: bobAnim, timer: returnTimer });
      };

      scheduleNext(6500, 15500);
    };

    // Unpredictable first visit so the map feels alive without feeling robotic
    scheduleTimer = window.setTimeout(launchVisit, 2400 + Math.random() * 4200);

    return () => {
      cancelled = true;
      if (scheduleTimer) window.clearTimeout(scheduleTimer);
      for (const [idx, entry] of flights.entries()) {
        if (entry.timer) window.clearTimeout(entry.timer);
        entry.anim.cancel();
        const el = butterflies[idx];
        const inner = el?.firstElementChild as HTMLElement | null;
        if (inner) inner.style.animationPlayState = 'running';
      }
      flights.clear();
    };
  }, [activeKey, showButterflies, theme, emitSparklesAt]);

  const handleButterflyTap = (idx: number, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const bfEl = butterflyRefs.current[idx];
    if (!bfEl) return;
    const rect = bfEl.getBoundingClientRect();
    emitSparklesAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 10);

    const existing = activeFlightsRef.current.get(idx);
    if (existing) {
      if (existing.timer) window.clearTimeout(existing.timer);
      existing.anim.cancel();
    }

    const bf = BUTTERFLIES[idx];
    const parentRect = bfEl.parentElement?.getBoundingClientRect();
    const homeLeft = parentRect ? parentRect.left + (parseFloat(bf.left) / 100) * parentRect.width : rect.left;
    const homeTop = parentRect ? parentRect.top + (parseFloat(bf.top) / 100) * parentRect.height : rect.top;
    const dx = rect.left - homeLeft;
    const dy = rect.top - homeTop;

    const flutterHome = bfEl.animate(
      [
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.24) rotate(12deg)` },
        { transform: `translate3d(${(dx * 0.45 + 32).toFixed(1)}px, ${(dy * 0.45 - 48).toFixed(1)}px, 0) scale(1.06) rotate(-14deg)` },
        { transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)' },
      ],
      {
        duration: 1350,
        easing: 'cubic-bezier(0.28, 0.08, 0.25, 1)',
        fill: 'none',
      }
    );

    activeFlightsRef.current.set(idx, { anim: flutterHome });
    flutterHome.onfinish = () => {
      const inner = bfEl.firstElementChild as HTMLElement | null;
      if (inner) inner.style.animationPlayState = 'running';
      activeFlightsRef.current.delete(idx);
    };
  };

  return (
    <>
      <div
        ref={backdropRootRef}
        aria-hidden="true"
        className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none print:hidden [contain:paint]"
      >
        {/* Full-screen cross-fading cartoon scene layer with parallax & slow Ken Burns drift */}
        <div
          ref={layerRef}
          className="storybook-parallax-stage absolute -inset-8"
        >
          {(Object.keys(SCENE_IMAGE) as AppScreen[]).map((key) => {
            const isCurrent = key === activeKey;
            return (
              <img
                key={key}
                src={SCENE_IMAGE[key].src}
                width={SCENE_IMAGE[key].width}
                height={SCENE_IMAGE[key].height}
                loading={isCurrent ? 'eager' : 'lazy'}
                fetchPriority={isCurrent ? 'high' : 'auto'}
                decoding="async"
                alt=""
                className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ${
                  isCurrent ? 'opacity-100 storybook-kenburns' : 'opacity-0'
                }`}
              />
            );
          })}
        </div>

        {/* Theme tint veil keeping the whole cartoon scene visible & legible */}
        <div
          className={
            theme === 'starry'
              ? 'absolute inset-0 bg-[linear-gradient(180deg,rgba(24,20,66,0.58)_0%,rgba(30,27,75,0.48)_50%,rgba(20,17,58,0.68)_100%)]'
              : theme === 'dark'
                ? 'absolute inset-0 bg-[linear-gradient(180deg,rgba(20,18,28,0.62)_0%,rgba(22,21,30,0.5)_50%,rgba(16,15,24,0.68)_100%)]'
                : 'absolute inset-0 bg-[linear-gradient(180deg,rgba(255,253,248,0.18)_0%,rgba(244,239,229,0.1)_50%,rgba(244,239,229,0.22)_100%)]'
          }
        />

        {/* Animated drifting fluffy clouds (outdoor daytime scenes) */}
        {!isDark && isOutdoor && (
          <div className="absolute inset-0 overflow-hidden">
            {CLOUDS.map((cloud, idx) => (
              <div
                key={idx}
                className="storybook-cloud absolute left-0"
                style={{
                  top: cloud.top,
                  opacity: cloud.opacity,
                  transform: `scale(${cloud.scale})`,
                  animationDuration: cloud.duration,
                  animationDelay: cloud.delay,
                }}
              >
                <svg width="140" height="58" viewBox="0 0 140 58" fill="none">
                  <path
                    d="M28 50h82c12 0 21-8 21-18 0-9-7-17-16-18-3-9-12-14-22-14-10 0-18 5-22 13-3-2-7-3-11-3-10 0-18 7-19 16-8 1-14 7-14 14 0 6 1 10 1 10z"
                    fill="#FFFDF8"
                  />
                </svg>
              </div>
            ))}
          </div>
        )}

        {/* Soft warm window sunbeam glow on indoor scenes */}
        {!isOutdoor && !isDark && (
          <div className="storybook-sunbeam absolute -top-20 right-[-10%] w-[55vw] h-[75vh]" />
        )}

        {/* Layered ambient fireflies — Quest Map in Evening (dark) and Night (starry) modes */}
        {isDark && activeKey === 'quests' && (
          <div
            className={`absolute inset-0 overflow-hidden [contain:paint] ${
              theme === 'starry' ? 'storybook-firefly--starry' : 'storybook-firefly--evening'
            }`}
          >
            {FIREFLIES.map((ff, idx) => (
              <span
                key={idx}
                className="storybook-firefly-drift absolute"
                style={{
                  top: ff.top,
                  left: ff.left,
                  animationDuration: ff.driftDuration,
                  animationDelay: ff.driftDelay,
                  ['--ff-dx' as string]: `${ff.driftX}px`,
                  ['--ff-dy' as string]: `${ff.driftY}px`,
                }}
              >
                <span
                  className="storybook-firefly-glow"
                  style={{
                    width: `${ff.halo}px`,
                    height: `${ff.halo}px`,
                    animationDuration: ff.glowDuration,
                    animationDelay: ff.glowDelay,
                  }}
                >
                  <span
                    className="storybook-firefly-halo"
                    style={{ width: `${ff.halo}px`, height: `${ff.halo}px` }}
                  />
                  <span
                    className="storybook-firefly-bloom"
                    style={{ width: `${ff.bloom}px`, height: `${ff.bloom}px` }}
                  />
                  <span
                    className="storybook-firefly-core"
                    style={{ width: `${ff.core}px`, height: `${ff.core}px` }}
                  />
                </span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Interactive storybook butterflies floating cleanly above medallions (below nav & modals) */}
      {showButterflies && (
        <div
          ref={butterflyLayerRef}
          aria-hidden="true"
          className="fixed inset-0 z-[15] overflow-hidden pointer-events-none select-none print:hidden [contain:paint]"
        >
          {BUTTERFLIES.map((bf, idx) => {
            const wingMain = isDark ? '#FDE68A' : bf.color;
            const wingLower = isDark ? '#FEF3C7' : bf.wing;
            return (
              <div
                key={idx}
                ref={(el) => {
                  butterflyRefs.current[idx] = el;
                }}
                className="absolute"
                style={{ top: bf.top, left: bf.left }}
              >
                <div
                  className="storybook-butterfly"
                  style={{
                    animationDuration: bf.duration,
                    animationDelay: bf.delay,
                  }}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => handleButterflyTap(idx, e)}
                    className="storybook-butterfly-btn pointer-events-auto cursor-pointer p-1 -m-1 bg-transparent border-0"
                    style={{
                      filter: isDark ? 'drop-shadow(0 0 8px rgba(253,230,138,0.78))' : undefined,
                    }}
                  >
                    <svg width="28" height="24" viewBox="0 0 26 22" fill="none" className="storybook-wing-flap">
                      <ellipse cx="8" cy="8" rx="6.5" ry="5.5" transform="rotate(-22 8 8)" fill={wingMain} />
                      <ellipse cx="18" cy="8" rx="6.5" ry="5.5" transform="rotate(22 18 8)" fill={wingMain} />
                      <ellipse cx="9" cy="15" rx="4.2" ry="3.6" transform="rotate(18 9 15)" fill={wingLower} />
                      <ellipse cx="17" cy="15" rx="4.2" ry="3.6" transform="rotate(-18 17 15)" fill={wingLower} />
                      <rect x="12" y="5" width="2" height="12" rx="1" fill="#3B2F2F" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Playable click/tap sparkle burst container */}
      <div
        ref={burstContainerRef}
        aria-hidden="true"
        className="fixed inset-0 z-[18] pointer-events-none overflow-hidden print:hidden"
      />
    </>
  );
};


