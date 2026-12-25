import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useLog } from '../context/LogContext';
import { CuttingMatBackdrop, LeafShadowOverlay } from './passport/CuttingMatBackdrop';
import {
  BarcodeGraphic,
  DotMatrixSLogo,
  LeatherGrainOverlay,
} from './passport/PassportArt';
import {
  CoverFrontFace,
  Spread01Left,
  Spread01Right,
  Spread02Left,
  Spread02Right,
  Spread03Left,
  Spread03Right,
  type PassportAppCard,
} from './passport/PassportSpreadsA';
import {
  Spread04Left,
  Spread04Right,
  Spread05Left,
  Spread05Right,
  Spread06Left,
  Spread06Right,
  Spread07Left,
  Spread07Right,
} from './passport/PassportSpreadsB';

const PAGE_W = 480;
const PAGE_H = 610;
const SPREAD_W = PAGE_W * 2; // 960
const TOTAL_LEAVES = 8; // indices 0..7 => spreadIndex 0 (closed front) .. 8 (closed back + CTA card)

const WHALE_STICKER = '/src/assets/images/bp_whale_sticker_1798182432440.jpg';
const WEDNESDAY_POSTCARD = '/src/assets/images/bp_wednesday_postcard_1798182432172.jpg';

export const PassportScreen: React.FC = () => {
  const { setScreen } = useLog();
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [wallOpen, setWallOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState<PassportAppCard | null>(null);
  const [scale, setScale] = useState(1);
  const touchStartXRef = useRef<number | null>(null);

  // Dynamically fit the exact 960×610 (or unfolded 1260×610) passport onto any viewport
  useEffect(() => {
    const computeScale = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const targetW = spreadIndex === 2 && wallOpen ? 1360 : 1140;
      const targetH = 740;
      const next = Math.min(vw / targetW, vh / targetH, 1.12);
      setScale(Math.max(0.32, next));
    };
    computeScale();
    window.addEventListener('resize', computeScale);
    return () => window.removeEventListener('resize', computeScale);
  }, [spreadIndex, wallOpen]);

  // Video choreography (00:07 → 00:08): auto-unfold "THE WALL" shortly after turning onto Spread 02
  useEffect(() => {
    if (spreadIndex !== 2) {
      setWallOpen(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setWallOpen(true);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [spreadIndex]);

  const goNext = useCallback(() => {
    if (selectedApp) return;
    setSpreadIndex((prev) => Math.min(TOTAL_LEAVES, prev + 1));
  }, [selectedApp]);

  const goPrev = useCallback(() => {
    if (selectedApp) return;
    setSpreadIndex((prev) => Math.max(0, prev - 1));
  }, [selectedApp]);

  // Keyboard navigation (ArrowLeft / ArrowRight / Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedApp) setSelectedApp(null);
        else setScreen('quests');
        return;
      }
      if (selectedApp) return;
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, selectedApp, setScreen]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const dx = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 42) return;
    if (dx < 0) goNext();
    else goPrev();
  };

  // Horizontal book centering shift depending on closed / open / unfolded / back-cover states
  const bookShiftX = useMemo(() => {
    if (spreadIndex === 0) return -PAGE_W / 2; // center the closed right-half cover
    if (spreadIndex === 2 && wallOpen) return -154; // center 3-panel unfolded THE WALL spread
    if (spreadIndex === TOTAL_LEAVES) return PAGE_W / 2; // center the closed left-half back cover
    return 0;
  }, [spreadIndex, wallOpen]);

  // Clicking on the left or right half of the open passport flips pages naturally
  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (selectedApp) return;
    if ((e.target as HTMLElement).closest('button, [role="button"], a')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    if (relX < rect.width * 0.44) goPrev();
    else goNext();
  };

  const leaves = [
    {
      front: <CoverFrontFace onOpen={() => setSpreadIndex(1)} />,
      back: <Spread01Left />,
    },
    {
      front: <Spread01Right />,
      back: <Spread02Left />,
    },
    {
      front: (
        <Spread02Right
          wallOpen={wallOpen}
          onToggleWall={() => setWallOpen((v) => !v)}
          onSelectApp={(app) => setSelectedApp(app)}
        />
      ),
      back: <Spread03Left />,
    },
    {
      front: <Spread03Right />,
      back: <Spread04Left />,
    },
    {
      front: <Spread04Right />,
      back: <Spread05Left />,
    },
    {
      front: <Spread05Right />,
      back: <Spread06Left />,
    },
    {
      front: <Spread06Right />,
      back: <Spread07Left />,
    },
    {
      front: <Spread07Right />,
      back: (
        <div
          onClick={() => setSpreadIndex(0)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setSpreadIndex(0);
            }
          }}
          aria-label="Replay passport from front cover"
          className="relative w-full h-full bp-leather-back rounded-l-[16px] rounded-r-[4px] overflow-hidden cursor-pointer select-none shadow-[0_28px_60px_rgba(6,20,12,0.52),0_8px_18px_rgba(6,20,12,0.36)] border-l border-t border-b border-white/10"
        >
          <LeatherGrainOverlay id="bp-back-leather" opacity={0.32} />
          <div
            aria-hidden="true"
            className="absolute right-[26px] top-0 bottom-0 w-[11px] bg-[linear-gradient(90deg,rgba(12,18,52,0.45)_0%,rgba(52,70,150,0.2)_55%,rgba(12,18,52,0.58)_100%)]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-[10px] right-[40px] rounded-l-[10px] border border-dashed border-[#c7d3ff]/20 pointer-events-none"
          />
          <div className="absolute inset-0 flex items-center justify-center pr-[20px]">
            <DotMatrixSLogo variant="deboss" />
          </div>
          <div className="absolute bottom-[36px] left-0 right-0 flex justify-center pr-[20px]">
            <span className="bp-font-mono text-[8.5px] tracking-[0.18em] bp-foil-text uppercase">
              AI STUDIO BUILDER PASSPORT
            </span>
          </div>
        </div>
      ),
    },
  ];

  const isClosedFront = spreadIndex === 0;
  const isClosedBack = spreadIndex === TOTAL_LEAVES;

  return (
    <div
      className="fixed inset-0 z-40 overflow-hidden select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Full-viewport green self-healing cutting mat + 20cm ruler */}
      <CuttingMatBackdrop />

      {/* Minimal discreet back button tucked cleanly top-left to return to LOG */}
      <button
        type="button"
        onClick={() => setScreen('quests')}
        aria-label="Back to Quest Map"
        className="fixed top-3 left-3 z-50 w-9 h-9 rounded-full bg-black/22 hover:bg-black/38 text-white/85 flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
      </button>

      {/* Main Centered 3D Passport Stage */}
      <div
        className="relative z-10 w-full h-full flex items-center justify-center"
        onClick={handleStageClick}
      >
        <div
          className="bp-book-scene relative flex items-center justify-center"
          style={{
            width: `${SPREAD_W}px`,
            height: `${PAGE_H}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
          }}
        >
          {/* Ambient ground contact shadow under book */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[18px] h-[596px] rounded-[18px] bg-black/32 transition-all duration-700"
            style={{
              width: isClosedFront || isClosedBack ? `${PAGE_W}px` : `${SPREAD_W}px`,
              left: isClosedFront || isClosedBack
                ? `${PAGE_W / 2}px`
                : spreadIndex === 2 && wallOpen
                  ? '-154px'
                  : '0px',
              filter: 'blur(24px)',
            }}
          />

          {/* Sliding 3D Book Shell */}
          <div
            className={`bp-book-shell relative ${isClosedFront ? 'bp-cover-enter' : ''}`}
            style={{
              width: `${SPREAD_W}px`,
              height: `${PAGE_H}px`,
              transform: `translateX(${bookShiftX}px)`,
            }}
          >
            {/* Peeking tabs tucked behind the passport pages (exact positions from video) */}
            {/* Top peeking "Greetings from" postcard tab */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[-34px] w-[142px] h-[160px] rounded-[4px] bg-[#ebe8e0] shadow-[0_6px_14px_rgba(0,0,0,0.22)] p-1.5 rotate-[-2deg] overflow-hidden transition-all duration-700"
              style={{
                left: isClosedBack ? '248px' : '502px',
                zIndex: 0,
                opacity: spreadIndex === 5 ? 0 : 1,
              }}
            >
              {!isClosedBack && (
                <div className="w-full h-full overflow-hidden rounded-[2px] relative">
                  <img
                    src={WEDNESDAY_POSTCARD}
                    alt=""
                    className="w-full h-full object-cover opacity-80"
                  />
                  <span className="absolute top-1 left-1.5 bp-font-serif text-[12px] text-[#283834] font-semibold">
                    Greetings from
                  </span>
                </div>
              )}
            </div>

            {/* Bottom peeking white ADMIT ONE barcode ticket */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[-44px] w-[150px] h-[120px] rounded-[5px] bg-[#ebeff2] shadow-[0_8px_18px_rgba(0,0,0,0.26)] p-3 flex flex-col justify-end gap-1 rotate-[2deg] transition-all duration-700"
              style={{
                left: isClosedBack ? '100px' : '646px',
                zIndex: 0,
                opacity: spreadIndex === 6 ? 0 : 1,
              }}
            >
              {!isClosedBack && (
                <>
                  <span className="bp-font-mono text-[6px] tracking-[0.12em] text-[#4e555e] text-center">
                    2 SHIPPED · REPEAT SHIPPER
                  </span>
                  <BarcodeGraphic className="w-full h-[22px]" bars={32} />
                </>
              )}
            </div>

            {/* Closed-front peeking stickers on right edge (whale + red HELLO nametag) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-[-30px] top-[198px] w-[120px] rotate-[-4deg] transition-opacity duration-500"
              style={{
                zIndex: 0,
                opacity: isClosedFront ? 1 : 0,
              }}
            >
              <div className="bg-[#f5f2ea] p-1 rounded-[18px] border-[3px] border-white shadow-md overflow-hidden">
                <img src={WHALE_STICKER} alt="" className="w-full h-auto block rounded-[14px]" />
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
                <div className="h-[34px] bg-[#e14b66]" />
                <div className="flex-1 bg-[#f9f8f5]" />
                <div className="h-[10px] bg-[#e14b66]" />
              </div>
            </div>

            {/* Left-side subtle white peeking tab on closed back cover */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-[-30px] bottom-[48px] w-[80px] h-[126px] rounded-[10px] bg-[#f4f1ea] shadow-md rotate-[4deg] transition-opacity duration-500"
              style={{
                zIndex: 0,
                opacity: isClosedBack ? 1 : 0,
              }}
            />

            {/* Thick stacked paper page edge thickness visible along bottom/right */}
            {!isClosedFront && !isClosedBack && (
              <>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[4px] right-[4px] bottom-[-6px] h-[8px] rounded-b-[14px] bg-[linear-gradient(180deg,#d8d3c9_0%,#b9b3a7_100%)]"
                  style={{ zIndex: 0 }}
                />
              </>
            )}

            {/* Right-side base backplate when all leaves are flipped left (just before back cover settles) */}
            {/* The 8 Flippable 3D Leaves anchored at the spine (left: PAGE_W) */}
            {leaves.map((leaf, i) => {
              const flipped = i < spreadIndex;
              // Exact stacking z-index so the topmost page on each side always renders cleanly
              const zIndex = flipped ? i + 1 : TOTAL_LEAVES - i + 10;
              // Elevate actively turning leaf during Spread 02 foldout
              const effectiveZ = i === 2 && spreadIndex === 2 && wallOpen ? 50 : zIndex;

              return (
                <div
                  key={i}
                  className="bp-leaf absolute top-0"
                  style={{
                    left: `${PAGE_W}px`,
                    width: `${PAGE_W}px`,
                    height: `${PAGE_H}px`,
                    transform: flipped ? 'rotateY(-180deg)' : 'rotateY(0deg)',
                    zIndex: effectiveZ,
                    pointerEvents:
                      (flipped && i === spreadIndex - 1) || (!flipped && i === spreadIndex)
                        ? 'auto'
                        : 'none',
                  }}
                >
                  {/* Front face (visible when unflipped on the RIGHT side) */}
                  <div className="bp-leaf-face absolute inset-0">{leaf.front}</div>
                  {/* Back face (visible when flipped to the LEFT side) */}
                  <div className="bp-leaf-face bp-leaf-back absolute inset-0">{leaf.back}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Dappled botanical leaf shadows swaying continuously over mat + passport */}
      <LeafShadowOverlay />

      {/* Quiet edge flip chevrons (visible gently on hover for easy mouse navigation) */}
      {spreadIndex > 0 && (
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous passport page"
          className="fixed left-3 top-1/2 -translate-y-1/2 z-50 w-10 h-10 rounded-full bg-black/18 hover:bg-black/38 text-white/75 hover:text-white flex items-center justify-center backdrop-blur-xs transition-all cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}
      {spreadIndex < TOTAL_LEAVES && (
        <button
          type="button"
          onClick={goNext}
          aria-label="Next passport page"
          className="fixed right-3 top-1/2 -translate-y-1/2 z-50 w-10 h-10 rounded-full bg-black/18 hover:bg-black/38 text-white/75 hover:text-white flex items-center justify-center backdrop-blur-xs transition-all cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}

      {/* App Card Preview Modal (when clicking any mini Polaroid on Spread 02) */}
      {selectedApp && (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedApp.label}
          onClick={() => setSelectedApp(null)}
        >
          <div
            className="animate-pop-in w-full max-w-sm rounded-xl bg-[#f3f0ea] text-[#1a1917] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="h-44 relative flex items-center justify-center"
              style={{ backgroundColor: selectedApp.bg }}
            >
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                aria-label="Close app preview"
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              {selectedApp.image ? (
                <img
                  src={selectedApp.image}
                  alt={selectedApp.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span
                  className="bp-font-display text-6xl"
                  style={{ color: selectedApp.textColor ?? '#181816' }}
                >
                  {selectedApp.shortCode}
                </span>
              )}
            </div>
            <div className="p-5">
              <div className="bp-font-mono text-[10px] tracking-[0.12em] text-[#66625a] uppercase">
                2026 BUILD · {selectedApp.turns} TURNS
              </div>
              <h3 className="bp-font-sans text-xl font-semibold mt-1">{selectedApp.label}</h3>
              <p className="bp-font-serif text-[18px] leading-snug text-[#403d37] mt-2">
                {selectedApp.description}
              </p>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="mt-4 w-full h-10 bg-[#191917] text-white bp-font-sans text-sm font-medium rounded-md cursor-pointer hover:bg-[#2e2d2a] transition-colors"
              >
                Back to Passport
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
