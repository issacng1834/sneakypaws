import { Capacitor } from '@capacitor/core';
import { apiClient } from './apiClient';
import type { GameStatePayload } from '@/lib/types';

export type RewardPlacement = 'offline_double' | 'daily_free_gacha' | 'halve_outing';

/**
 * 激勵視頻廣告橋接：
 * - 嚴禁彈出任何強迫性插頁廣告
 * - 若已購買 no_ads === 1，直接免播廣告呼叫後端秒領獎勵
 * - 未購買者於原生環境呼叫 @capacitor-community/admob Rewarded Video，完成後送 SSV 簽章給 Worker 核發
 */
export async function runRewardedAdOrInstant(
  userId: string,
  noAds: number,
  placement: RewardPlacement
): Promise<{ state: GameStatePayload; toast: string }> {
  const txId = `ssv_${placement}_${userId}_${Date.now()}`;

  if (noAds === 1) {
    return apiClient.verifyAdSsv(userId, placement, txId, 'no_ads_vip_bypass');
  }

  if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
    try {
      const { AdMob } = await import('@capacitor-community/admob');
      await AdMob.initialize();
      const adId =
        Capacitor.getPlatform() === 'ios'
          ? 'ca-app-pub-3940256099942544/1712485313'
          : 'ca-app-pub-3940256099942544/5224354917';
      await AdMob.prepareRewardVideoAd({
        adId,
        ssv: { userId, customData: placement },
      });
      const reward = await AdMob.showRewardVideoAd();
      if (!reward) {
        throw new Error('未完整觀看激勵視頻');
      }
      return apiClient.verifyAdSsv(userId, placement, txId, `admob_ssv_${reward.type}_${reward.amount}`);
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : '激勵廣告載入失敗，請稍後再試');
    }
  }

  // Web preview simulation for rewarded video
  await new Promise((r) => setTimeout(r, 900));
  return apiClient.verifyAdSsv(userId, placement, txId, `web_ssv_verified_${placement}`);
}
