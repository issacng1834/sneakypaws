'use client';

import React, { useState } from 'react';
import { BREED_CATALOG } from '@/lib/catalog';
import type { CatBreed, GameStatePayload } from '@/lib/types';
import { apiClient } from '@/utils/apiClient';
import { signInWithAppleOrGuest } from '@/utils/iapHelper';
import { triggerHaptic } from '@/utils/hapticsHelper';

interface AdoptModalProps {
  userId: string;
  defaultNickname: string;
  onAdopted: (state: GameStatePayload) => void;
  onBoundDevice: (state: GameStatePayload, msg: string) => void;
}

export const AdoptModal: React.FC<AdoptModalProps> = ({
  userId,
  defaultNickname,
  onAdopted,
  onBoundDevice,
}) => {
  const [tab, setTab] = useState<'adopt' | 'restore'>('adopt');
  const [nickname, setNickname] = useState(defaultNickname || '香港貓奴');
  const [catName, setCatName] = useState('波蘿包');
  const [breed, setBreed] = useState<CatBreed>('british_shorthair');
  const [restoreCode, setRestoreCode] = useState('');
  const [restorePin, setRestorePin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdopt = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      void triggerHaptic('medium');
      const state = await apiClient.adoptCat(userId, catName.trim(), breed, nickname.trim());
      onAdopted(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : '領養失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiClient.bindDevice(restoreCode.trim(), restorePin.trim());
      onBoundDevice(res.state, `☁️ 已成功繼承玩家 #${res.state.user.invite_code} 嘅雲端進度！`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '引繼失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleApple = async () => {
    setBusy(true);
    setError(null);
    try {
      const state = await signInWithAppleOrGuest(userId);
      onBoundDevice(state, '🍎 Apple 帳號雲端同步成功！');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Apple 登入失敗');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-gradient-to-br from-[#fff5e6] via-[#fcead7] to-[#f4dcc4]">
      <div className="w-full max-w-md glass-sheet rounded-3xl p-5 shadow-2xl max-h-[90dvh] overflow-y-auto">
        <div className="text-center mb-4">
          <div className="text-3xl mb-1">🐾</div>
          <h1 className="text-xl font-black text-[#3b332d]">歡迎嚟到 SneakyPaws 鬼祟肉球</h1>
          <p className="text-xs font-bold text-[#7c6d62] mt-1">2D 治癒系貓咪養成・盲盒小窩佈置</p>
        </div>

        <div className="flex gap-2 mb-4 bg-white/60 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setTab('adopt');
              setError(null);
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-black transition ${
              tab === 'adopt' ? 'bg-[#3b332d] text-white' : 'text-[#6b5d52]'
            }`}
          >
            🐱 領養新主子
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('restore');
              setError(null);
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-black transition ${
              tab === 'restore' ? 'bg-[#3b332d] text-white' : 'text-[#6b5d52]'
            }`}
          >
            ☁️ 跨裝置繼承舊帳
          </button>
        </div>

        {tab === 'adopt' ? (
          <form onSubmit={handleAdopt} className="space-y-3">
            <div>
              <label className="block text-xs font-black text-[#594b41] mb-1">鏟屎官暱稱</label>
              <input
                type="text"
                maxLength={16}
                required
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white/90 border border-[#e3d7cb] text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-[#594b41] mb-1">主子大名</label>
              <input
                type="text"
                maxLength={12}
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white/90 border border-[#e3d7cb] text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-[#594b41] mb-1.5">選擇 2D 動畫品種</label>
              <div className="grid grid-cols-1 gap-2">
                {(Object.keys(BREED_CATALOG) as CatBreed[]).map((b) => {
                  const info = BREED_CATALOG[b];
                  const active = breed === b;
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBreed(b)}
                      className={`p-2.5 rounded-2xl text-left border transition flex items-center gap-3 ${
                        active
                          ? 'bg-[#fff2e2] border-[#e87a64] ring-2 ring-[#e87a64]/30'
                          : 'bg-white/70 border-[#e7dcd0]'
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-full shrink-0 border-2 border-white shadow"
                        style={{ backgroundColor: info.bodyColor }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#3b332d]">{info.nameZh}</div>
                        <div className="text-[11px] font-bold text-[#7c6d62] truncate">{info.descZh}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && <div className="text-xs font-black text-red-600 text-center">{error}</div>}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-2xl bg-[#e87a64] text-white text-sm font-black shadow-lg active:scale-95 transition disabled:opacity-60"
            >
              {busy ? '領養手續辦理中...' : '✨ 立即領養並展開治癒生活'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRestore} className="space-y-3">
            <p className="text-xs font-bold text-[#6b5d52]">
              輸入另一部裝置（網頁版或手機 App）嘅 6 位數玩家編號同 6 位數同步密碼，即時同步全部進度！
            </p>
            <div>
              <label className="block text-xs font-black text-[#594b41] mb-1">6 位數玩家編號</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="例如：123456"
                value={restoreCode}
                onChange={(e) => setRestoreCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white/90 border border-[#e3d7cb] text-sm font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-[#594b41] mb-1">6 位數同步密碼</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="輸入 6 位數字密碼"
                value={restorePin}
                onChange={(e) => setRestorePin(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white/90 border border-[#e3d7cb] text-sm font-mono font-bold"
              />
            </div>
            {error && <div className="text-xs font-black text-red-600 text-center">{error}</div>}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-2xl bg-[#3b332d] text-white text-sm font-black shadow-lg"
            >
              {busy ? '載入雲端進度中...' : '☁️ 確認載入雲端帳號'}
            </button>
            <button
              type="button"
              onClick={handleApple}
              disabled={busy}
              className="w-full py-2.5 rounded-2xl bg-black text-white text-xs font-black"
            >
               使用 Sign in with Apple 登入
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
