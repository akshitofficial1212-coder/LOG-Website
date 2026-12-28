import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Mail,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useLog } from '../context/LogContext';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { COWORK_WEEKLY_LETTER_PROMPT } from '../lib/coworkPrompt';
import { computePassportYearStats, type PassportMediaCard } from '../lib/passportMetrics';
import { CuttingMatBackdrop, LeafShadowOverlay } from './passport/CuttingMatBackdrop';
import { CurvedTurnLeaf } from './passport/CurvedTurnLeaf';
import { BarcodeGraphic } from './passport/PassportArt';
import { PassportCardModal } from './passport/PassportCardModal';
import {
  CoverFrontFace,
  Spread01Left,
  Spread01Right,
  Spread02Left,
  Spread02Right,
  Spread02WallPrintPage,
  Spread03Left,
  Spread03Right,
} from './passport/PassportSpreadsA';
import {
  BackCoverPrintLeft,
  BackCoverSpread,
  Spread04Left,
  Spread04Right,
  Spread05Left,
  Spread05Right,
  Spread06Left,
  Spread06Right,
  Spread07Left,
  Spread07Right,
} from './passport/PassportSpreadsB';

const PAGE_W = 432;
const PAGE_H = 610;
const SPREAD_W = PAGE_W * 2; // 864
const TOTAL_LEAVES = 8; // indices 0..7 => spreadIndex 0 (closed front) .. 8 (closed back + CTA card)

