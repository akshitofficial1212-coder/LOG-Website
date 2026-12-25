import React from 'react';

export type MedallionVisualState = 'past' | 'current' | 'upcoming';

interface MilestoneMedallionIconProps {
  questId: string;
  state: MedallionVisualState;
  size?: number;
}

/**
 * Crisp single-pass duotone storybook emblems for all milestones (Acts I–X).
 * Zero <feTurbulence> filters or cartoon face anatomy for crisp 60fps legibility.
 */
export const MilestoneMedallionIcon: React.FC<MilestoneMedallionIconProps> = ({
  questId,
  state,
  size = 54,
}) => {
  const isUpcoming = state === 'upcoming';
  const isCurrent = state === 'current';

  // Duotone storybook ink + warm paper/gold/sage tones
  const ink = isCurrent ? '#FFFDF8' : isUpcoming ? '#64748B' : '#1E293B';
  const primary = isCurrent ? '#FDE68A' : isUpcoming ? '#CBD5E1' : '#1B6B42';
  const secondary = isCurrent ? '#99F6E4' : isUpcoming ? '#E2E8F0' : '#FFFDF8';
  const accent = isCurrent ? '#FDA4AF' : isUpcoming ? '#94A3B8' : '#C2410C';

  const wrapperClass = `medallion-icon-wave shrink-0 select-none ${
    isUpcoming ? 'opacity-85' : 'opacity-100'
  }`;

  const renderEmblem = () => {
    switch (questId) {
      // 1.1 Sunbeam — warm rising sun with soft rays & heart spark
      case 'q-1-1':
        return (
          <>
            <circle cx="32" cy="34" r="12" fill={primary} stroke={ink} strokeWidth="2.8" />
            <path
              d="M32 13v5M32 50v4M13 34h5M46 34h5M18.6 20.6l3.5 3.5M41.9 43.9l3.5 3.5M45.4 20.6l-3.5 3.5M22.1 43.9l-3.5 3.5"
              stroke={ink}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M32 30.2c-1.5-2-4.6-1-4.4 1.6.2 2.1 3 3.9 4.4 5 1.4-1.1 4.2-2.9 4.4-5 .2-2.6-2.9-3.6-4.4-1.6z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </>
        );

      // 2.1 Songbird — perched duotone songbird + musical note
      case 'q-2-1':
        return (
          <>
            <path
              d="M17 41c0-9.5 6.8-17 16-17 5.2 0 9.5 2.4 12.2 6.2l5.8-1.4-3.4 5.2c-.8 7.5-7 13-15.6 13-6.2 0-11.5-2.3-15-6z"
              fill={primary}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M23 38c3.5-4.5 9.5-5.5 14-2.5-2 4.5-7.5 6.5-14 2.5z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <circle cx="38.5" cy="30.5" r="1.8" fill={ink} />
            {/* Musical note */}
            <path
              d="M46 21v-7.5l6-1.5v7"
              stroke={ink}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="44" cy="21.5" r="2.2" fill={accent} stroke={ink} strokeWidth="2" />
            <circle cx="50" cy="19.5" r="2.2" fill={accent} stroke={ink} strokeWidth="2" />
          </>
        );

      // 2.2 Mirror & Wave — oval storybook hand mirror with gentle rolling wave
      case 'q-2-2':
        return (
          <>
            <rect
              x="29"
              y="42"
              width="6"
              height="12"
              rx="3"
              fill={primary}
              stroke={ink}
              strokeWidth="2.6"
            />
            <ellipse
              cx="32"
              cy="27"
              rx="15"
              ry="16.5"
              fill={primary}
              stroke={ink}
              strokeWidth="2.8"
            />
            <ellipse
              cx="32"
              cy="27"
              rx="10.5"
              ry="12"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.4"
            />
            <path
              d="M23.5 29c2.5-3.2 5.5-3.2 8.5 0s6 3.2 8.5 0"
              stroke={ink}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M26 20.5l3.5-3.5"
              stroke={ink}
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.6"
            />
          </>
        );

      // 3.1 Acorn & Pearl — crisp botanical pearl tooth blossom (no cartoon face)
      case 'q-3-1':
        return (
          <>
            {/* Botanical leaf collar */}
            <path
              d="M16 42c3.5-3.5 9-4 16-2 7-2 12.5-1.5 16 2-3.5 4.5-9 6-16 4.5-7 1.5-12.5 0-16-4.5z"
              fill={primary}
              stroke={ink}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            {/* Clean enamel pearl */}
            <path
              d="M22.5 19c2.8-3.4 7-2 9.5-.8 2.5-1.2 6.7-2.6 9.5.8 3 3.8 1.6 13-.6 20.2-1 3.2-4 3.2-5 0l-1.2-3.8c-.5-1.6-2-1.6-2.5 0L31 39.2c-1 3.2-4 3.2-5 0-2.2-7.2-3.6-16.4-.5-20.2z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M25 22.5c1.8-1.6 4.2-1.6 6-1"
              stroke={accent}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="48" cy="17" r="3" fill={accent} stroke={ink} strokeWidth="2.2" />
          </>
        );

      // 3.2 Speech Scroll — crisp speech bubble & keepsake heart
      case 'q-3-2':
        return (
          <>
            <path
              d="M14 28c0-9.2 8-15.5 18-15.5s18 6.3 18 15.5c0 8.2-6.8 14.5-15.8 15.2l-7.2 6 1.1-6.7C20 40.8 14 35.4 14 28z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M32 23.8c-2.3-3-7.2-1.6-6.9 2.5.3 3.3 4.6 6 6.9 7.8 2.3-1.8 6.6-4.5 6.9-7.8.3-4.1-4.6-5.5-6.9-2.5z"
              fill={primary}
              stroke={ink}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M49.5 14l2.5-2M12.5 17l-2.5-1.5"
              stroke={ink}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        );

      // 3.3 Tiny Booties — crafted duotone baby booties side-by-side
      case 'q-3-3':
        return (
          <>
            {/* Left bootie */}
            <g transform="rotate(-10 22 36)">
              <path
                d="M14 22h11v12c4.5.8 7 3.2 7 6.5 0 3.2-2.6 5.5-7 5.5H15c-2.5 0-4-1.8-4-4.5V26c0-2.4 1.2-4 3-4z"
                fill={primary}
                stroke={ink}
                strokeWidth="2.7"
                strokeLinejoin="round"
              />
              <path d="M13 28h12" stroke={secondary} strokeWidth="2.6" strokeLinecap="round" />
            </g>
            {/* Right bootie */}
            <g transform="rotate(10 42 32)">
              <path
                d="M34 18h11v12c4.5.8 7 3.2 7 6.5 0 3.2-2.6 5.5-7 5.5H35c-2.5 0-4-1.8-4-4.5V22c0-2.4 1.2-4 3-4z"
                fill={secondary}
                stroke={ink}
                strokeWidth="2.7"
                strokeLinejoin="round"
              />
              <path d="M33 24h12" stroke={primary} strokeWidth="2.6" strokeLinecap="round" />
            </g>
            <circle cx="15" cy="17" r="2.5" fill={accent} stroke={ink} strokeWidth="2" />
            <circle cx="51" cy="48" r="2.5" fill={accent} stroke={ink} strokeWidth="2" />
          </>
        );

      // 4.1 Blooming Sprout & Pearl — sprouting botanical sapling with bud
      case 'q-4-1':
        return (
          <>
            <path
              d="M32 51V26"
              stroke={ink}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M32 37c-7.5 0-13.5-4.5-14.5-11.5 7-.5 13 3.5 14.5 11.5z"
              fill={primary}
              stroke={ink}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path
              d="M32 33c7.5 0 13.5-4.5 14.5-11.5-7-.5-13 3.5-14.5 11.5z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="18" r="5" fill={accent} stroke={ink} strokeWidth="2.6" />
            <path d="M22 51h20" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
          </>
        );

      // 4.2 Pocket Mirror Crown — reflection spark inside ornate pocket mirror
      case 'q-4-2':
        return (
          <>
            <path
              d="M29 44h6v9c0 1.7-1.3 3-3 3s-3-1.3-3-3v-9z"
              fill={primary}
              stroke={ink}
              strokeWidth="2.6"
            />
            <circle cx="32" cy="28" r="16.5" fill={primary} stroke={ink} strokeWidth="2.8" />
            <circle cx="32" cy="28" r="11.5" fill={secondary} stroke={ink} strokeWidth="2.4" />
            {/* 4-point reflection star */}
            <path
              d="M32 20.5l1.9 5.6 5.6 1.9-5.6 1.9-1.9 5.6-1.9-5.6-5.6-1.9 5.6-1.9z"
              fill={accent}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </>
        );

      // 5.1 Golden Crown — regal storybook crown & heart crest
      case 'q-5-1':
        return (
          <>
            <path
              d="M15 44l-3.5-18 11 8.5L32 18l9.5 16.5 11-8.5L49 44H15z"
              fill={primary}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <rect
              x="15"
              y="44"
              width="34"
              height="6.5"
              rx="2.5"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.6"
            />
            <circle cx="11.5" cy="23.5" r="2.6" fill={secondary} stroke={ink} strokeWidth="2.2" />
            <circle cx="32" cy="15.5" r="3" fill={accent} stroke={ink} strokeWidth="2.2" />
            <circle cx="52.5" cy="23.5" r="2.6" fill={secondary} stroke={ink} strokeWidth="2.2" />
            <path
              d="M32 32.5c-1.5-2-4.6-1-4.4 1.6.2 2.1 3 3.9 4.4 5 1.4-1.1 4.2-2.9 4.4-5 .2-2.6-2.9-3.6-4.4-1.6z"
              fill={accent}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </>
        );

      // 6.1 Storyteller Book — open storybook with imagination star
      case 'q-6-1':
        return (
          <>
            <path
              d="M12 21c7-3 14-2 20 2 6-4 13-5 20-2v25c-7-3-14-2-20 2-6-4-13-5-20-2V21z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M32 23v25" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
            <path d="M17 29h9M17 35h8M38 29h9M38 35h8" stroke={ink} strokeWidth="2.3" strokeLinecap="round" />
            <path
              d="M32 10l1.8 4.4 4.4 1.8-4.4 1.8L32 22.4 30.2 18l-4.4-1.8 4.4-1.8z"
              fill={accent}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </>
        );

      // 6.2 Time Traveler Hourglass — crisp storybook hourglass
      case 'q-6-2':
        return (
          <>
            <path d="M19 15h26M19 49h26" stroke={ink} strokeWidth="3" strokeLinecap="round" />
            <path
              d="M22 15h20c0 9-5 13-10 17 5 4 10 8 10 17H22c0-9 5-13 10-17-5-4-10-8-10-17z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.7"
              strokeLinejoin="round"
            />
            <path d="M25 46h14c-1.2-4-4-6-7-7.5-3 1.5-5.8 3.5-7 7.5z" fill={primary} />
            <circle cx="32" cy="23" r="2.2" fill={accent} />
          </>
        );

      // 7.1 Tooth Fairy & 6-Year Molars — enamel tooth with fairy star wand
      case 'q-7-1':
        return (
          <>
            <path
              d="M21 20c3-3.5 7.5-2 11-.8 3.5-1.2 8-2.7 11 .8 3.3 4 1.8 14-.8 22-1.1 3.4-4.2 3.4-5.2 0l-1.4-4.2c-.6-1.7-2.2-1.7-2.8 0L31.4 42c-1 3.4-4.1 3.4-5.2 0-2.6-8-4.1-18-.2-22z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M47 13l1.7 3.8 3.8 1.7-3.8 1.7L47 24l-1.7-3.8-3.8-1.7 3.8-1.7z"
              fill={primary}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="17" cy="18" r="2.5" fill={accent} stroke={ink} strokeWidth="2" />
          </>
        );

      // 7.2 Logic & Two-Wheeler — compass wheel with crisp spokes
      case 'q-7-2':
        return (
          <>
            <circle cx="32" cy="32" r="18" fill={secondary} stroke={ink} strokeWidth="2.8" />
            <circle cx="32" cy="32" r="11.5" fill={primary} stroke={ink} strokeWidth="2.4" />
            <path
              d="M32 14v36M14 32h36M19.5 19.5l25 25M44.5 19.5l-25 25"
              stroke={ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="32" cy="32" r="4.5" fill={accent} stroke={ink} strokeWidth="2.4" />
          </>
        );

      // 8.1 Peer Crew & Premolar Swap — twin mountain peaks & friendship pennant
      case 'q-8-1':
        return (
          <>
            <path
              d="M12 46l13-22 8 13 6-9 13 18H12z"
              fill={primary}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M20 33l5-9 5 9-5-2.5z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M39 28V14l10 4-10 4" fill={accent} stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
          </>
        );

      // 8.2 12-Year Molars & Growth Spurt — rising constellation & soaring kite
      case 'q-8-2':
        return (
          <>
            <path
              d="M32 12l15 16-15 20-15-20 15-16z"
              fill={primary}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M32 12v36M17 28h30" stroke={ink} strokeWidth="2.2" />
            <circle cx="32" cy="28" r="4.5" fill={secondary} stroke={ink} strokeWidth="2.2" />
            <circle cx="49" cy="15" r="2.5" fill={accent} stroke={ink} strokeWidth="2" />
          </>
        );

      // 9.1 Midnight Clock & 11 PM Brain — crescent moon & midnight star
      case 'q-9-1':
        return (
          <>
            <path
              d="M38 14a18 18 0 1 0 12 30.8A14.5 14.5 0 0 1 38 14z"
              fill={primary}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <circle cx="44" cy="22" r="5" fill={secondary} stroke={ink} strokeWidth="2.4" />
            <path d="M44 19v3l2 1.5" stroke={ink} strokeWidth="2" strokeLinecap="round" />
            <circle cx="20" cy="20" r="2.3" fill={accent} stroke={ink} strokeWidth="1.8" />
          </>
        );

      // 9.2 First Principles & Own Voice — crisp lantern torch flame
      case 'q-9-2':
        return (
          <>
            <path
              d="M32 12c6 6 9 11.5 9 16.5a9 9 0 1 1-18 0c0-5 3-10.5 9-16.5z"
              fill={accent}
              stroke={ink}
              strokeWidth="2.7"
              strokeLinejoin="round"
            />
            <path
              d="M32 21c3 3.2 4.5 6 4.5 8.5a4.5 4.5 0 1 1-9 0c0-2.5 1.5-5.3 4.5-8.5z"
              fill={primary}
            />
            <rect x="26" y="38" width="12" height="12" rx="3" fill={secondary} stroke={ink} strokeWidth="2.6" />
            <path d="M24 50h16" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
          </>
        );

      // 10.1 Executive Wings & Lighthouse — beacon tower with light rays
      case 'q-10-1':
        return (
          <>
            <path
              d="M25 50l3-24h8l3 24H25z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.7"
              strokeLinejoin="round"
            />
            <rect x="26" y="18" width="12" height="8" rx="2" fill={primary} stroke={ink} strokeWidth="2.5" />
            <path d="M24 18l8-6 8 6H24z" fill={accent} stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M13 19l9 2M14 26l8-1M51 19l-9 2M50 26l-8-1" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M20 50h24" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
          </>
        );

      // 10.2 Wisdom Teeth & Adult Threshold — horizon sun & graduation star crest
      case 'q-10-2':
      default:
        return (
          <>
            <path d="M12 42h40" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
            <path
              d="M18 42a14 14 0 0 1 28 0H18z"
              fill={primary}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M32 13l14 6.5-14 6.5-14-6.5L32 13z"
              fill={secondary}
              stroke={ink}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path d="M46 19.5v7.5" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="46" cy="28.5" r="2.2" fill={accent} stroke={ink} strokeWidth="1.8" />
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={wrapperClass}
      aria-hidden="true"
    >
      {renderEmblem()}
    </svg>
  );
};
