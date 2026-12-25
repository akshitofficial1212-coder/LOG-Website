import React, { useId } from 'react';

export type MedallionVisualState = 'past' | 'current' | 'upcoming';

interface MilestoneMedallionIconProps {
  questId: string;
  state: MedallionVisualState;
  size?: number;
}

/**
 * Hand-crafted paper-cut & risograph storybook SVG vignettes for all 9 milestones.
 * - Continuous squircle / hand-tuned organic silhouettes (no sterile geometric circles/rects)
 * - Limited warm palette: #FFFDF8 cream, #FFE5D1 peach, #F4CE54 butter, #FB7185 coral, #1E1E24 ink
 * - Generous rounded strokes (2.6px–3.4px on 64x64 viewBox), zero 1.5px hairlines or AI sparkles
 * - Subtle edge wobble (<feTurbulence> + <feDisplacementMap scale="1.25">) + 5% paper grain
 * - Crisp solid offset paper-cut shadow + flat top-left crayon crescent rim highlight
 * - Automatic simplified variant at <= 28px so 16x16 / 24x24 icons never turn into visual mud
 */
export const MilestoneMedallionIcon: React.FC<MilestoneMedallionIconProps> = ({
  questId,
  state,
  size = 54,
}) => {
  const uid = useId().replace(/:/g, '');
  const wobbleId = `med-wobble-${uid}`;
  const grainId = `med-grain-${uid}`;

  const isUpcoming = state === 'upcoming';
  const isCurrent = state === 'current';
  const isMini = size <= 28;

  // Limited warm storybook palette (no sterile #FFFFFF or harsh #000000)
  const ink = isCurrent ? '#153331' : isUpcoming ? '#475569' : '#1E1E24';
  const skin = isCurrent ? '#FFE5D1' : isUpcoming ? '#E8EDF2' : '#FFE8D6';
  const cheek = isCurrent ? '#FF9EB5' : isUpcoming ? '#CBD5E1' : '#FB7185';
  const butter = isCurrent ? '#FDE68A' : isUpcoming ? '#CBD5E1' : '#F4CE54';
  const berry = isCurrent ? '#FDA4AF' : isUpcoming ? '#94A3B8' : '#E11D48';
  const cream = '#FFFDF8';

  const wrapperClass = `medallion-icon-wave shrink-0 select-none ${
    isUpcoming ? 'opacity-88' : 'opacity-100'
  }`;

  const renderFilters = () =>
    isMini ? null : (
      <defs>
        <filter id={wobbleId} x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.045"
            numOctaves="1"
            seed="4"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="1.25"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
        <filter id={grainId} x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="2"
            stitchTiles="stitch"
            result="paper"
          />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.12  0 0 0 0 0.12  0 0 0 0 0.14  0 0 0 0.05 0"
          />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
    );

  const renderScene = () => {
    switch (questId) {
      // 1.1 Social Smile & Gaze — chubby squircle-head baby with loving dot eyes, rosy cheeks & heart
      case 'q-1-1':
        return (
          <>
            {/* Offset paper-cut shadow */}
            <path
              d="M32.5 18.5C44.5 18.5 51 24.5 51 37C51 49.5 44.5 55.5 32.5 55.5C20.5 55.5 14 49.5 14 37C14 24.5 20.5 18.5 32.5 18.5Z"
              fill={ink}
              opacity="0.18"
            />
            {/* Floating heart */}
            <path
              d="M48 15c-1.8-2.2-5.4-1.2-5.2 1.8.2 2.4 3.6 4.4 5.2 5.6 1.6-1.2 5-3.2 5.2-5.6.2-3-3.4-4-5.2-1.8z"
              fill={berry}
              stroke={ink}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            {/* Stubby ears */}
            <circle cx="11.5" cy="36" r="4.3" fill={skin} stroke={ink} strokeWidth="2.8" />
            <circle cx="48.5" cy="36" r="4.3" fill={skin} stroke={ink} strokeWidth="2.8" />
            {/* Organic squircle-round baby head */}
            <path
              d="M30 16C42 16 48.5 22 48.5 34.5C48.5 47 42 53 30 53C18 53 11.5 47 11.5 34.5C11.5 22 18 16 30 16Z"
              fill={skin}
              stroke={ink}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {/* Flat crayon top-left crescent rim */}
            {!isMini && (
              <path
                d="M16.5 27c2-5.2 6.4-7.8 11.8-8.2"
                stroke={cream}
                strokeWidth="2.8"
                strokeLinecap="round"
                opacity="0.34"
              />
            )}
            {/* Sweet hair curl */}
            <path
              d="M27.2 15.8c1.8-4.8 7.8-4.8 6.8 0"
              stroke={ink}
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
            {/* Rosy cheeks */}
            <ellipse cx="19" cy="39" rx="4.2" ry="2.7" fill={cheek} opacity="0.82" />
            <ellipse cx="41" cy="39" rx="4.2" ry="2.7" fill={cheek} opacity="0.82" />
            {/* Simple dot eyes */}
            <circle cx="23.2" cy="32" r="2.9" fill={ink} />
            <circle cx="36.8" cy="32" r="2.9" fill={ink} />
            {!isMini && (
              <>
                <circle cx="24" cy="31" r="0.95" fill={cream} />
                <circle cx="37.6" cy="31" r="0.95" fill={cream} />
              </>
            )}
            {/* Wide warm social smile */}
            <path
              d="M22.5 41c2.4 4.2 12.6 4.2 15 0"
              stroke={ink}
              strokeWidth="2.9"
              strokeLinecap="round"
            />
          </>
        );

      // 2.1 Cooing & Belly Laughs — joyful giggling baby + plump musical coo bubble
      case 'q-2-1':
        return (
          <>
            {/* Offset paper-cut shadow */}
            <path
              d="M30.5 20.5C42 20.5 48.5 26.5 48.5 38.5C48.5 50.5 42 56.5 30.5 56.5C19 56.5 12.5 50.5 12.5 38.5C12.5 26.5 19 20.5 30.5 20.5Z"
              fill={ink}
              opacity="0.18"
            />
            {/* Musical coo note bubble (squircle-pill) */}
            <path
              d="M49 8C55.5 8 58 10.5 58 16.5C58 22.5 55.5 25 49 25C42.5 25 40 22.5 40 16.5C40 10.5 42.5 8 49 8Z"
              fill={butter}
              stroke={ink}
              strokeWidth="2.8"
            />
            <path
              d="M46.8 20v-5.8l4.8-1.2v5.4"
              stroke={ink}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="45.4" cy="20" r="1.8" fill={ink} />
            <circle cx="50.2" cy="18.6" r="1.8" fill={ink} />

            {/* Organic squircle-round baby head */}
            <path
              d="M28 18C39.5 18 46 24 46 36C46 48 39.5 54 28 54C16.5 54 10 48 10 36C10 24 16.5 18 28 18Z"
              fill={skin}
              stroke={ink}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {!isMini && (
              <path
                d="M14.8 28.5c2-4.8 6-7.2 11.2-7.6"
                stroke={cream}
                strokeWidth="2.7"
                strokeLinecap="round"
                opacity="0.34"
              />
            )}
            <path
              d="M24 17.8c2-4.4 7.4-4 6.4 0"
              stroke={ink}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Happy squinting laughing eyes */}
            <path d="M18.2 33.5c1.6-2.8 4.9-2.8 6.4 0" stroke={ink} strokeWidth="2.9" strokeLinecap="round" />
            <path d="M31.4 33.5c1.6-2.8 4.9-2.8 6.4 0" stroke={ink} strokeWidth="2.9" strokeLinecap="round" />
            {/* Rosy cheeks */}
            <ellipse cx="17.2" cy="39" rx="3.8" ry="2.4" fill={cheek} opacity="0.85" />
            <ellipse cx="38.8" cy="39" rx="3.8" ry="2.4" fill={cheek} opacity="0.85" />
            {/* Open belly-laugh mouth */}
            <path
              d="M21 41.5c1.4 6.4 12.6 6.4 14 0H21z"
              fill={isUpcoming ? '#94A3B8' : '#FB7185'}
              stroke={ink}
              strokeWidth="2.7"
              strokeLinejoin="round"
            />
            {!isMini && (
              <path d="M7.5 31.5c1.4 1.5 1.4 4 0 5.5" stroke={ink} strokeWidth="2.6" strokeLinecap="round" opacity="0.65" />
            )}
          </>
        );

      // 2.2 Rolling Over & Mirror Buddy — peeking baby + squircle mirror buddy
      case 'q-2-2':
        return (
          <>
            {/* Continuous squircle mirror shadow */}
            <path
              d="M41.5 16.5C50.5 16.5 54 20.5 54 33C54 45.5 50.5 49.5 41.5 49.5C32.5 49.5 29 45.5 29 33C29 20.5 32.5 16.5 41.5 16.5Z"
              fill={ink}
              opacity="0.18"
            />
            {/* Continuous squircle mirror frame */}
            <path
              d="M39.5 14C48.5 14 52 18 52 30.5C52 43 48.5 47 39.5 47C30.5 47 27 43 27 30.5C27 18 30.5 14 39.5 14Z"
              fill={isCurrent ? '#CCFBF1' : isUpcoming ? '#E2E8F0' : '#E0F2FE'}
              stroke={ink}
              strokeWidth="2.9"
            />
            {!isMini && (
              <path d="M33 21l-3 5.5" stroke={cream} strokeWidth="2.6" strokeLinecap="round" opacity="0.6" />
            )}
            {/* Smiling buddy reflection */}
            <circle cx="40.5" cy="31" r="8" fill={skin} stroke={ink} strokeWidth="2.6" />
            <circle cx="38" cy="29.5" r="1.5" fill={ink} />
            <circle cx="43" cy="29.5" r="1.5" fill={ink} />
            <path d="M37.5 33.5c1.4 2 4.6 2 6 0" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />

            {/* Real baby peeking happily & waving */}
            <path
              d="M22 21C30.8 21 35.5 25.5 35.5 34.5C35.5 43.5 30.8 48 22 48C13.2 48 8.5 43.5 8.5 34.5C8.5 25.5 13.2 21 22 21Z"
              fill={skin}
              stroke={ink}
              strokeWidth="3"
            />
            {!isMini && (
              <path d="M12.5 28c1.6-3.2 4.5-4.8 8.2-5" stroke={cream} strokeWidth="2.5" strokeLinecap="round" opacity="0.34" />
            )}
            <path d="M19.2 20.8c1.5-3.4 5.8-3 5 0" stroke={ink} strokeWidth="2.7" strokeLinecap="round" />
            <circle cx="18" cy="32.8" r="2.2" fill={ink} />
            <circle cx="26.2" cy="32.8" r="2.2" fill={ink} />
            <ellipse cx="14.5" cy="37" rx="2.8" ry="1.8" fill={cheek} />
            <ellipse cx="29.5" cy="37" rx="2.8" ry="1.8" fill={cheek} />
            <path d="M18.4 39.2c1.8 2.8 5.6 2.8 7.4 0" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
            {/* Stubby waving hand */}
            <circle cx="32.5" cy="42.5" r="4" fill={skin} stroke={ink} strokeWidth="2.6" />
          </>
        );

      // 3.1 Teething Progression Chain — plump smiling baby tooth on soft gum pillow
      case 'q-3-1':
        return (
          <>
            {/* Soft gum pillow shadow */}
            <path
              d="M14 47c2-4 8-6 20-6s18 2 20 6c1.5 3-1 6-6 6H20c-5 0-7.5-3-6-6z"
              fill={ink}
              opacity="0.18"
            />
            {/* Soft pink gum pillow */}
            <path
              d="M12 45c2-4 8-6 20-6s18 2 20 6c1.5 3-1 6-6 6H18c-5 0-7.5-3-6-6z"
              fill={isUpcoming ? '#CBD5E1' : '#FDA4AF'}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            {/* Plump happy baby tooth */}
            <path
              d="M21 20c3-4 8-2.5 11-1 3-1.5 8-3 11 1 3.5 4.5 2 14.5-.5 23.5-1.2 4-5 4-6.2 0l-1.3-4.5c-.6-2-2.4-2-3 0l-1.3 4.5c-1.2 4-5 4-6.2 0-2.5-9-4-19-.5-23.5z"
              fill={cream}
              stroke={ink}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {!isMini && (
              <path d="M23 23c1.6-1.8 4-2 6-1.5" stroke={butter} strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
            )}
            <circle cx="26.5" cy="29.5" r="2.3" fill={ink} />
            <circle cx="37.5" cy="29.5" r="2.3" fill={ink} />
            <ellipse cx="22.8" cy="33.5" rx="2.8" ry="1.8" fill={cheek} opacity="0.85" />
            <ellipse cx="41.2" cy="33.5" rx="2.8" ry="1.8" fill={cheek} opacity="0.85" />
            <path d="M28.2 34.4c1.6 2.4 6 2.4 7.6 0" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
            {/* Warm milestone sun-dot */}
            <circle cx="49.5" cy="14.5" r="3.6" fill={butter} stroke={ink} strokeWidth="2.5" />
          </>
        );

      // 3.2 Babbling & First Word (Boss) — chunky speech cloud + heart + stubby waving hand
      case 'q-3-2':
        return (
          <>
            {/* Offset paper-cut shadow */}
            <path
              d="M16 29c0-9.4 8.2-16 18.5-16S53 19.6 53 29c0 8.5-7.2 15-16.5 15.8l-7.5 6.4 1.2-7C22 42.6 16 36.8 16 29z"
              fill={ink}
              opacity="0.18"
            />
            {/* Chunky rounded speech cloud */}
            <path
              d="M14 27c0-9.4 8.2-16 18.5-16S51 17.6 51 27c0 8.5-7.2 15-16.5 15.8l-7.5 6.4 1.2-7C20 40.6 14 34.8 14 27z"
              fill={cream}
              stroke={ink}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {!isMini && (
              <path d="M19 21c2.5-3.8 6.8-6 12-6.2" stroke={butter} strokeWidth="2.7" strokeLinecap="round" opacity="0.6" />
            )}
            {/* Heart inside the first word bubble */}
            <path
              d="M32.5 23.2c-2.6-3.3-8.2-1.8-7.8 2.8.3 3.7 5.2 6.8 7.8 8.8 2.6-2 7.5-5.1 7.8-8.8.4-4.6-5.2-6.1-7.8-2.8z"
              fill={berry}
              stroke={ink}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            {!isMini && (
              <path d="M9 17.5l3.2 1.8M53.5 15l2.8-2" stroke={butter} strokeWidth="3" strokeLinecap="round" />
            )}
            {/* Stubby waving baby hand */}
            <path
              d="M44 48c0-3 2-5.5 3.6-5.5 1 0 1.4 1.5 1.4 3 0-3 1.2-6 2.8-6s2 3 1.8 6.5c-.4 5-3.4 8.5-7.6 8.5-2.8 0-4.6-1.8-5.4-4.2-.6-1.8.2-3 1.5-2.8 1 .2 1.9 1.3 1.9.5z"
              fill={skin}
              stroke={ink}
              strokeWidth="2.7"
              strokeLinejoin="round"
            />
          </>
        );

      // 3.3 First Solo Steps — plump adorable tiny baby footprints stepping forward
      case 'q-3-3':
        return (
          <>
            {/* Left tiny baby foot */}
            <g transform="rotate(-14 21 38)">
              <ellipse cx="22.5" cy="41.5" rx="7.2" ry="10.2" fill={ink} opacity="0.18" />
              <ellipse cx="21" cy="39" rx="7.2" ry="10.2" fill={skin} stroke={ink} strokeWidth="2.8" />
              <circle cx="15" cy="26.5" r="2.4" fill={skin} stroke={ink} strokeWidth="2.5" />
              <circle cx="19.8" cy="24.5" r="2.5" fill={skin} stroke={ink} strokeWidth="2.5" />
              <circle cx="24.8" cy="25.2" r="2.3" fill={skin} stroke={ink} strokeWidth="2.5" />
              <circle cx="29" cy="27.8" r="2" fill={skin} stroke={ink} strokeWidth="2.5" />
              {!isMini && <ellipse cx="21" cy="39" rx="3.4" ry="4.5" fill={cheek} opacity="0.55" />}
            </g>
            {/* Right tiny baby foot slightly ahead */}
            <g transform="rotate(14 43 28)">
              <ellipse cx="44.5" cy="33.5" rx="7.2" ry="10.2" fill={ink} opacity="0.18" />
              <ellipse cx="43" cy="31" rx="7.2" ry="10.2" fill={skin} stroke={ink} strokeWidth="2.8" />
              <circle cx="35.8" cy="18.5" r="2" fill={skin} stroke={ink} strokeWidth="2.5" />
              <circle cx="40" cy="16" r="2.3" fill={skin} stroke={ink} strokeWidth="2.5" />
              <circle cx="45" cy="15.5" r="2.5" fill={skin} stroke={ink} strokeWidth="2.5" />
              <circle cx="49.8" cy="17.5" r="2.4" fill={skin} stroke={ink} strokeWidth="2.5" />
              {!isMini && <ellipse cx="43" cy="31" rx="3.4" ry="4.5" fill={cheek} opacity="0.55" />}
            </g>
            {/* Warm stepping dots */}
            <circle cx="12" cy="19" r="3.2" fill={butter} stroke={ink} strokeWidth="2.5" />
            <circle cx="52" cy="49" r="2.8" fill={butter} stroke={ink} strokeWidth="2.5" />
          </>
        );

      // 4.1 First Molars, Canines & Word Explosion — smiling molar & canine pals
      case 'q-4-1':
        return (
          <>
            {/* Blossoming warm heart & sun dot */}
            <circle cx="32" cy="14" r="4" fill={butter} stroke={ink} strokeWidth="2.5" />
            <circle cx="18" cy="17" r="2.6" fill={berry} stroke={ink} strokeWidth="2.4" />
            <circle cx="46" cy="17" r="2.6" fill={berry} stroke={ink} strokeWidth="2.4" />
            {/* Wide happy molar shadow */}
            <path
              d="M12.5 32c2-3.5 6.5-3.5 9-1.5 2.5-2 7-2 9 1.5 2 3.5 1.5 12-.5 17-1 2.6-3.8 2.6-4.8 0l-1-3.2c-.5-1.4-2.4-1.4-2.9 0l-1 3.2c-1 2.6-3.8 2.6-4.8 0-2-5-2.5-13.5-.5-17z"
              fill={ink}
              opacity="0.16"
            />
            {/* Wide happy molar */}
            <path
              d="M11 30c2-3.5 6.5-3.5 9-1.5 2.5-2 7-2 9 1.5 2 3.5 1.5 12-.5 17-1 2.6-3.8 2.6-4.8 0l-1-3.2c-.5-1.4-2.4-1.4-2.9 0l-1 3.2c-1 2.6-3.8 2.6-4.8 0-2-5-2.5-13.5-.5-17z"
              fill={cream}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <circle cx="16.5" cy="36" r="1.9" fill={ink} />
            <circle cx="23.5" cy="36" r="1.9" fill={ink} />
            <path d="M17.5 39.8c1.2 1.8 3.8 1.8 5 0" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />

            {/* Buddy canine shadow */}
            <path
              d="M37.5 47c-1.5-7 0-16 6.8-20 6.8 4 8.3 13 6.8 20-.6 3.5-3.8 4.2-6.8 4.2s-6.2-.7-6.8-4.2z"
              fill={ink}
              opacity="0.16"
            />
            {/* Buddy canine */}
            <path
              d="M36 45c-1.5-7 0-16 6.8-20 6.8 4 8.3 13 6.8 20-.6 3.5-3.8 4.2-6.8 4.2s-6.2-.7-6.8-4.2z"
              fill={cream}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <circle cx="39.5" cy="36.5" r="1.9" fill={ink} />
            <circle cx="46" cy="36.5" r="1.9" fill={ink} />
            <path d="M40.5 40.2c1.1 1.7 3.5 1.7 4.6 0" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
            {!isMini && (
              <>
                <ellipse cx="37.2" cy="39" rx="2" ry="1.3" fill={cheek} opacity="0.82" />
                <ellipse cx="48.5" cy="39" rx="2" ry="1.3" fill={cheek} opacity="0.82" />
              </>
            )}
          </>
        );

      // 4.2 The Mirror Test (Boss) — squircle hand mirror with toddler self-recognition & rosy nose dot!
      case 'q-4-2':
        return (
          <>
            {/* Offset mirror shadow */}
            <path
              d="M34 10.5C46 10.5 52.5 16.5 52.5 29C52.5 41.5 46 47.5 34 47.5C22 47.5 15.5 41.5 15.5 29C15.5 16.5 22 10.5 34 10.5Z"
              fill={ink}
              opacity="0.18"
            />
            {/* Mirror handle */}
            <path
              d="M28.5 43.5h7v11c0 2-1.6 3.5-3.5 3.5s-3.5-1.5-3.5-3.5v-11z"
              fill={isUpcoming ? '#94A3B8' : butter}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            {/* Continuous squircle mirror frame */}
            <path
              d="M32 8.5C44 8.5 50.5 14.5 50.5 27C50.5 39.5 44 45.5 32 45.5C20 45.5 13.5 39.5 13.5 27C13.5 14.5 20 8.5 32 8.5Z"
              fill={isUpcoming ? '#CBD5E1' : '#F59E0B'}
              stroke={ink}
              strokeWidth="3"
            />
            <path
              d="M32 13C41.2 13 46 17.5 46 27C46 36.5 41.2 41 32 41C22.8 41 18 36.5 18 27C18 17.5 22.8 13 32 13Z"
              fill={isUpcoming ? '#E2E8F0' : '#E0F2FE'}
              stroke={ink}
              strokeWidth="2.6"
            />
            {!isMini && (
              <path d="M18.5 17.5c2.6-3.6 6.8-5.6 12-6" stroke={cream} strokeWidth="2.5" strokeLinecap="round" opacity="0.4" />
            )}
            {/* Self-recognizing toddler face */}
            <circle cx="32" cy="28" r="9.8" fill={skin} stroke={ink} strokeWidth="2.6" />
            <path d="M29.2 18.4c1.3-2.8 4.8-2.5 4.3 0" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="28" cy="26.5" r="2" fill={ink} />
            <circle cx="36" cy="26.5" r="2" fill={ink} />
            {/* Iconic Rouge Test rosy nose dot */}
            <circle cx="32" cy="29.8" r="2.6" fill={isUpcoming ? '#94A3B8' : '#E11D48'} />
            {/* Delighted smile */}
            <path d="M28.5 33.6c1.8 2.2 5.2 2.2 7 0" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
          </>
        );

      // 5.1 Final Boss — Warm heart wearing a child's golden paper-cut crown
      case 'q-5-1':
      default:
        return (
          <>
            {/* Playful golden paper crown */}
            <path
              d="M19 21l3.5-9.5 9.5 6 9.5-6 3.5 9.5c-4 2-22 2-26 0z"
              fill={isUpcoming ? '#CBD5E1' : butter}
              stroke={ink}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <circle cx="22.5" cy="11" r="2.5" fill={butter} stroke={ink} strokeWidth="2.4" />
            <circle cx="32" cy="16" r="2.5" fill={berry} stroke={ink} strokeWidth="2.4" />
            <circle cx="41.5" cy="11" r="2.5" fill={butter} stroke={ink} strokeWidth="2.4" />

            {/* Heart offset shadow */}
            <path
              d="M34 29.5C29 22 15 23.5 15 35.5 15 46.5 28 53.5 34 58c6-4.5 19-11.5 19-22.5 0-12-14-13.5-19-6z"
              fill={ink}
              opacity="0.18"
            />
            {/* Big warm storybook heart with happy face */}
            <path
              d="M32 27.5C27 20 13 21.5 13 33.5 13 44.5 26 51.5 32 56c6-4.5 19-11.5 19-22.5 0-12-14-13.5-19-6z"
              fill={isUpcoming ? '#E2E8F0' : '#FDA4AF'}
              stroke={ink}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {!isMini && (
              <path d="M17 30c1.4-3.5 4.6-5.2 8-5" stroke={cream} strokeWidth="2.6" strokeLinecap="round" opacity="0.38" />
            )}
            <circle cx="25.5" cy="34.5" r="2.5" fill={ink} />
            <circle cx="38.5" cy="34.5" r="2.5" fill={ink} />
            {!isMini && (
              <>
                <circle cx="26.3" cy="33.7" r="0.85" fill={cream} />
                <circle cx="39.3" cy="33.7" r="0.85" fill={cream} />
              </>
            )}
            <ellipse cx="21" cy="39" rx="2.9" ry="1.8" fill={isUpcoming ? '#CBD5E1' : '#FB7185'} />
            <ellipse cx="43" cy="39" rx="2.9" ry="1.8" fill={isUpcoming ? '#CBD5E1' : '#FB7185'} />
            <path d="M27.2 41c2 2.8 7.6 2.8 9.6 0" stroke={ink} strokeWidth="2.7" strokeLinecap="round" />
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
      {renderFilters()}
      <g filter={isMini ? undefined : `url(#${wobbleId})`}>
        {renderScene()}
      </g>
      {/* Subtle 5% paper/felt risograph grain masked over the artwork */}
      {!isMini && (
        <g filter={`url(#${grainId})`} pointerEvents="none">
          {renderScene()}
        </g>
      )}
    </svg>
  );
};
