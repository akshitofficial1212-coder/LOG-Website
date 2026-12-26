/**
 * Browser notifications for Jaya's nudge.
 *
 * A browser can only raise a notification while the page is open (there is no
 * push server in LOG, by design), so the nudge is shown when the app is opened
 * and the parent has allowed notifications. No notification library, no
 * service worker, no permission prompt on first load.
 */

export type NotificationState = 'unsupported' | 'default' | 'granted' | 'denied';

export function notificationState(): NotificationState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
  const permission = Notification.permission;
  if (permission === 'granted' || permission === 'denied') return permission;
  return 'default';
}

export async function requestNotificationPermission(): Promise<NotificationState> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result === 'granted' || result === 'denied' ? result : 'default';
  } catch {
    return 'denied';
  }
}

/** Show one nudge as a phone notification. Returns false when not allowed. */
export function showNudgeNotification(title: string, body: string): boolean {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    new Notification(title, { body, tag: 'log-nudge', icon: '/favicon.svg' });
    return true;
  } catch {
    return false;
  }
}
