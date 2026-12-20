import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { Cat, DailyHomework } from './types';

const NOTIF_ENABLED_KEY = 'sneakypaws_notif_enabled';

// Fixed notification IDs to prevent duplicate spam
const ID_HUNGER_LOW = 1001;
const ID_POOP_SOON = 1002;
const ID_HOMEWORK_DONE = 1003;

export function isNotificationsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = window.localStorage.getItem(NOTIF_ENABLED_KEY);
  return saved === null ? true : saved === '1';
}

export function setNotificationsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(NOTIF_ENABLED_KEY, enabled ? '1' : '0');
  if (!enabled) {
    void cancelAllScheduledNotifications();
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await LocalNotifications.requestPermissions();
      return perm.display === 'granted';
    }
    if ('Notification' in window) {
      if (Notification.permission === 'granted') return true;
      if (Notification.permission !== 'denied') {
        const res = await Notification.requestPermission();
        return res === 'granted';
      }
    }
  } catch {
    // Safe browser fallback
  }
  return false;
}

export async function cancelAllScheduledNotifications(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if (Capacitor.isNativePlatform()) {
      await LocalNotifications.cancel({
        notifications: [{ id: ID_HUNGER_LOW }, { id: ID_POOP_SOON }, { id: ID_HOMEWORK_DONE }],
      });
    }
  } catch {
    // Ignore in browser mode
  }
}

export async function scheduleCareNotifications(
  cat: Cat | null,
  homeworks: DailyHomework[],
  serverTimeMs: number
): Promise<void> {
  if (typeof window === 'undefined' || !cat || !isNotificationsEnabled()) return;

  const notifications: Array<{
    id: number;
    title: string;
    body: string;
    schedule: { at: Date };
  }> = [];

  // 1. Predict when hunger drops below 20 (decay rate: 6/hour)
  if (cat.stage !== 'egg' && cat.hunger > 20) {
    const hoursUntil20 = (cat.hunger - 20) / 6.0;
    const msUntil20 = Math.max(60_000, Math.round(hoursUntil20 * 3_600_000));
    notifications.push({
      id: ID_HUNGER_LOW,
      title: 'SneakyPaws 鬼祟肉球：主子肚餓啦！',
      body: `${cat.name} 飽食度跌穿 20 啦，快啲返嚟餵無穀物貓糧！`,
      schedule: { at: new Date(Date.now() + msUntil20) },
    });
  }

  // 2. Predict next poop (every 3 hours)
  if (cat.stage !== 'egg' && cat.poop_count < 5) {
    const nextPoopAt = cat.last_poop_at + 3 * 3_600_000;
    const deltaMs = Math.max(60_000, nextPoopAt - serverTimeMs);
    notifications.push({
      id: ID_POOP_SOON,
      title: 'SneakyPaws 鬼祟肉球：貓砂盆預警！',
      body: `${cat.name} 差唔多要去貓砂盆屙便便，記得幫手鏟屎呀！`,
      schedule: { at: new Date(Date.now() + deltaMs) },
    });
  }

  // 3. Homework return time
  const activeHw = homeworks.find((h) => h.status === 'in_progress' && h.ends_at);
  if (activeHw && activeHw.ends_at) {
    const deltaMs = Math.max(5_000, activeHw.ends_at - serverTimeMs);
    notifications.push({
      id: ID_HOMEWORK_DONE,
      title: 'SneakyPaws 鬼祟肉球：貓貓做完功課返嚟啦！',
      body: `${cat.name} 完成「${activeHw.title}」，快啲睇下佢篇搞笑日記！`,
      schedule: { at: new Date(Date.now() + deltaMs) },
    });
  }

  if (notifications.length === 0) return;

  try {
    if (Capacitor.isNativePlatform()) {
      await LocalNotifications.cancel({
        notifications: notifications.map((n) => ({ id: n.id })),
      });
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // Safe fallback when running on web browser
  }
}
