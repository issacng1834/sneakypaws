'use client';

import React, { useEffect, useState } from 'react';
import { OUTING_AREAS } from '@/lib/catalog';
import type { CatState, GameStatePayload, UserState } from '@/lib/types';
import { runRewardedAdOrInstant } from '@/utils/admobHelper';
import { apiClient } from '@/utils/apiClient';

interface OutingModalProps {
  user: UserState;
  cat: CatState;
  serverTime: number;
  onClose: () => void;
  onStateUpdated: (state: GameStatePayload, msg: string) => void;
}

export const OutingModal: React.FC<OutingModalProps> = ({
  user,
  cat,
  serverTime,
  onClose,
  onStateUpdated,
}) => {
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(serverTime);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow((n) => n + 1000), 1000);
    return () => window.clearInterval(id);
  }, []);

  const isOuting = cat.status === 'outing' && cat.outing_ends_at !== null;
  const remainingMs = isOuting && cat.outing_ends_at ? Math.max(0, cat.outing_ends_at - now) : 0;
  const isReady = isOuting && remainingMs <= 0;

  const formatDuration = (ms: number) => {
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-md glass-sheet rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-[#3b332d]">🎒 外出尋寶派遣</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-full bg-[#e87a64] text-white text-xs font-black"
          >
            關閉
          </button>
        </div>

        {isOuting ? (
          <div className="p-4 rounded-2xl bg-white/85 text-center space-y-3">
            <div className="text-3xl">{isReady ? '🎁' : '🐾'}</div>
            <div className="text-sm font-black text-[#3b332d]">
              {isReady ? `${cat.name} 尋寶返到屋企啦！` : `${cat.name} 正在尋寶途中...`}
            </div>
            {!isReady && (
              <div className="text-2xl font-mono font-black text-[#e87a64]">
                {formatDuration(remainingMs)}
              </div>
            )}
            {isReady ? (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setErr(null);
                  try {
                    const res = await apiClient.claimOuting(user.id);
                    onStateUpdated(res.state, res.toast);
                    onClose();
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : '領獎失敗');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="w-full py-3 rounded-2xl bg-emerald-500 text-white text-xs font-black"
              >
                🎉 迎接返屋企並收成戰利品！
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setErr(null);
                  try {
                    const res = await runRewardedAdOrInstant(user.id, user.no_ads, 'halve_outing');
                    onStateUpdated(res.state, res.toast);
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : '加速失敗');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="w-full py-2.5 rounded-2xl bg-[#3b332d] text-white text-xs font-black"
              >
                {user.no_ads === 1
                  ? '👑 免廣告特權・一鍵縮短一半等待時間'
                  : '🎬 睇激勵視頻・縮短一半尋寶時間'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {OUTING_AREAS.map((area) => (
              <div key={area.id} className="p-3 rounded-2xl bg-white/85 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-black text-[#3b332d]">{area.nameZh}</div>
                  <div className="text-[11px] font-bold text-[#7c6d62]">
                    {area.durationLabel}・{area.rewardLabel}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setErr(null);
                    try {
                      const res = await apiClient.startOuting(user.id, area.id);
                      onStateUpdated(res.state, res.toast);
                      onClose();
                    } catch (e) {
                      setErr(e instanceof Error ? e.message : '出發失敗');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#e87a64] text-white text-xs font-black shrink-0"
                >
                  出發！
                </button>
              </div>
            ))}
          </div>
        )}

        {err && <div className="text-xs font-black text-red-600 text-center">{err}</div>}
      </div>
    </div>
  );
};

interface OfflineRewardModalProps {
  user: UserState;
  pendingOffline: GameStatePayload['pendingOffline'];
  onClose: () => void;
  onStateUpdated: (state: GameStatePayload, msg: string) => void;
}

export const OfflineRewardModal: React.FC<OfflineRewardModalProps> = ({
  user,
  pendingOffline,
  onClose,
  onStateUpdated,
}) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-sm glass-sheet rounded-3xl p-5 text-center space-y-3">
        <div className="text-3xl">🪙</div>
        <h2 className="text-base font-black text-[#3b332d]">離線被動收益結算</h2>
        <p className="text-xs font-bold text-[#7c6d62]">
          主子努力看屋企 {pendingOffline.minutes} 分鐘！家具加成 +{pendingOffline.furnitureBonusPct}%
          {pendingOffline.vitalityAura ? '・✨ 元氣滿滿 +25%' : ''}
        </p>

        <div className="p-3 rounded-2xl bg-white/85 flex justify-center gap-6 text-sm font-black text-[#3b332d]">
          <span>🪙 +{pendingOffline.coins}</span>
          <span>🐟 +{pendingOffline.fish}</span>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            disabled={busy || (pendingOffline.coins <= 0 && pendingOffline.fish <= 0)}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                const res = await apiClient.claimOffline(user.id);
                onStateUpdated(res.state, res.toast);
                onClose();
              } catch (e) {
                setErr(e instanceof Error ? e.message : '領取失敗');
              } finally {
                setBusy(false);
              }
            }}
            className="w-full py-2.5 rounded-2xl bg-[#f4a261] text-white text-xs font-black disabled:opacity-50"
          >
            普通領取
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                const res = await runRewardedAdOrInstant(user.id, user.no_ads, 'offline_double');
                onStateUpdated(res.state, res.toast);
                onClose();
              } catch (e) {
                setErr(e instanceof Error ? e.message : '翻倍失敗');
              } finally {
                setBusy(false);
              }
            }}
            className="w-full py-2.5 rounded-2xl bg-[#e87a64] text-white text-xs font-black"
          >
            {user.no_ads === 1 ? '👑 免廣告特權・一鍵雙倍秒領' : '🎬 睇激勵視頻・離線收益 2 倍領取！'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 rounded-2xl bg-stone-200 text-[#3b332d] text-xs font-black"
          >
            稍後再領
          </button>
        </div>

        {err && <div className="text-xs font-black text-red-600">{err}</div>}
      </div>
    </div>
  );
};
