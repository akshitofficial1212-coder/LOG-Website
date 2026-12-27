import React from 'react';

export type MedallionVisualState = 'past' | 'current' | 'upcoming';

interface MilestoneMedallionIconProps {
  questId: string;
  state: MedallionVisualState;
  size?: number;
}

const MILESTONE_SVG_MAP: Record<string, string> = {
  'q-1-1': '03_cooing_voice.svg',
  'q-2-1': '03_cooing_voice.svg',
  'q-2-2': '04_rolling_over.svg',
  'q-3-1': '07_first_tooth.svg',
  'q-3-2': '08_peekaboo.svg',
  'q-3-3': '13_first_steps.svg',
  'q-4-1': '14_molars_canines.svg',
  'q-4-2': '06_mirror_recognition.svg',
  'q-5-1': '20_i_me_mine.svg',
  'q-6-1': '22_storytelling.svg',
  'q-6-2': '25_time_calendar.svg',
  'q-7-1': '26_tooth_fairy.svg',
  'q-7-2': '27_books_bicycle.svg',
  'q-8-1': '28_friend_group.svg',
  'q-8-2': '19_empathy_friendship.svg',
  'q-9-1': '29_sleep_routine.svg',
  'q-9-2': '18_communication.svg',
  'q-10-1': '30_travel_launch.svg',
  'q-10-2': '21_imagination_play.svg',
};

const FALLBACK_SVG = '03_cooing_voice.svg';

/**
 * Hand-drawn storybook milestone emblems sliced as individual transparent SVGs
 * from the milestone icon set.
 */
export const MilestoneMedallionIcon: React.FC<MilestoneMedallionIconProps> = ({
  questId,
  state,
  size = 54,
}) => {
  const mapped = MILESTONE_SVG_MAP[questId];
  if (import.meta.env.DEV && !mapped) {
    console.warn(`[MilestoneMedallionIcon] Unknown questId "${questId}", falling back to ${FALLBACK_SVG}`);
  }
  const filename = mapped ?? FALLBACK_SVG;
  const isUpcoming = state === 'upcoming';

  return (
    <img
      src={`/assets/milestone-icons/${filename}`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      aria-hidden="true"
      className={`medallion-icon-wave shrink-0 select-none object-contain pointer-events-none ${
        isUpcoming ? 'opacity-85' : 'opacity-100'
      }`}
    />
  );
};
