import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { CatState } from '@/lib/types';

const NOTIF_ENABLED_KEY = 'sneakypaws_notif_enabled';
const QUIET_HOURS_KEY = 'sneakypaws_quiet_hours';

const NOTIF_ID_HUNGER = 101;
const NOTIF_ID_OUTING = 102;
const NOTIF_ID_TEST = 999;

export function isNativeNotificationSupported(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNotificationsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = window.localStorage.getItem(NOTIF_ENABLED_KEY);
  if (saved === null) return true;
  return saved === '1' || saved === 'true';
}

export function setNotificationsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(NOTIF_ENABLED_KEY, enabled ? 'true' : 'false');
  if (!enabled) {
    void cancelAllPetNotifications();
  }
}

export function isQuietHoursEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = window.localStorage.getItem(QUIET_HOURS_KEY);
  if (saved === null) return true;
  return saved !== 'false' && saved !== '0';
}

export function setQuietHoursEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(QUIET_HOURS_KEY, enabled ? 'true' : 'false');
}

/**
 * 夜間勿擾時間順延邏輯：
 * 若目標時間落於本地 00:00:00 至 07:59:59，自動調整為同一日朝早 08:00:00 加上 staggerMinutes 偏移。
 */
export function applyQuietHours(targetDate: Date, staggerMinutes = 0): Date {
  const adjusted = new Date(targetDate.getTime());
  const hour = adjusted.getHours();
  if (hour >= 0 && hour < 8) {
    adjusted.setHours(8, staggerMinutes, 0, 0);
  }
  return adjusted;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!isNativeNotificationSupported()) return false;
  try {
    const perm = await LocalNotifications.requestPermissions();
    return perm.display === 'granted';
  } catch {
    return false;
  }
}

export async function cancelAllPetNotifications(): Promise<void> {
  if (!isNativeNotificationSupported()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: NOTIF_ID_HUNGER }, { id: NOTIF_ID_OUTING }],
    });
  } catch {
    // 網頁版安全略過
  }
}

export async function syncPetNotifications(
  cat: CatState | null,
  serverTimeMs?: number
): Promise<void> {
  if (!isNativeNotificationSupported()) return;
  if (!isNotificationsEnabled() || !cat) {
    await cancelAllPetNotifications();
    return;
  }

  const now = Date.now();
  const refNow = serverTimeMs ?? now;
  const quietEnabled = isQuietHoursEnabled();
  const toSchedule: Array<{
    id: number;
    title: string;
    body: string;
    schedule: { at: Date; allowWhileIdle: boolean };
  }> = [];
  const toCancel: number[] = [];

  // 1. 肚餓提醒
  let hungerDate: Date;
  if (cat.hunger <= 25) {
    hungerDate = new Date(now + 10 * 60_000);
  } else {
    const hoursUntil25 = (cat.hunger - 25) / 3.5;
    hungerDate = new Date(now + Math.max(60_000, Math.round(hoursUntil25 * 3_600_000)));
  }
  if (quietEnabled) hungerDate = applyQuietHours(hungerDate, 0);
  toSchedule.push({
    id: NOTIF_ID_HUNGER,
    title: '主子個碗見底啦喵！🥣',
    body: `${cat.name} 肚餓啦，快啲返嚟開吞拿魚罐罐俾佢！`,
    schedule: { at: hungerDate, allowWhileIdle: true },
  });

  // 2. 外出尋寶返屋企提醒
  if (cat.status === 'outing' && cat.outing_ends_at && cat.outing_ends_at > refNow) {
    const deltaMs = Math.max(5_000, cat.outing_ends_at - refNow);
    let outingDate = new Date(now + deltaMs);
    if (quietEnabled) outingDate = applyQuietHours(outingDate, 2);
    toSchedule.push({
      id: NOTIF_ID_OUTING,
      title: '主子尋寶返到屋企啦！🎒',
      body: `${cat.name} 帶住金幣、家具碎片同新漫畫日記返嚟啦！`,
      schedule: { at: outingDate, allowWhileIdle: true },
    });
  } else {
    toCancel.push(NOTIF_ID_OUTING);
  }

  try {
    const cancelIds = [...toCancel, ...toSchedule.map((n) => n.id)];
    if (cancelIds.length > 0) {
      await LocalNotifications.cancel({ notifications: cancelIds.map((id) => ({ id })) });
    }
    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // 安全略過
  }
}

export async function scheduleTestNotification(): Promise<{ ok: boolean; message: string }> {
  if (!isNativeNotificationSupported()) {
    return {
      ok: true,
      message: '🌐 目前為網頁版環境，已安全略過原生推送（打包 APK 後將準時 5 秒後彈出）',
    };
  }
  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') {
      return { ok: false, message: '🔕 未取得手機通知權限，請到系統設定允許通知' };
    }
    await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID_TEST }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: NOTIF_ID_TEST,
          title: 'SneakyPaws 測試通知 🔔',
          body: '喵～手機本地通知正常運作中！（5 秒測試成功）',
          schedule: { at: new Date(Date.now() + 5_000), allowWhileIdle: true },
        },
      ],
    });
    return { ok: true, message: '⏱️ 已排程測試通知！請於 5 秒內鎖屏或切換到桌面查看橫幅' };
  } catch {
    return { ok: false, message: '⚠️ 排程測試通知失敗' };
  }
}
