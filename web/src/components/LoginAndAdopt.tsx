'use client';

import React, { useEffect, useState } from 'react';
import { getSavedAccounts, type SavedAccount } from '@/lib/accountStorage';
import { BREED_LIST } from '@/lib/gameData';
import { playButtonBeep, playMeow, playSuccess } from '@/lib/sound';
import type { BreedId } from '@/lib/types';
import { PixelCatSvg } from './PixelCatSvg';

interface LoginProps {
  onEnter: (nickname: string, academyId: string) => Promise<void>;
  inviteCode?: string | null;
  loading: boolean;
  error: string | null;
}

export const LoginScreen: React.FC<LoginProps> = ({ onEnter, inviteCode, loading, error }) => {
  const [nickname, setNickname] = useState('');
  const [academyId, setAcademyId] = useState('');
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>([]);

  useEffect(() => {
    const list = getSavedAccounts();
    setSavedAccounts(list);
    if (list.length > 0) {
      setNickname(list[0].nickname);
      setAcademyId(list[0].academyId);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    playButtonBeep();
    await onEnter(nickname, academyId);
  };

  const genRandomId = () => {
    playButtonBeep();
    const num = Math.floor(100000 + Math.random() * 900000).toString();
    setAcademyId(num);
  };

  return (
    <div className="h-full w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#fff5e6] via-[#f7ebe1] to-[#e9f2e6]">
      <div className="w-full max-w-md glass-sheet rounded-3xl p-6 flex flex-col gap-4">
        <div className="text-center">
          <div className="text-2xl font-black tracking-wide text-[#3b332d]">
            🐾 SneakyPaws 鬼祟肉球
          </div>
          <p className="text-xs font-bold text-[#7c6d62] mt-1">
            日系 3D 治癒系貓貓育成客廳 · 輸入暱稱同 6 位數學園編號即可進入
          </p>
        </div>

        <div className="flex items-center justify-center py-1">
          <div className="w-24 h-24 rounded-full bg-white/80 shadow-inner flex items-center justify-center">
            <PixelCatSvg breed="orange_tabby" stage="adult" expression="happy" size={76} />
          </div>
        </div>

        {inviteCode && (
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              playSuccess();
              const randId = Math.floor(100000 + Math.random() * 900000).toString();
              const randNick = `街坊${randId.slice(0, 3)}`;
              void onEnter(randNick, randId);
            }}
            className="w-full py-2.5 px-3 rounded-2xl bg-[#e87a64] text-white text-xs font-black shadow-md animate-pulse"
          >
            🎁 接受 #{inviteCode} 邀請，免註冊一鍵領養貓咪即拎 300🪙＋限定領巾！
          </button>
        )}

        {savedAccounts.length > 0 && (
          <div className="w-full bg-white/65 border border-white rounded-2xl p-3">
            <div className="text-[11px] font-black text-[#6b5d52] mb-1.5">
              📱 手機已記住嘅編號（一按登入）：
            </div>
            <div className="flex flex-wrap gap-1.5">
              {savedAccounts.map((acc) => (
                <button
                  key={acc.academyId}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    playButtonBeep();
                    void onEnter(acc.nickname, acc.academyId);
                  }}
                  className="px-3 py-1 rounded-full bg-[#3b332d] text-[#fff8ef] text-[11px] font-bold active:scale-95 disabled:opacity-50"
                >
                  {acc.nickname} (#{acc.academyId})
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3">
          <div>
            <label className="block text-xs font-black text-[#594b41] mb-1">鏟屎官暱稱</label>
            <input
              type="text"
              maxLength={16}
              required
              placeholder="例如：阿明／旺角貓奴"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white/80 border border-[#e3d7cb] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#e87a64]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-black text-[#594b41]">6 位數學園編號</label>
              <button
                type="button"
                onClick={genRandomId}
                className="text-[11px] font-black text-[#d96853] hover:underline"
              >
                隨機產生
              </button>
            </div>
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              placeholder="例如：123456"
              value={academyId}
              onChange={(e) => setAcademyId(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white/80 border border-[#e3d7cb] text-sm font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-[#e87a64]"
            />
          </div>

          {error && (
            <div className="text-xs font-bold text-red-700 bg-red-100/90 border border-red-200 rounded-2xl px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-2xl bg-[#e87a64] hover:bg-[#de6a53] text-white text-sm font-black tracking-wider shadow-lg shadow-[#e87a64]/25 active:scale-[0.98] transition disabled:opacity-50"
          >
            {loading ? '連線學園中...' : '進入 SneakyPaws 客廳'}
          </button>
        </form>
      </div>
    </div>
  );
};

interface AdoptProps {
  nickname: string;
  onAdopt: (breed: BreedId, variant: string, catName: string) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const AdoptScreen: React.FC<AdoptProps> = ({ nickname, onAdopt, loading, error }) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [hkVariant, setHkVariant] = useState<'default' | 'calico'>('default');
  const [catName, setCatName] = useState('');

  const currentBreed = BREED_LIST[selectedIdx];

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    playSuccess();
    await onAdopt(
      currentBreed.id,
      currentBreed.id === 'hk_stray' ? hkVariant : 'default',
      catName
    );
  };

  return (
    <div className="h-full w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#fff5e6] via-[#f7ebe1] to-[#e9f2e6]">
      <div className="w-full max-w-md glass-sheet rounded-3xl p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-[#e5d8cb] pb-2">
          <span className="text-sm font-black text-[#3b332d]">🎓 歡迎 {nickname}！揀選入學貓咪</span>
          <span className="text-xs font-bold text-[#7c6d62]">
            {selectedIdx + 1}/{BREED_LIST.length}
          </span>
        </div>

        <div className="flex items-center justify-between bg-white/70 border border-white rounded-3xl p-3">
          <button
            type="button"
            onClick={() => {
              playMeow();
              setSelectedIdx((i) => (i - 1 + BREED_LIST.length) % BREED_LIST.length);
            }}
            className="w-10 h-12 bg-[#3b332d] text-white rounded-2xl font-black text-sm active:scale-95"
          >
            ◀
          </button>

          <div className="flex flex-col items-center">
            <PixelCatSvg
              breed={currentBreed.id}
              variant={currentBreed.id === 'hk_stray' ? hkVariant : 'default'}
              stage="adult"
              expression="happy"
              size={92}
            />
            <div className="text-sm font-black mt-1 text-[#3b332d]">{currentBreed.name}</div>
          </div>

          <button
            type="button"
            onClick={() => {
              playMeow();
              setSelectedIdx((i) => (i + 1) % BREED_LIST.length);
            }}
            className="w-10 h-12 bg-[#3b332d] text-white rounded-2xl font-black text-sm active:scale-95"
          >
            ▶
          </button>
        </div>

        {currentBreed.id === 'hk_stray' && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                playButtonBeep();
                setHkVariant('default');
              }}
              className={`flex-1 py-2 text-xs font-black rounded-2xl border transition ${
                hkVariant === 'default'
                  ? 'bg-[#3b332d] text-white border-[#3b332d]'
                  : 'bg-white/70 text-[#594b41] border-[#e3d7cb]'
              }`}
            >
              賓士黑白花色
            </button>
            <button
              type="button"
              onClick={() => {
                playButtonBeep();
                setHkVariant('calico');
              }}
              className={`flex-1 py-2 text-xs font-black rounded-2xl border transition ${
                hkVariant === 'calico'
                  ? 'bg-[#3b332d] text-white border-[#3b332d]'
                  : 'bg-white/70 text-[#594b41] border-[#e3d7cb]'
              }`}
            >
              三花招財花色
            </button>
          </div>
        )}

        <div className="bg-white/70 border border-white rounded-2xl p-3 text-xs leading-relaxed text-[#594b41]">
          <div>
            <span className="font-black text-[#3b332d]">外觀特徵：</span>
            {currentBreed.appearance}
          </div>
          <div className="mt-1">
            <span className="font-black text-[#3b332d]">天生加成：</span>
            {currentBreed.bonus}
          </div>
        </div>

        <form onSubmit={handleConfirm} className="flex flex-col gap-2">
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={12}
              required
              placeholder="幫主子改個名（最多12字）"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-2xl bg-white/85 border border-[#e3d7cb] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#e87a64]"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-2xl bg-[#e87a64] text-white text-sm font-black whitespace-nowrap shadow-md active:scale-95 disabled:opacity-50"
            >
              {loading ? '領養中' : '領養！'}
            </button>
          </div>
          {error && <div className="text-xs font-black text-red-700">{error}</div>}
        </form>
      </div>
    </div>
  );
};
