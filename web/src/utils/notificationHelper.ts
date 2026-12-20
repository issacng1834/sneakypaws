import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { Cat, DailyHomework } from '@/lib/types';

const NOTIF_ENABLED_KEY = 'sneakypaws_notif_enabled';
const QUIET_HOURS_KEY = 'sneakypaws_quiet_hours';

// 固定通知 ID，覆蓋舊排程以避免重複轟炸
const NOTIF_ID_HUNGER = 101;
const NOTIF_ID_POOP = 102;
const NOTIF_ID_HOMEWORK = 103;
const NOTIF_ID_TEST = 999;

export type ActiveHomeworkInput =
  | (DailyHomework & { completes_at?: number | null })
  | null
  | undefined;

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
      notifications: [
        { id: NOTIF_ID_HUNGER },
        { id: NOTIF_ID_POOP },
        { id: NOTIF_ID_HOMEWORK },
      ],
    });
  } catch {
    // 網頁版或無權限時安全略過
  }
}

/**
 * 統一更新三條貓咪護理本地通知（肚餓 101、便便 102、功課完成 103）。
 * 網頁版安全略過，絕不拋出錯誤。
 */
export async function syncPetNotifications(
  petData: Cat | null,
  activeHomework: ActiveHomeworkInput,
  serverTimeMs?: number
): Promise<void> {
  if (!isNativeNotificationSupported()) return;

  if (!isNotificationsEnabled() || !petData) {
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

  // ID 101：肚餓提醒（後端每小時扣減 6.0；蛋期不扣減）
  if (petData.stage === 'egg') {
    toCancel.push(NOTIF_ID_HUNGER);
  } else {
    let targetDate: Date;
    if (petData.hunger <= 20) {
      targetDate = new Date(now + 5 * 60_000);
    } else {
      const hoursUntil20 = (petData.hunger - 20) / 6.0;
      const msUntil20 = Math.max(60_000, Math.round(hoursUntil20 * 3_600_000));
      targetDate = new Date(now + msUntil20);
    }
    if (quietEnabled) {
      targetDate = applyQuietHours(targetDate, 0);
    }
    toSchedule.push({
      id: NOTIF_ID_HUNGER,
      title: '主子個碗見底啦喵！🥣',
      body: `${petData.name} 肚餓到扁嘴啦，快啲返嚟開罐罐或餵肉泥！`,
      schedule: { at: targetDate, allowWhileIdle: true },
    });
  }

  // ID 102：便便提醒（後端每 3 小時產生 1 次；蛋期不產生）
  if (petData.stage === 'egg') {
    toCancel.push(NOTIF_ID_POOP);
  } else {
    let targetDate: Date;
    if (petData.poop_count > 0) {
      targetDate = new Date(now + 10 * 60_000);
    } else {
      const nextPoopAt = petData.last_poop_at + 3 * 3_600_000;
      const deltaMs = Math.max(60_000, nextPoopAt - refNow);
      targetDate = new Date(now + deltaMs);
    }
    if (quietEnabled) {
      targetDate = applyQuietHours(targetDate, 1);
    }
    toSchedule.push({
      id: NOTIF_ID_POOP,
      title: '貓砂盆滿啦鏟屎官！💩',
      body: `${petData.name} 屙咗便便，快啲返嚟鏟屎，唔係好快會嫌污糟生病㗎！`,
      schedule: { at: targetDate, allowWhileIdle: true },
    });
  }

  // ID 103：做完功課返屋企提醒
  const finishAt = activeHomework?.completes_at ?? activeHomework?.ends_at ?? null;
  if (
    activeHomework &&
    activeHomework.status === 'in_progress' &&
    finishAt !== null &&
    finishAt > refNow
  ) {
    const deltaMs = Math.max(5_000, finishAt - refNow);
    let targetDate = new Date(now + deltaMs);
    if (quietEnabled) {
      targetDate = applyQuietHours(targetDate, 2);
    }
    toSchedule.push({
      id: NOTIF_ID_HOMEWORK,
      title: '做完功課返到屋企啦！🎒',
      body: `${petData.name} 做完【${activeHomework.title}】返到屋企啦，快啲返嚟睇搞笑功課日記同拎金幣！`,
      schedule: { at: targetDate, allowWhileIdle: true },
    });
  } else {
    toCancel.push(NOTIF_ID_HOMEWORK);
  }

  try {
    const cancelIds = [...toCancel, ...toSchedule.map((n) => n.id)];
    if (cancelIds.length > 0) {
      await LocalNotifications.cancel({
        notifications: cancelIds.map((id) => ({ id })),
      });
    }
    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // 網頁版或權限未授予時安全降級
  }
}

/**
 * 測試 5 秒後彈出通知：直接以當前時間 + 5 秒排程，完全繞過夜間勿擾檢查。
 */
export async function scheduleTestNotification(): Promise<{
  ok: boolean;
  mode: 'native' | 'web';
  message: string;
}> {
  if (!isNativeNotificationSupported()) {
    return {
      ok: true,
      mode: 'web',
      message: '🌐 目前為網頁版環境，已安全略過原生推送（打包 APK 後將準時 5 秒後彈出）',
    };
  }

  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') {
      return {
        ok: false,
        mode: 'native',
        message: '🔕 未取得手機通知權限，請到系統設定允許 SneakyPaws 發送通知',
      };
    }

    await LocalNotifications.cancel({
      notifications: [{ id: NOTIF_ID_TEST }],
    });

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

    return {
      ok: true,
      mode: 'native',
      message: '⏱️ 已排程測試通知！請於 5 秒內鎖屏或切換到桌面查看橫幅',
    };
  } catch {
    return {
      ok: false,
      mode: 'native',
      message: '⚠️ 排程測試通知失敗，請檢查手機通知權限設定',
    };
  }
}
