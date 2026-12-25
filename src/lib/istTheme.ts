export type AppThemeMode = 'light' | 'starry' | 'dark';
export type IstPeriod = 'morning' | 'afternoon' | 'evening' | 'night';

export interface IstThemeInfo {
  period: IstPeriod;
  theme: AppThemeMode;
  headline: string;
  subtitle: string;
  timeLabel: string;
  hour: number;
  minute: number;
}

/**
 * Computes the current IST (Asia/Kolkata, UTC+5:30) time and maps it
 * automatically to the app's storybook theme:
 * - 05:00–11:59 IST: Morning -> light
 * - 12:00–16:59 IST: Afternoon -> light
 * - 17:00–19:59 IST: Evening -> dark (dusk evening mood)
 * - 20:00–04:59 IST: Night -> starry (starry night mood)
 */
export function getIstThemeInfo(now: Date = new Date()): IstThemeInfo {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

  const timeLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(now)
    .toUpperCase() + ' IST';

  if (hour >= 17 && hour < 20) {
    return {
      period: 'evening',
      theme: 'dark',
      headline: "It's evening",
      subtitle: 'Evening theme is set automatically for IST.',
      timeLabel,
      hour,
      minute,
    };
  }

  if (hour >= 20 || hour < 5) {
    return {
      period: 'night',
      theme: 'starry',
      headline: "It's night",
      subtitle: 'Starry night theme is set automatically for IST.',
      timeLabel,
      hour,
      minute,
    };
  }

  if (hour >= 5 && hour < 12) {
    return {
      period: 'morning',
      theme: 'light',
      headline: "It's morning",
      subtitle: 'Daylight theme is set automatically for IST.',
      timeLabel,
      hour,
      minute,
    };
  }

  return {
    period: 'afternoon',
    theme: 'light',
    headline: "It's afternoon",
    subtitle: 'Daylight theme is set automatically for IST.',
    timeLabel,
    hour,
    minute,
  };
}
