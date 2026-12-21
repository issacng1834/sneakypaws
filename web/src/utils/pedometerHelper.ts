import { Capacitor } from '@capacitor/core';

/**
 * 嚴格偵測是否為 iOS 裝置或 iOS 瀏覽器（包含 iPhone / iPad / iPod / iPadOS）
 */
export function isIosDeviceOrBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (Capacitor.getPlatform() === 'ios') return true;
  } catch {
    // ignore
  }
  const ua = window.navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS Safari reports MacIntel with touch points
  if (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1) return true;
  return false;
}

/**
 * 統一平台分流判斷函數：
 * 只有當 Capacitor.getPlatform() === 'android'（且非 iOS）時先回傳 true。
 * 當回傳 false 時，嚴禁初始化計步器、嚴禁請求運動權限、亦嚴禁呼叫 /api/steps/sync。
 */
export function isWalkingFeatureSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (isIosDeviceOrBrowser()) return false;
  try {
    return Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

/**
 * 僅供非 iOS 之桌面開發瀏覽器測試「模擬散步 +500 步」使用。
 * iPhone / iPad / iOS App 一律強制回傳 false，完全隱藏任何散步介面。
 */
export function isDesktopWalkSimAllowed(): boolean {
  if (typeof window === 'undefined') return false;
  if (isIosDeviceOrBrowser()) return false;
  try {
    return !Capacitor.isNativePlatform();
  } catch {
    return true;
  }
}

/**
 * 讀取 Android 今日步數（僅限 isWalkingFeatureSupported() === true 時執行）
 */
export async function readTodayAndroidSteps(): Promise<number | null> {
  if (!isWalkingFeatureSupported()) {
    return null;
  }
  try {
    const { CapacitorPedometer } = await import('@capgo/capacitor-pedometer');
    const available = await CapacitorPedometer.isAvailable();
    if (!available?.stepCounting) return null;

    const perm = await CapacitorPedometer.checkPermissions();
    if (perm.activityRecognition !== 'granted') {
      const req = await CapacitorPedometer.requestPermissions();
      if (req.activityRecognition !== 'granted') return null;
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const res = await CapacitorPedometer.getMeasurement({
      start: startOfDay.getTime(),
      end: Date.now(),
    });
    return typeof res?.numberOfSteps === 'number' ? Math.max(0, Math.floor(res.numberOfSteps)) : null;
  } catch {
    return null;
  }
}
