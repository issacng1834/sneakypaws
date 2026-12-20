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
    <div className="flex flex-col items-center justify-between h-full py-2 gap-3">
      <div className="text-center">
        <div className="text-lg font-black tracking-wide text-[#203018]">
          🐾 SneakyPaws 鬼祟肉球
        </div>
        <p className="text-[11px] font-bold text-[#445a34] mt-0.5">
          輸入暱稱同 6 位數學園編號即可登入或開新檔
        </p>
      </div>

      <div className="flex items-center justify-center my-1">
        <PixelCatSvg breed="orange_tabby" stage="adult" expression="happy" size={88} />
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
          className="w-full py-2 px-2 rounded bg-[#e06d53] text-white border-2 border-[#203018] text-[11px] font-black animate-pulse"
        >
          🎁 接受 #{inviteCode} 邀請，免註冊一鍵領養貓咪即拎 300🪙＋限定領巾！
        </button>
      )}

      {savedAccounts.length > 0 && (
        <div className="w-full bg-[#d9e4be] border border-[#203018] rounded p-1.5">
          <div className="text-[10px] font-black mb-1">📱 手機已記住嘅編號（一按登入）：</div>
          <div className="flex flex-wrap gap-1">
            {savedAccounts.map((acc) => (
              <button
                key={acc.academyId}
                type="button"
                disabled={loading}
                onClick={() => {
                  playButtonBeep();
                  void onEnter(acc.nickname, acc.academyId);
                }}
                className="px-2 py-0.5 rounded bg-[#203018] text-[#c7d3a8] text-[10px] font-black active:scale-95 disabled:opacity-50"
              >
                {acc.nickname} (#{acc.academyId})
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="w-full flex flex-col gap-2.5">
        <div>
          <label className="block text-[11px] font-black mb-1">鏟屎官暱稱</label>
          <input
            type="text"
            maxLength={16}
            required
            placeholder="例如：阿明／旺角貓奴"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded bg-[#e3ecd0] border-2 border-[#203018] text-xs font-bold focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-black">6 位數學園編號</label>
            <button
              type="button"
              onClick={genRandomId}
              className="text-[10px] font-black underline text-[#203018]"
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
            className="w-full px-2.5 py-1.5 rounded bg-[#e3ecd0] border-2 border-[#203018] text-xs font-bold tracking-widest focus:outline-none"
          />
        </div>

        {error && (
          <div className="text-[11px] font-black text-red-800 bg-red-200/80 border border-red-800 rounded px-2 py-1">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 rounded bg-[#203018] text-[#c7d3a8] text-xs font-black tracking-wider active:translate-y-0.5 disabled:opacity-50"
        >
          {loading ? '連線學園中...' : '▶ 進入 SneakyPaws'}
        </button>
      </form>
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
    <div className="flex flex-col gap-2 h-full justify-between">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1">
        <span className="text-xs font-black">🎓 歡迎 {nickname}！揀選入學貓咪</span>
        <span className="text-[10px] font-bold">
          {selectedIdx + 1}/{BREED_LIST.length}
        </span>
      </div>

      {/* Breed Selector Carousel */}
      <div className="flex items-center justify-between bg-[#b5c493] border-2 border-[#203018] rounded p-2">
        <button
          type="button"
          onClick={() => {
            playMeow();
            setSelectedIdx((i) => (i - 1 + BREED_LIST.length) % BREED_LIST.length);
          }}
          className="px-2 py-3 bg-[#203018] text-[#c7d3a8] rounded font-black text-xs"
        >
          ◀
        </button>

        <div className="flex flex-col items-center">
          <PixelCatSvg
            breed={currentBreed.id}
            variant={currentBreed.id === 'hk_stray' ? hkVariant : 'default'}
            stage="adult"
            expression="happy"
            size={84}
          />
          <div className="text-xs font-black mt-1">{currentBreed.name}</div>
        </div>

        <button
          type="button"
          onClick={() => {
            playMeow();
            setSelectedIdx((i) => (i + 1) % BREED_LIST.length);
          }}
          className="px-2 py-3 bg-[#203018] text-[#c7d3a8] rounded font-black text-xs"
        >
          ▶
        </button>
      </div>

      {/* Variant toggle for HK Stray */}
      {currentBreed.id === 'hk_stray' && (
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setHkVariant('default');
            }}
            className={`flex-1 py-1 text-[10px] font-black rounded border border-[#203018] ${
              hkVariant === 'default' ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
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
            className={`flex-1 py-1 text-[10px] font-black rounded border border-[#203018] ${
              hkVariant === 'calico' ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
            }`}
          >
            三花招財花色
          </button>
        </div>
      )}

      {/* Breed Trait Card */}
      <div className="bg-[#d9e4be] border border-[#203018] rounded p-2 text-[11px] leading-snug">
        <div>
          <span className="font-black">外觀：</span>
          {currentBreed.appearance}
        </div>
        <div className="mt-0.5 text-[#203018]">
          <span className="font-black">天生加成：</span>
          {currentBreed.bonus}
        </div>
      </div>

      {/* Name & Adopt */}
      <form onSubmit={handleConfirm} className="flex flex-col gap-1.5">
        <div className="flex gap-1.5">
          <input
            type="text"
            maxLength={12}
            required
            placeholder="幫主子改個名（最多12字）"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            className="flex-1 px-2 py-1.5 rounded bg-[#e3ecd0] border-2 border-[#203018] text-xs font-bold focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-3 py-1.5 rounded bg-[#203018] text-[#c7d3a8] text-xs font-black whitespace-nowrap disabled:opacity-50"
          >
            {loading ? '領養中' : '領養！'}
          </button>
        </div>
        {error && <div className="text-[10px] font-black text-red-800">{error}</div>}
      </form>
    </div>
  );
};