export const PassportScreen: React.FC = () => {
  const {
    profile,
    entries,
    progressMap,
    availableYears,
    theme,
    setScreen,
    pushToast,
    setExternalAudioPlaying,
    exportSummaryJson,
  } = useLog();

  const [selectedYear, setSelectedYear] = useState<number>(
    () => availableYears[0] ?? new Date().getFullYear(),
  );
  const [spreadIndex, setSpreadIndex] = useState(0);
  const spreadIndexRef = useRef(0);
  spreadIndexRef.current = spreadIndex;
  const [turnState, setTurnState] = useState<{ index: number; dir: 'fwd' | 'bwd'; seq: number } | null>(null);
  const turnSeqRef = useRef(0);
  const frontFaceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const backFaceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [wallOpen, setWallOpen] = useState(false);
  const [selectedCard, setSelectedCard] = useState<PassportMediaCard | null>(null);
  const [cardMediaUrl, setCardMediaUrl] = useState('');
  const cardDialogRef = useDialogFocus<HTMLDivElement>(
    Boolean(selectedCard),
    () => setSelectedCard(null),
  );

  // Viewport sizing, zoom multiplier & pan state
  const [viewport, setViewport] = useState<{ vw: number; vh: number }>(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1200,
    vh: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const fitScaleRef = useRef(1);

  // Gesture refs
  const touchStartRef = useRef<{ x: number; y: number; blocked: boolean } | null>(null);
  const touchPanStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchMovedRef = useRef(false);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef(1);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const mouseDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    panStartX: number;
    panStartY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, panStartX: 0, panStartY: 0, moved: false });
  const suppressNextClickRef = useRef(false);

  // Keep selectedYear valid when entries/years change
  useEffect(() => {
    if (availableYears.length > 0 && !availableYears.includes(selectedYear)) {
      setSelectedYear(availableYears[0]);
    }
  }, [availableYears, selectedYear]);

  // Safety fallback in case RAF is throttled in a background tab while a curved turn is active
  useEffect(() => {
    if (!turnState) return;
    const activeSeq = turnState.seq;
    const timer = window.setTimeout(() => {
      setTurnState((curr) => (curr && curr.seq === activeSeq ? null : curr));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [turnState]);

  // Reset external audio flag on unmount
  useEffect(() => {
    return () => {
      setExternalAudioPlaying(false);
    };
  }, [setExternalAudioPlaying]);

  // Manage Blob ObjectURL for active Lightbox media card
  useEffect(() => {
    if (!selectedCard?.mediaBlob) {
      setCardMediaUrl('');
      return;
    }
    const url = URL.createObjectURL(selectedCard.mediaBlob);
    setCardMediaUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedCard]);

  // Track viewport resize
  useEffect(() => {
    const onResize = () => {
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const stats = useMemo(
    () => computePassportYearStats(profile, entries, progressMap, selectedYear),
    [profile, entries, progressMap, selectedYear],
  );

  const isCompact = viewport.vw < 1024;
  const inPlaceWall = isCompact || zoom > 1.05;

  const isClosedFront = spreadIndex === 0;
  const isClosedBack = spreadIndex === TOTAL_LEAVES;

  const fitScale = useMemo(() => {
    const { vw, vh } = viewport;
    const targetW =
      spreadIndex === 2 && wallOpen && !inPlaceWall
        ? 1320
        : vw < 640
          ? isClosedFront
            ? 680
            : 1020
          : 1120;
    const targetH = vh < 680 ? 670 : 730;
    return Math.max(0.32, Math.min(vw / targetW, vh / targetH, 1.12));
  }, [viewport, spreadIndex, wallOpen, inPlaceWall, isClosedFront]);

  const halfFitScale = useMemo(() => {
    const { vw, vh } = viewport;
    return Math.min((vw * 0.92) / PAGE_W, (vh * 0.8) / PAGE_H);
  }, [viewport]);

  const halfFocusZoom = useMemo(
    () => Math.max(1.25, Math.min(2.4, halfFitScale / fitScale)),
    [halfFitScale, fitScale],
  );

  const maxZoom = useMemo(() => Math.max(1.85, halfFocusZoom * 1.35), [halfFocusZoom]);
  const effectiveScale = fitScale * zoom;
  fitScaleRef.current = fitScale;
  panRef.current = pan;
  zoomRef.current = zoom;

  const applySceneTransform = useCallback(
    (nextPan: { x: number; y: number }, nextZoom: number) => {
      const el = sceneRef.current;
      if (!el) return;
      const scale = fitScaleRef.current * nextZoom;
      el.style.transform = `translate3d(${nextPan.x}px, ${nextPan.y}px, 0) scale(${scale})`;
      if (scale < 0.58) {
        el.setAttribute('data-hide-micro', 'true');
      } else {
        el.removeAttribute('data-hide-micro');
      }
    },
    [],
  );

  const clampPan = useCallback(
    (x: number, y: number, z: number) => {
      if (z <= 1.05) return { x: 0, y: 0 };
      const s = fitScale * z;
      const maxX = Math.max(140, SPREAD_W * s * 0.44);
      const maxY = Math.max(90, PAGE_H * s * 0.34);
      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      };
    },
    [fitScale],
  );

  const updateZoom = useCallback(
    (nextZoomRaw: number, nextPan?: { x: number; y: number }) => {
      const nextZoom = Math.max(0.65, Math.min(maxZoom, nextZoomRaw));
      setZoom(nextZoom);
      if (nextZoom <= 1.05) {
        setPan({ x: 0, y: 0 });
      } else if (nextPan) {
        setPan(clampPan(nextPan.x, nextPan.y, nextZoom));
      } else {
        setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
      }
    },
    [clampPan, maxZoom],
  );

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const focusHalfPage = useCallback(
    (side: 'left' | 'right') => {
      if (zoom > 1.08) {
        resetZoom();
        return;
      }
      const isSinglePageView = spreadIndex === 0;
      const targetScale = fitScale * halfFocusZoom;
      const offsetX = isSinglePageView ? 0 : side === 'left' ? 240 * targetScale : -240 * targetScale;
      updateZoom(halfFocusZoom, { x: offsetX, y: 0 });
    },
    [fitScale, halfFocusZoom, resetZoom, spreadIndex, updateZoom, zoom],
  );

  // Desktop-only auto-unfold choreography on Spread 02 (disabled on compact / zoomed mode)
  useEffect(() => {
    if (spreadIndex !== 2) {
      setWallOpen(false);
      return;
    }
    if (inPlaceWall) return;
    const timer = window.setTimeout(() => {
      setWallOpen(true);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [spreadIndex, inPlaceWall]);

  const turnToSpread = useCallback(
    (targetIndex: number) => {
      if (selectedCard) return;
      const prev = spreadIndexRef.current;
      const next = Math.max(0, Math.min(TOTAL_LEAVES, targetIndex));
      if (next === prev) return;
      spreadIndexRef.current = next;

      if (prev === 2 && wallOpen) {
        setWallOpen(false);
      }
      if (zoom <= 1.05) {
        setPan({ x: 0, y: 0 });
      }

      const isSingleStep = Math.abs(next - prev) === 1;
      const turningIndex = next > prev ? prev : next;
      const isInnerLeaf = turningIndex > 0 && turningIndex < TOTAL_LEAVES - 1;
      const isWallOpenOnTurn = turningIndex === 2 && wallOpen && !inPlaceWall;
      const reduceMotion =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
          document.documentElement.classList.contains('lite'));

      if (isSingleStep && isInnerLeaf && !isWallOpenOnTurn && !reduceMotion) {
        const seq = ++turnSeqRef.current;
        setTurnState({ index: turningIndex, dir: next > prev ? 'fwd' : 'bwd', seq });
      } else {
        setTurnState(null);
      }
      setSpreadIndex(next);
    },
    [inPlaceWall, selectedCard, wallOpen, zoom],
  );

  const goNext = useCallback(() => {
    turnToSpread(spreadIndexRef.current + 1);
  }, [turnToSpread]);

  const goPrev = useCallback(() => {
    turnToSpread(spreadIndexRef.current - 1);
  }, [turnToSpread]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedCard) setSelectedCard(null);
        else if (wallOpen && inPlaceWall) setWallOpen(false);
        else if (zoom > 1.05) resetZoom();
        else setScreen('quests');
        return;
      }
      if (selectedCard) return;
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        updateZoom(zoom + 0.25);
      } else if (e.key === '-') {
        e.preventDefault();
        updateZoom(zoom - 0.25);
      } else if (e.key === '0') {
        e.preventDefault();
        resetZoom();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    goNext,
    goPrev,
    inPlaceWall,
    resetZoom,
    selectedCard,
    setScreen,
    updateZoom,
    wallOpen,
    zoom,
  ]);

  const handlePrintBooklet = () => {
    try {
      window.print();
    } catch {
      pushToast({
        title: 'Printing is not supported in this browser view.',
        tone: 'gold',
      });
    }
  };

  const handleCopyWeeklyLetter = useCallback(async () => {
    try {
      const payload = `${COWORK_WEEKLY_LETTER_PROMPT}\n\n---\n\n${exportSummaryJson()}`;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
      } else {
        const ta = document.createElement('textarea');
        ta.value = payload;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      pushToast({
        title: 'Letter copied',
        subtitle: 'Paste into your Cowork agent.',
        tone: 'meadow',
      });
    } catch {
      pushToast({
        title: 'Could not copy letter',
        subtitle: 'Clipboard access is blocked in this browser.',
        tone: 'coral',
      });
    }
  }, [exportSummaryJson, pushToast]);

  // Touch handlers: 2-finger pinch-to-zoom, 1-finger pan (zoomed), horizontal swipe (unzoomed), double-tap focus
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    suppressNextClickRef.current = false;
    if (selectedCard) return;
    const target = e.target as HTMLElement;
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoomRef.current;
      touchStartRef.current = null;
      return;
    }

    if (e.touches.length === 1) {
      const blocked = Boolean(target.closest('[data-no-swipe], input'));
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        blocked,
      };
      touchPanStartRef.current = { ...panRef.current };
      touchMovedRef.current = false;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (selectedCard) return;
    if (e.touches.length === 2 && pinchStartDistRef.current !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchStartDistRef.current > 10) {
        const nextZoomRaw = pinchStartZoomRef.current * (dist / pinchStartDistRef.current);
        const nextZoom = Math.max(0.65, Math.min(maxZoom, nextZoomRaw));
        const nextPan =
          nextZoom <= 1.05
            ? { x: 0, y: 0 }
            : clampPan(panRef.current.x, panRef.current.y, nextZoom);
        zoomRef.current = nextZoom;
        panRef.current = nextPan;
        applySceneTransform(nextPan, nextZoom);
      }
      touchMovedRef.current = true;
      return;
    }

    if (e.touches.length === 1 && touchStartRef.current && !touchStartRef.current.blocked) {
      const dx = e.touches[0].clientX - touchStartRef.current.x;
      const dy = e.touches[0].clientY - touchStartRef.current.y;
      if (Math.hypot(dx, dy) > 8) {
        touchMovedRef.current = true;
      }
      if (zoomRef.current > 1.05) {
        const nextPan = clampPan(
          touchPanStartRef.current.x + dx,
          touchPanStartRef.current.y + dy,
          zoomRef.current,
        );
        panRef.current = nextPan;
        applySceneTransform(nextPan, zoomRef.current);
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2 && pinchStartDistRef.current !== null) {
      pinchStartDistRef.current = null;
      updateZoom(zoomRef.current, panRef.current);
      return;
    }

    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.blocked || selectedCard) return;

    if (zoomRef.current > 1.05 && touchMovedRef.current) {
      setPan(panRef.current);
      return;
    }

    const endTouch = e.changedTouches[0];
    if (!endTouch) return;

    const dx = endTouch.clientX - start.x;
    const dy = endTouch.clientY - start.y;

    if (zoomRef.current <= 1.05 && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      if (dx < 0) goNext();
      else goPrev();
      return;
    }

    // Double-tap half-page focus (only if finger didn't drag and didn't tap a button)
    const target = e.target as HTMLElement;
    if (!touchMovedRef.current && !target.closest('button, [role="button"], a, input, [data-no-swipe]')) {
      const now = Date.now();
      const prev = lastTapRef.current;
      if (
        prev &&
        now - prev.time < 300 &&
        Math.hypot(endTouch.clientX - prev.x, endTouch.clientY - prev.y) < 44
      ) {
        lastTapRef.current = null;
        suppressNextClickRef.current = true;
        focusHalfPage(endTouch.clientX < viewport.vw / 2 ? 'left' : 'right');
      } else {
        lastTapRef.current = { time: now, x: endTouch.clientX, y: endTouch.clientY };
      }
    }
  };

  // Mouse pan when zoomed
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    suppressNextClickRef.current = false;
    if (e.pointerType !== 'mouse' || zoomRef.current <= 1.05 || selectedCard) return;
    if ((e.target as HTMLElement).closest('button, input, a, [data-no-swipe]')) return;
    mouseDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      panStartX: panRef.current.x,
      panStartY: panRef.current.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!mouseDragRef.current.active) return;
    const dx = e.clientX - mouseDragRef.current.startX;
    const dy = e.clientY - mouseDragRef.current.startY;
    if (Math.hypot(dx, dy) > 8) {
      mouseDragRef.current.moved = true;
    }
    const nextPan = clampPan(
      mouseDragRef.current.panStartX + dx,
      mouseDragRef.current.panStartY + dy,
      zoomRef.current,
    );
    panRef.current = nextPan;
    applySceneTransform(nextPan, zoomRef.current);
  };

  const handlePointerUp = () => {
    if (mouseDragRef.current.active && mouseDragRef.current.moved) {
      suppressNextClickRef.current = true;
      setPan(panRef.current);
    }
    mouseDragRef.current.active = false;
  };

  const handleStageDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (selectedCard) return;
    if ((e.target as HTMLElement).closest('button, [role="button"], a, input, [data-no-swipe]')) return;
    suppressNextClickRef.current = true;
    focusHalfPage(e.clientX < viewport.vw / 2 ? 'left' : 'right');
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (selectedCard || zoom > 1.05) return;
    if ((e.target as HTMLElement).closest('button, [role="button"], a, input, [data-no-swipe]')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    if (relX < rect.width * 0.44) goPrev();
    else goNext();
  };

  // The book stage is a pointer surface (click left/right half, double-click to
  // zoom). Arrow-key navigation stays in the single window keydown handler above
  // so pressing Left/Right never double-turns two spreads at once.
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stageHandlersRef = useRef({ handleStageClick, handleStageDoubleClick });
  stageHandlersRef.current = { handleStageClick, handleStageDoubleClick };
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onClick = (e: MouseEvent) =>
      stageHandlersRef.current.handleStageClick(e as unknown as React.MouseEvent<HTMLDivElement>);
    const onDblClick = (e: MouseEvent) =>
      stageHandlersRef.current.handleStageDoubleClick(e as unknown as React.MouseEvent<HTMLDivElement>);
    el.addEventListener('click', onClick);
    el.addEventListener('dblclick', onDblClick);
    return () => {
      el.removeEventListener('click', onClick);
      el.removeEventListener('dblclick', onDblClick);
    };
  }, []);

  // Horizontal book centering shift depending on closed / open / unfolded / back-cover states
  const bookShiftX = useMemo(() => {
    if (spreadIndex === 0) return -PAGE_W / 2; // center the closed front cover
    if (spreadIndex === 2 && wallOpen && !inPlaceWall) return -154; // center 3-panel desktop wall foldout
    if (spreadIndex === TOTAL_LEAVES) return 0; // center BackCoverSpread (left cloth cover + right Next Chapter card)
    return 0;
  }, [spreadIndex, wallOpen, inPlaceWall]);

  const leaves = useMemo(
    () => [
      {
        front: <CoverFrontFace stats={stats} theme={theme} onOpen={() => turnToSpread(1)} />,
        back: <Spread01Left stats={stats} theme={theme} />,
      },
      {
        front: <Spread01Right stats={stats} theme={theme} />,
        back: <Spread02Left stats={stats} theme={theme} />,
      },
      {
        front: (
          <Spread02Right
            stats={stats}
            theme={theme}
            wallOpen={wallOpen}
            inPlaceWall={inPlaceWall}
            onToggleWall={() => setWallOpen((v) => !v)}
            onSelectCard={(card) => setSelectedCard(card)}
            onStartCapture={() => setScreen('capture')}
          />
        ),
        back: <Spread03Left stats={stats} theme={theme} />,
      },
      {
        front: <Spread03Right stats={stats} theme={theme} />,
        back: <Spread04Left stats={stats} theme={theme} progressMap={progressMap} />,
      },
      {
        front: <Spread04Right stats={stats} theme={theme} onOpenMap={() => setScreen('quests')} />,
        back: <Spread05Left stats={stats} theme={theme} />,
      },
      {
        front: <Spread05Right stats={stats} theme={theme} />,
        back: (
          <Spread06Left
            stats={stats}
            theme={theme}
            profile={profile}
            onPlaybackChange={setExternalAudioPlaying}
            onAudioError={(msg) => pushToast({ title: msg, tone: 'coral' })}
          />
        ),
      },
      {
        front: <Spread06Right stats={stats} theme={theme} />,
        back: <Spread07Left stats={stats} theme={theme} />,
      },
      {
        front: <Spread07Right stats={stats} theme={theme} />,
        back: <BackCoverPrintLeft stats={stats} theme={theme} />,
      },
    ],
    [
      stats,
      theme,
      wallOpen,
      inPlaceWall,
      progressMap,
      profile,
      setExternalAudioPlaying,
      pushToast,
      turnToSpread,
      setScreen,
    ],
  );

  return (
    <div
      className="passport-print-root fixed inset-0 z-40 overflow-hidden select-none"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Interactive Screen Workspace (hidden when printing PDF booklet) */}
      <div className="relative w-full h-full print:hidden">
        <h1 className="sr-only">Yearly Passport</h1>
        <CuttingMatBackdrop />

        {/* Safe-area Top HUD: Back, Year Switcher, Zoom Pill & Export Actions */}
        <header className="safe-top-bar fixed top-0 left-0 right-0 z-50 px-3 sm:px-5 md:px-6 lg:px-8 pb-2 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          {/* Left: Back + Year Switcher */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => setScreen('quests')}
              aria-label="Back to Quest Map"
              className="min-h-[44px] px-3 rounded-full bg-black/35 hover:bg-black/50 text-[#FFFDF8] flex items-center gap-1.5 backdrop-blur-md border border-white/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline bp-font-sans text-xs font-bold">Quest Map</span>
            </button>

            {availableYears.length > 1 && (
              <>
                <label className="sr-only" htmlFor="passport-year-select">
                  Passport year
                </label>
                <select
                  id="passport-year-select"
                  value={selectedYear}
                  onChange={(e) => {
                    const nextYr = Number(e.target.value);
                    if (Number.isFinite(nextYr)) {
                      setSelectedYear(nextYr);
                      setSpreadIndex(0);
                      setWallOpen(false);
                      setSelectedCard(null);
                    }
                  }}
                  aria-label="Choose passport year"
                  className="min-h-[44px] pl-3.5 pr-7 rounded-full bg-black/35 hover:bg-black/50 text-[#FFFDF8] bp-font-mono text-xs font-semibold tabular-nums backdrop-blur-md border border-white/15 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4CE54]"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr} className="bg-[#1b1b18] text-white">
                      {yr}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          {/* Right: Floating Zoom Pill + Letter (Cowork) */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => void handleCopyWeeklyLetter()}
              aria-label="Copy letter prompt and summary for Cowork"
              className="min-h-[44px] px-3 rounded-full bg-black/35 hover:bg-black/50 text-[#FFFDF8] flex items-center gap-1.5 backdrop-blur-md border border-white/15 transition-colors cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span className="bp-font-sans text-xs font-bold">Letter</span>
            </button>
            <div className="flex items-center rounded-full bg-black/35 backdrop-blur-md border border-white/15 p-1 text-white">
              <button
                type="button"
                onClick={() => updateZoom(zoom - 0.25)}
                aria-label="Zoom out"
                disabled={zoom <= 0.68}
                className="min-w-[36px] min-h-[36px] rounded-full hover:bg-white/12 disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetZoom}
                aria-label="Reset passport zoom to fit screen"
                className="min-h-[36px] px-2.5 rounded-full hover:bg-white/12 bp-font-mono text-[11px] font-medium tabular-nums flex items-center gap-1 cursor-pointer"
              >
                {Math.abs(zoom - 1) < 0.05 ? (
                  <span>Fit</span>
                ) : (
                  <>
                    <RotateCcw className="w-3 h-3" />
                    <span>{Math.round(zoom * 100)}%</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => updateZoom(zoom + 0.25)}
                aria-label="Zoom in"
                disabled={zoom >= maxZoom - 0.02}
                className="min-w-[36px] min-h-[36px] rounded-full hover:bg-white/12 disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Centered 3D Passport Stage */}
        <div
          ref={stageRef}
          className="relative z-10 w-full h-full flex items-center justify-center"
          role="region"
          aria-label="Passport pages — use the Left and Right arrow keys to turn a page"
        >
          <div
            ref={sceneRef}
            className={`bp-book-scene relative flex items-center justify-center ${
              zoom <= 1.05 ? 'transition-transform duration-500 ease-out motion-reduce:transition-none' : ''
            }`}
            data-hide-micro={effectiveScale < 0.58 ? 'true' : undefined}
            style={{
              width: `${SPREAD_W}px`,
              height: `${PAGE_H}px`,
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${effectiveScale})`,
              transformOrigin: 'center center',
            }}
          >
            {/* Ambient ground contact shadow under book (compositor-only transform, zero blur filter) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[14px] left-0 h-[610px] rounded-[24px] transition-transform duration-500 ease-out"
              style={{
                width: `${SPREAD_W}px`,
                background:
                  'radial-gradient(ellipse 48% 46% at 50% 50%, rgba(0,0,0,0.44) 0%, rgba(0,0,0,0.22) 60%, rgba(0,0,0,0) 100%)',
                transform: isClosedFront
                  ? 'translate3d(0px, 0px, 0) scaleX(0.56)'
                  : spreadIndex === 2 && wallOpen && !inPlaceWall
                    ? 'translate3d(-154px, 0px, 0) scaleX(1.34)'
                    : 'translate3d(0px, 0px, 0) scaleX(1)',
                transformOrigin: 'center center',
              }}
            />

            {/* Entrance wrapper separated from bookShiftX translateX so CSS animation never overrides centering */}
            <div
              className={isClosedFront ? 'bp-cover-enter relative' : 'relative'}
              style={{
                width: `${SPREAD_W}px`,
                height: `${PAGE_H}px`,
                transformStyle: 'preserve-3d',
              }}
            >
            {/* Sliding 3D Book Shell */}
            <div
              className="bp-book-shell relative"
              style={{
                width: `${SPREAD_W}px`,
                height: `${PAGE_H}px`,
                transform: `translateX(${bookShiftX}px)`,
              }}
            >
              {/* Minimal Paper Peeking Tabs (100% live child data, zero photographic stickers) */}
              {/* Top peeking chapter bookmark tab */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[-30px] left-0 w-[144px] h-[96px] rounded-[6px] bg-[#ebe6da] border border-black/10 shadow-[0_6px_14px_rgba(0,0,0,0.22)] p-2.5 transition-[transform,opacity] duration-500"
                style={{
                  transform: `translate3d(${isClosedBack ? '240px' : '502px'}, 0, 0) rotate(-2deg)`,
                  zIndex: 0,
                  opacity: spreadIndex === 5 || isClosedFront ? 0 : 1,
                }}
              >
                <div className="bp-font-mono text-[7px] tracking-[0.14em] text-[#1B6B42] uppercase">
                  CHAPTER BOOKMARK
                </div>
                <div className="bp-font-serif italic text-[13px] text-[#1c1b18] mt-1 truncate">
                  {stats.childName} · {stats.selectedYear}
                </div>
              </div>

              {/* Bottom peeking family keepsake ticket */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[-38px] left-0 w-[156px] h-[96px] rounded-[5px] bg-[#ebeff2] shadow-[0_8px_18px_rgba(0,0,0,0.26)] p-3 flex flex-col justify-end gap-1 transition-[transform,opacity] duration-500"
                style={{
                  transform: `translate3d(${isClosedBack ? '108px' : '646px'}, 0, 0) rotate(2deg)`,
                  zIndex: 0,
                  opacity: spreadIndex === 6 || isClosedFront ? 0 : 1,
                }}
              >
                <span className="bp-font-mono text-[6px] tracking-[0.12em] text-[#4e555e] text-center uppercase truncate">
                  {stats.totalEntries} MEMORIES · {stats.unlockedMilestonesCount} QUESTS
                </span>
                <BarcodeGraphic className="w-full h-[20px]" bars={32} />
              </div>

              {/* Closed-front minimal paper "Hello, I am [Name]" tag + ribbon tab */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-[-34px] top-[190px] w-[108px] rounded-[8px] bg-[#F4CE54] px-3 py-2.5 shadow-[0_8px_18px_rgba(0,0,0,0.26)] rotate-[-4deg] transition-opacity duration-500 text-center"
                style={{
                  zIndex: 0,
                  opacity: isClosedFront ? 1 : 0,
                }}
              >
                <div className="bp-font-mono text-[7px] tracking-[0.14em] text-[#17281e] uppercase">
                  KEEPSAKE
                </div>
                <div className="bp-font-display text-[16px] text-[#17281e] leading-tight tabular-nums">
                  {stats.selectedYear}
                </div>
              </div>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-[-44px] bottom-[34px] w-[124px] h-[132px] rounded-[11px] bg-white p-[5px] shadow-[0_12px_24px_rgba(0,0,0,0.3)] rotate-[-8deg] transition-opacity duration-500"
                style={{
                  zIndex: 0,
                  opacity: isClosedFront ? 1 : 0,
                }}
              >
                <div className="w-full h-full rounded-[8px] overflow-hidden border border-[#e14b66]/25 flex flex-col">
                  <div className="h-[34px] bg-[#d94d67] flex items-center justify-center bp-font-display text-[12px] text-white tracking-[0.06em]">
                    HELLO
                  </div>
                  <div className="flex-1 bg-[#f9f8f5] flex items-center justify-center px-2">
                    <span className="bp-font-hand text-[15px] font-bold text-[#1c1b18] truncate">
                      {stats.childName}
                    </span>
                  </div>
                  <div className="h-[10px] bg-[#d94d67]" />
                </div>
              </div>

              {/* Thick stacked paper edge visible along bottom when open */}
              {!isClosedFront && !isClosedBack && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[4px] right-[4px] bottom-[-6px] h-[8px] rounded-b-[14px] bg-[linear-gradient(180deg,#d8d3c9_0%,#b9b3a7_100%)]"
                  style={{ zIndex: 0 }}
                />
              )}

              {/* The 8 Flippable 3D Leaves anchored at the spine (left: PAGE_W) */}
              {leaves.map((leaf, i) => {
                const flipped = i < spreadIndex;
                const zIndex = flipped ? i + 1 : TOTAL_LEAVES - i + 10;
                const isInnerLeaf = i > 0 && i < TOTAL_LEAVES - 1;
                const isInnerFront = i > 0;
                const isInnerBack = i < TOTAL_LEAVES - 1;
                const isCurvedTurning = isInnerLeaf && turnState?.index === i;
                const effectiveZ = i === 2 && spreadIndex === 2 && wallOpen && !inPlaceWall ? 50 : zIndex;
                // Keep only the active spread and immediate neighbor leaves visible to avoid painting/compositing buried 3D layers
                const isNearActiveSpread = i >= spreadIndex - 2 && i <= spreadIndex + 1;

                return (
                  <div
                    key={i}
                    className={`bp-leaf${isInnerLeaf ? ' bp-leaf-paper' : ''}${
                      isCurvedTurning ? ' bp-leaf-hidden-turning' : ''
                    }${!isNearActiveSpread ? ' bp-leaf-no-transition bp-leaf-parked' : ''} absolute top-0`}
                    style={{
                      left: `${PAGE_W}px`,
                      width: `${PAGE_W}px`,
                      height: `${PAGE_H}px`,
                      transform: flipped ? 'rotateY(-180deg)' : 'rotateY(0deg)',
                      zIndex: effectiveZ,
                      visibility: isNearActiveSpread && !isCurvedTurning ? 'visible' : 'hidden',
                      pointerEvents:
                        !isClosedBack &&
                        !isCurvedTurning &&
                        ((flipped && i === spreadIndex - 1) || (!flipped && i === spreadIndex))
                          ? 'auto'
                          : 'none',
                    }}
                  >
                    <div className="bp-leaf-face absolute inset-0">
                      <div
                        ref={(el) => {
                          frontFaceRefs.current[i] = el;
                        }}
                        className="relative w-full h-full"
                      >
                        {leaf.front}
                        {isInnerFront && (
                          <div
                            aria-hidden="true"
                            className="bp-paper-bulge-right pointer-events-none absolute inset-0 z-20 rounded-[inherit]"
                          />
                        )}
                      </div>
                    </div>
                    <div className="bp-leaf-face bp-leaf-back absolute inset-0">
                      <div
                        ref={(el) => {
                          backFaceRefs.current[i] = el;
                        }}
                        className="relative w-full h-full"
                      >
                        {leaf.back}
                        {isInnerBack && (
                          <div
                            aria-hidden="true"
                            className="bp-paper-bulge-left pointer-events-none absolute inset-0 z-20 rounded-[inherit]"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* 8-strip nested CSS 3D cylindrical ribbon rendered while an inner leaf turns */}
              {turnState && (
                <CurvedTurnLeaf
                  key={turnState.seq}
                  leafIndex={turnState.index}
                  dir={turnState.dir}
                  frontSource={frontFaceRefs.current[turnState.index]}
                  backSource={backFaceRefs.current[turnState.index]}
                  pageW={PAGE_W}
                  pageH={PAGE_H}
                  zIndex={46}
                  onComplete={() => {
                    const completedSeq = turnState.seq;
                    setTurnState((curr) => (curr && curr.seq === completedSeq ? null : curr));
                  }}
                />
              )}

              {/* Back Cover + Next Chapter Action Card when on Spread 8 */}
              {isClosedBack && (
                <div
                  data-no-swipe="true"
                  className="absolute inset-0 z-40 animate-pop-in"
                >
                  <BackCoverSpread
                    stats={stats}
                    theme={theme}
                    onReplay={() => turnToSpread(0)}
                    onContinueJaya={() => setScreen('capture')}
                    onPrintBooklet={handlePrintBooklet}
                    onBackToMap={() => setScreen('quests')}
                  />
                </div>
              )}
            </div>
            </div>
          </div>
        </div>

        <LeafShadowOverlay paused={Boolean(turnState)} />

        {/* Quiet edge flip chevrons */}
        {spreadIndex > 0 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous passport page"
            className="fixed left-3 lg:left-6 top-1/2 -translate-y-1/2 z-50 w-11 h-11 rounded-full bg-black/25 hover:bg-black/45 text-white/85 hover:text-white flex items-center justify-center backdrop-blur-xs transition-all cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        {spreadIndex < TOTAL_LEAVES && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next passport page"
            className="fixed right-3 lg:right-6 top-1/2 -translate-y-1/2 z-50 w-11 h-11 rounded-full bg-black/25 hover:bg-black/45 text-white/85 hover:text-white flex items-center justify-center backdrop-blur-xs transition-all cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Lightbox Modal when clicking any Polaroid Memory Card on Spread 02 */}
        <PassportCardModal
          selectedCard={selectedCard}
          cardMediaUrl={cardMediaUrl}
          cardDialogRef={cardDialogRef}
          profile={profile}
          selectedYear={selectedYear}
          onClose={() => setSelectedCard(null)}
          pushToast={pushToast}
        />
      </div>

      {/* Hidden Sequential 17-Page Printable Booklet Layout (shown only inside @media print) */}
      <div className="hidden print:block passport-print-book" aria-hidden="true">
        <div className="passport-print-page">
          <CoverFrontFace stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread01Left stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread01Right stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread02Left stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread02Right
            stats={stats}
            theme={theme}
            printMode
            wallOpen={false}
            inPlaceWall={false}
            onToggleWall={() => {}}
            onSelectCard={() => {}}
          />
        </div>
        <div className="passport-print-page">
          <Spread02WallPrintPage stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread03Left stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread03Right stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread04Left stats={stats} theme={theme} progressMap={progressMap} printMode />
        </div>
        <div className="passport-print-page">
          <Spread04Right stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread05Left stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread05Right stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread06Left
            stats={stats}
            theme={theme}
            profile={profile}
            printMode
            onPlaybackChange={() => {}}
            onAudioError={() => {}}
          />
        </div>
        <div className="passport-print-page">
          <Spread06Right stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread07Left stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <Spread07Right stats={stats} theme={theme} printMode />
        </div>
        <div className="passport-print-page">
          <BackCoverPrintLeft stats={stats} theme={theme} printMode />
        </div>
      </div>
    </div>
  );
};
