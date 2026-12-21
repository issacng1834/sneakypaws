'use client';

import React, { useState } from 'react';
import { ACCESSORY_CATALOG, FURNITURE_CATALOG, RARITY_BADGE } from '@/lib/catalog';
import type { CatState, FurnitureItem, GameStatePayload, UserState } from '@/lib/types';
import { runRewardedAdOrInstant } from '@/utils/admobHelper';
import { apiClient } from '@/utils/apiClient';
import { triggerHaptic } from '@/utils/hapticsHelper';

interface BlindBoxGachaModalProps {
  user: UserState;
  cat: CatState;
  furniture: FurnitureItem[];
  hkDate: string;
  onClose: () => void;
  onStateUpdated: (state: GameStatePayload, msg: string) => void;
  onEnterDecorate: () => void;
}

export const BlindBoxGachaModal: React.FC<BlindBoxGachaModalProps> = ({
  user,
  cat,
  furniture,
  hkDate,
  onClose,
  onStateUpdated,
  onEnterDecorate,
}) => {
  const [tab, setTab] = useState<'gacha' | 'furniture' | 'accessories'>('gacha');
  const [busy, setBusy] = useState(false);
  const [drawnResult, setDrawnResult] = useState<Array<{ code: string; nameZh: string; rarity: string; isNew: boolean }> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const ownedAccessories: string[] = (() => {
    try {
      return JSON.parse(cat.owned_accessories_json || '["red_collar"]') as string[];
    } catch {
      return ['red_collar'];
    }
  })();

  const handleDraw = async (mode: 'coins_1' | 'ticket_1' | 'sport_ticket_1' | 'gems_1' | 'gems_10' | 'shards_exchange') => {
    setBusy(true);
    setErr(null);
    try {
      void triggerHaptic('heavy');
      const res = await apiClient.drawGacha(user.id, mode);
      setDrawnResult(res.drawn);
      onStateUpdated(res.state, `🎁 抽出 ${res.drawn.map((d) => d.nameZh).join('、')}！`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '抽獎失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleAdFreeDraw = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await runRewardedAdOrInstant(user.id, user.no_ads, 'daily_free_gacha');
      onStateUpdated(res.state, res.toast);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '領取失敗');
    } finally {
      setBusy(false);
    }
  };

  const togglePlaceFurniture = async (target: FurnitureItem) => {
    setBusy(true);
    try {
      const nextPlaced = target.is_placed === 1 ? 0 : 1;
      const res = await apiClient.saveFurnitureLayout(user.id, [
        {
          item_code: target.item_code,
          is_placed: nextPlaced,
          pos_x: target.pos_x,
          pos_y: target.pos_y,
          layer_z: target.layer_z,
        },
      ]);
      onStateUpdated(res.state, res.toast);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '更新擺放失敗');
    } finally {
      setBusy(false);
    }
  };

  const dailyAdUsed = user.free_ad_gacha_date === hkDate;

  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-lg glass-sheet rounded-3xl p-4 max-h-[88dvh] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-[#3b332d]">🎁 家居盲盒・倉庫換裝</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-full bg-[#e87a64] text-white text-xs font-black"
          >
            關閉
          </button>
        </div>

        <div className="flex gap-1.5 bg-white/60 p-1 rounded-2xl">
          {[
            { id: 'gacha' as const, label: '✨ 抽盲盒' },
            { id: 'furniture' as const, label: `🛋️ 家具 (${furniture.length})` },
            { id: 'accessories' as const, label: `🎀 飾品 (${ownedAccessories.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 py-1.5 rounded-xl text-xs font-black ${
                tab === t.id ? 'bg-[#3b332d] text-white' : 'text-[#6b5d52]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {tab === 'gacha' && (
            <>
              <div className="grid grid-cols-2 gap-2 text-xs font-black">
                <div className="p-2.5 rounded-2xl bg-white/80">🎟️ 免費盲盒券：{user.gacha_tickets}</div>
                <div className="p-2.5 rounded-2xl bg-white/80">🏃 運動盲盒券：{user.sport_tickets}</div>
                <div className="p-2.5 rounded-2xl bg-white/80">🧩 家具碎片：{user.furniture_shards}/5</div>
                <div className="p-2.5 rounded-2xl bg-white/80">💎 寶石：{user.gems}</div>
              </div>

              {drawnResult && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 space-y-1.5">
                  <div className="text-xs font-black text-amber-900">🎉 盲盒開箱結果：</div>
                  <div className="flex flex-wrap gap-1.5">
                    {drawnResult.map((d, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-full bg-white text-xs font-black text-[#3b332d] shadow-sm">
                        [{d.rarity}] {d.nameZh} {d.isNew ? '🆕' : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDraw('coins_1')}
                  className="w-full py-2.5 rounded-2xl bg-[#f4a261] text-white text-xs font-black shadow"
                >
                  🪙 金幣單抽（150 金幣）
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy || user.gacha_tickets < 1}
                    onClick={() => handleDraw('ticket_1')}
                    className="py-2.5 rounded-2xl bg-emerald-500 text-white text-xs font-black disabled:opacity-50"
                  >
                    🎟️ 免費券單抽 ({user.gacha_tickets})
                  </button>
                  <button
                    type="button"
                    disabled={busy || user.sport_tickets < 1}
                    onClick={() => handleDraw('sport_ticket_1')}
                    className="py-2.5 rounded-2xl bg-sky-500 text-white text-xs font-black disabled:opacity-50"
                  >
                    🏃 運動限定抽 ({user.sport_tickets})
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy || user.gems < 20}
                    onClick={() => handleDraw('gems_1')}
                    className="py-2.5 rounded-2xl bg-purple-500 text-white text-xs font-black disabled:opacity-50"
                  >
                    💎 寶石單抽 (20💎)
                  </button>
                  <button
                    type="button"
                    disabled={busy || user.gems < 180}
                    onClick={() => handleDraw('gems_10')}
                    className="py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-500 text-white text-xs font-black disabled:opacity-50"
                  >
                    ✨ 寶石十連抽 (180💎 保底SR+)
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy || user.furniture_shards < 5}
                  onClick={() => handleDraw('shards_exchange')}
                  className="w-full py-2.5 rounded-2xl bg-amber-500 text-white text-xs font-black disabled:opacity-50"
                >
                  🧩 5 塊家具碎片必出 SR/SSR 限定家具
                </button>
                <button
                  type="button"
                  disabled={busy || dailyAdUsed}
                  onClick={handleAdFreeDraw}
                  className="w-full py-2.5 rounded-2xl bg-[#3b332d] text-white text-xs font-black disabled:opacity-50"
                >
                  {dailyAdUsed
                    ? '✅ 今日免費額外盲盒已領取'
                    : user.no_ads === 1
                    ? '👑 免廣告特權・一鍵秒領每日免費盲盒'
                    : '🎬 睇激勵視頻・每日免費額外抽一次'}
                </button>
              </div>
            </>
          )}

          {tab === 'furniture' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEnterDecorate();
                }}
                className="w-full py-2 rounded-2xl bg-[#e87a64] text-white text-xs font-black"
              >
                ✋ 進入畫布拖曳佈置模式（自由調整座標與前後圖層）
              </button>
              {furniture.map((item) => {
                const def = FURNITURE_CATALOG[item.item_code];
                const badge = RARITY_BADGE[item.rarity] || RARITY_BADGE.N;
                return (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-2xl bg-white/85 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${badge.color}`}>
                          {badge.label}
                        </span>
                        <span className="text-xs font-black text-[#3b332d] truncate">
                          {def?.nameZh || item.item_code}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-[#7c6d62] mt-0.5">
                        離線收益 +{item.income_bonus}%・圖層 Z={item.layer_z}・數量 {item.quantity}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => togglePlaceFurniture(item)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black shrink-0 ${
                        item.is_placed === 1
                          ? 'bg-emerald-500 text-white'
                          : 'bg-stone-200 text-[#3b332d]'
                      }`}
                    >
                      {item.is_placed === 1 ? '擺放中' : '擺出嚟'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'accessories' && (
            <div className="space-y-2">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const res = await apiClient.equipAccessory(user.id, null);
                  onStateUpdated(res.state, res.toast);
                }}
                className="w-full py-2 rounded-xl bg-stone-200 text-xs font-black text-[#3b332d]"
              >
                卸下目前飾品
              </button>
              {ownedAccessories.map((code) => {
                const def = ACCESSORY_CATALOG[code];
                if (!def) return null;
                const equipped = cat.accessory_id === code;
                return (
                  <div key={code} className="p-2.5 rounded-2xl bg-white/85 flex items-center justify-between">
                    <div className="text-xs font-black text-[#3b332d]">
                      {def.emoji} {def.nameZh}
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const res = await apiClient.equipAccessory(user.id, code);
                        onStateUpdated(res.state, res.toast);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black ${
                        equipped ? 'bg-[#e87a64] text-white' : 'bg-[#3b332d] text-white'
                      }`}
                    >
                      {equipped ? '穿戴中' : '幫主子戴上'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {err && <div className="text-xs font-black text-red-600 text-center">{err}</div>}
        </div>
      </div>
    </div>
  );
};
