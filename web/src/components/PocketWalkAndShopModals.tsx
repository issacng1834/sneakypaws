'use client';

import React, { useState } from 'react';
import { IAP_PRODUCTS } from '@/lib/catalog';
import type { CatState, GameStatePayload, UserState } from '@/lib/types';
import { apiClient } from '@/utils/apiClient';
import { purchaseIapProduct } from '@/utils/iapHelper';
import {
  isDesktopWalkSimAllowed,
  isWalkingFeatureSupported,
  readTodayAndroidSteps,
} from '@/utils/pedometerHelper';

interface PocketWalkModalProps {
  user: UserState;
  cat: CatState;
  walkModeActive: boolean;
  onToggleWalkMode: () => void;
  onClose: () => void;
  onStateUpdated: (state: GameStatePayload, msg: string) => void;
}

export const PocketWalkModal: React.FC<PocketWalkModalProps> = ({
  user,
  cat,
  walkModeActive,
  onToggleWalkMode,
  onClose,
  onStateUpdated,
}) => {
  const [busy, setBusy] = useState(false);
  const [powerSaver, setPowerSaver] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // 嚴格防護：iOS 裝置或 iOS 瀏覽器絕對不渲染任何散步介面
  const androidNative = isWalkingFeatureSupported();
  const desktopSim = isDesktopWalkSimAllowed();
  if (!androidNative && !desktopSim) return null;

  const milestones = [1000, 3000, 5000, 8000];

  const handleSyncAndroid = async () => {
    setBusy(true);
    setErr(null);
    try {
      const steps = await readTodayAndroidSteps();
      if (steps === null) {
        setErr('未能讀取 Android 步數感應器，請檢查「體能活動」權限');
        return;
      }
      const res = await apiClient.syncSteps(user.id, steps);
      onStateUpdated(res.state, res.toast);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '步數同步失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleSim500 = async () => {
    setBusy(true);
    setErr(null);
    try {
      const nextSteps = (cat.daily_steps || 0) + 500;
      const res = await apiClient.syncSteps(user.id, nextSteps);
      onStateUpdated(res.state, res.toast);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '模擬散步失敗');
    } finally {
      setBusy(false);
    }
  };

  if (powerSaver) {
    return (
      <div
        onClick={() => setPowerSaver(false)}
        className="fixed inset-0 z-[60] bg-black text-stone-400 flex flex-col items-center justify-center p-6 text-center select-none"
      >
        <div className="text-4xl mb-2">🌙</div>
        <div className="text-sm font-black">口袋陪跑省電暗屏模式</div>
        <div className="text-xs mt-1">今日步數：{cat.daily_steps.toLocaleString()} / 15,000 步</div>
        <div className="text-[11px] mt-6 opacity-70">輕觸螢幕任意位置恢復畫面</div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-md glass-sheet rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-[#3b332d]">👟 帶主子散步（口袋陪跑）</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-full bg-[#e87a64] text-white text-xs font-black"
          >
            關閉
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-white/85 space-y-2">
          <div className="flex justify-between text-xs font-black text-[#3b332d]">
            <span>今日步數：{cat.daily_steps.toLocaleString()} 步</span>
            <span className="text-[#7c6d62]">上限 15,000 步</span>
          </div>
          <div className="w-full h-3 rounded-full bg-stone-200 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all"
              style={{ width: `${Math.min(100, (cat.daily_steps / 8000) * 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-black text-[#7c6d62]">
            {milestones.map((m) => (
              <span key={m} className={cat.daily_steps >= m ? 'text-emerald-600' : ''}>
                {cat.daily_steps >= m ? '✅' : '🎯'} {m}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              onToggleWalkMode();
              onClose();
            }}
            className="w-full py-2.5 rounded-2xl bg-[#e87a64] text-white text-xs font-black"
          >
            {walkModeActive ? '🏠 結束海濱陪跑返回房間' : '🌊 開啟海濱長廊陪跑畫布'}
          </button>

          <button
            type="button"
            onClick={() => setPowerSaver(true)}
            className="w-full py-2.5 rounded-2xl bg-[#3b332d] text-white text-xs font-black"
          >
            🌙 切換省電暗屏口袋模式
          </button>

          {androidNative && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSyncAndroid}
              className="w-full py-2.5 rounded-2xl bg-emerald-500 text-white text-xs font-black"
            >
              🔄 立即同步 Android 計步器
            </button>
          )}

          {desktopSim && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSim500}
              className="w-full py-2 rounded-2xl bg-sky-100 text-sky-900 text-xs font-black"
            >
              🧪 模擬散步 +500 步（桌面測試）
            </button>
          )}
        </div>

        {err && <div className="text-xs font-black text-red-600 text-center">{err}</div>}
      </div>
    </div>
  );
};

interface ShopIapModalProps {
  user: UserState;
  hkDate: string;
  serverTime: number;
  onClose: () => void;
  onStateUpdated: (state: GameStatePayload, msg: string) => void;
}

export const ShopIapModal: React.FC<ShopIapModalProps> = ({
  user,
  hkDate,
  serverTime,
  onClose,
  onStateUpdated,
}) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const hasMonthly = user.monthly_card_until > serverTime;
  const monthlyClaimedToday = user.monthly_card_last_claim === hkDate;

  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-lg glass-sheet rounded-3xl p-4 max-h-[88dvh] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-[#3b332d]">💎 SneakyPaws 貓奴商店</h2>
            <p className="text-[11px] font-bold text-[#7c6d62]">StoreKit 2 / RevenueCat 雲端防重複驗單保護</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-full bg-[#e87a64] text-white text-xs font-black"
          >
            關閉
          </button>
        </div>

        {hasMonthly && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 flex items-center justify-between">
            <div className="text-xs font-black text-amber-900">
              👑 貓奴月卡生效中（至 {new Date(user.monthly_card_until).toLocaleDateString('zh-HK')}）
            </div>
            <button
              type="button"
              disabled={busy || monthlyClaimedToday}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await apiClient.claimMonthlyCard(user.id);
                  onStateUpdated(res.state, res.toast);
                } catch (e) {
                  setErr(e instanceof Error ? e.message : '領取失敗');
                } finally {
                  setBusy(false);
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-black disabled:opacity-50"
            >
              {monthlyClaimedToday ? '今日已領' : '領今日 25💎+2碎片'}
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {IAP_PRODUCTS.map((p) => {
            const ownedNoAds = p.id === 'com.sneakypaws.noads' && user.no_ads === 1;
            return (
              <div key={p.id} className="p-3 rounded-2xl bg-white/85 border border-[#e7dcd0] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black">
                      {p.badge}
                    </span>
                    <span className="text-xs font-black text-[#3b332d]">{p.nameZh}</span>
                  </div>
                  <div className="text-[11px] font-bold text-[#7c6d62] mt-0.5">{p.descZh}</div>
                </div>
                <button
                  type="button"
                  disabled={busy || ownedNoAds}
                  onClick={async () => {
                    setBusy(true);
                    setErr(null);
                    try {
                      const res = await purchaseIapProduct(user.id, p.id);
                      onStateUpdated(res.state, res.toast);
                    } catch (e) {
                      setErr(e instanceof Error ? e.message : '購買失敗');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#3b332d] text-white text-xs font-black shrink-0 disabled:opacity-50"
                >
                  {ownedNoAds ? '已開通' : p.priceUsd}
                </button>
              </div>
            );
          })}
        </div>

        {err && <div className="text-xs font-black text-red-600 text-center">{err}</div>}
      </div>
    </div>
  );
};
