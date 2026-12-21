import { Capacitor } from '@capacitor/core';
import { apiClient } from './apiClient';
import type { GameStatePayload } from '@/lib/types';

export async function signInWithAppleOrGuest(currentUserId: string | null): Promise<GameStatePayload> {
  if (typeof window !== 'undefined' && Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios') {
    try {
      const { SignInWithApple } = await import('@capacitor-community/apple-sign-in');
      const res = await SignInWithApple.authorize({
        clientId: 'com.sneakypaws.app',
        redirectURI: 'https://sneakypaws.vercel.app',
        scopes: 'name email',
      });
      const appleSub = res.response?.user;
      if (appleSub) {
        const nick = res.response?.givenName || undefined;
        return apiClient.authApple(currentUserId, appleSub, nick);
      }
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : 'Apple 登入取消或失敗');
    }
  }
  throw new Error('Sign in with Apple 僅於 iOS 原生 App 提供，網頁版可使用「☁️ 雲端同步」6 位編號＋密碼互通進度！');
}

export async function purchaseIapProduct(
  userId: string,
  productId: string
): Promise<{ state: GameStatePayload; toast: string }> {
  const txId = `iap_${productId}_${userId}_${Date.now()}`;

  if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
    try {
      const { Purchases } = await import('@revenuecat/purchases-capacitor');
      const offerings = await Purchases.getOfferings();
      const pkg = offerings.current?.availablePackages?.find(
        (p) => p.product.identifier === productId
      );
      if (pkg) {
        const result = await Purchases.purchasePackage({ aPackage: pkg });
        const storeTxId = result.customerInfo?.originalAppUserId
          ? `rc_${result.customerInfo.originalAppUserId}_${Date.now()}`
          : txId;
        return apiClient.verifyIap(userId, productId, storeTxId, 'revenuecat_verified_receipt');
      }
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : '商店付款已取消或失敗');
    }
  }

  // Sandbox / Web test purchase flow verified by Worker transactions_log
  return apiClient.verifyIap(userId, productId, txId, `sandbox_jws_${productId}`);
}
