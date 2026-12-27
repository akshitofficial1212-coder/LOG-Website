import React from 'react';

export type MedallionVisualState = 'past' | 'current' | 'upcoming';

interface MilestoneMedallionIconProps {
  questId: string;
  state: MedallionVisualState;
  size?: number;
}

const MILESTONE_ICON_MAP: Record<string, string> = {
  'q-1-1': '01_first_smile.png',
  'q-2-1': '03_cooing_voice.png',
  'q-2-2': '04_rolling_over.png',
  'q-3-1': '07_first_tooth.png',
  'q-3-2': '08_peekaboo.png',
  'q-3-3': '13_first_steps.png',
  'q-4-1': '14_molars_canines.png',
  'q-4-2': '06_mirror_recognition.png',
  'q-5-1': '20_i_me_mine.png',
  'q-6-1': '22_storytelling.png',
  'q-6-2': '25_time_calendar.png',
  'q-7-1': '26_tooth_fairy.png',
  'q-7-2': '27_books_bicycle.png',
  'q-8-1': '28_friend_group.png',
  'q-8-2': '19_empathy_friendship.png',
  'q-9-1': '29_sleep_routine.png',
  'q-9-2': '18_communication.png',
  'q-10-1': '30_travel_launch.png',
  'q-10-2': '21_imagination_play.png',
};

const FALLBACK_ICON = '03_cooing_voice.png';

/**
 * Hand-drawn storybook milestone emblems stored as plain transparent PNGs
 * so the browser decodes them off the main thread without base64 overhead.
 */
export const MilestoneMedallionIcon: React.FC<MilestoneMedallionIconProps> = ({
  questId,
  state,
  size = 54,
}) => {
  const mapped = MILESTONE_ICON_MAP[questId];
  if (import.meta.env.DEV && !mapped) {
    console.warn(`[MilestoneMedallionIcon] Unknown questId "${questId}", falling back to ${FALLBACK_ICON}`);
  }
  const filename = mapped ?? FALLBACK_ICON;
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
