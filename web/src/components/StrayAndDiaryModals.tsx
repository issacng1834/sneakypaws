'use client';

import React, { useState } from 'react';
import { STRAY_CATS_CATALOG } from '@/lib/catalog';
import type { ComicDiary, DiarySticker, GameStatePayload, StrayDexEntry, UserState } from '@/lib/types';
import { apiClient } from '@/utils/apiClient';
import { exportComicDiary9x16Png } from '@/utils/shareExporter';

interface StrayDexModalProps {
  strayDex: StrayDexEntry[];
  onClose: () => void;
}

export const StrayDexModal: React.FC<StrayDexModalProps> = ({ strayDex, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-lg glass-sheet rounded-3xl p-4 max-h-[88dvh] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-[#3b332d]">🐈 家具共鳴引貓・隱藏圖鑑</h2>
            <p className="text-[11px] font-bold text-[#7c6d62]">擺出指定家具組合，就會引出港日稀有流浪貓並留下信物！</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-full bg-[#e87a64] text-white text-xs font-black"
          >
            關閉
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {STRAY_CATS_CATALOG.map((cat) => {
            const found = strayDex.find((d) => d.stray_code === cat.code);
            const memento = found?.memento_unlocked === 1;
            return (
              <div key={cat.code} className="p-3 rounded-2xl bg-white/85 border border-[#e7dcd0] space-y-1">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-black text-[#3b332d]">
                    {found ? `🐾 ${cat.nameZh}（${cat.titleZh}）` : '❓ 神秘流浪貓（未相遇）'}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      memento
                        ? 'bg-amber-100 text-amber-800'
                        : found
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {memento ? '✨ 信物已解鎖' : found ? `拜訪 ${found.visit_count}/2 次` : '未解鎖'}
                  </span>
                </div>
                <div className="text-[11px] font-bold text-[#7c6d62]">線索：{cat.clueZh}</div>
                {memento && (
                  <div className="text-[11px] font-black text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-xl">
                    🎁 感謝信物【{cat.mementoNameZh}】：{cat.mementoDescZh}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface ComicDiaryModalProps {
  user: UserState;
  catName: string;
  diaries: ComicDiary[];
  onClose: () => void;
  onStateUpdated: (state: GameStatePayload, msg: string) => void;
}

const STICKER_PALETTE = ['💖', '🐾', '🐟', '🌸', '✨', '🧋', '🍜', '😴'];

export const ComicDiaryModal: React.FC<ComicDiaryModalProps> = ({
  user,
  catName,
  diaries,
  onClose,
  onStateUpdated,
}) => {
  const [selectedDiaryId, setSelectedDiaryId] = useState<number | null>(diaries[0]?.id ?? null);
  const [activeEmoji, setActiveEmoji] = useState<string>('💖');
  const [busy, setBusy] = useState(false);

  const selected = diaries.find((d) => d.id === selectedDiaryId) || diaries[0] || null;
  const stickers: DiarySticker[] = (() => {
    if (!selected) return [];
    try {
      return JSON.parse(selected.stickers_json || '[]') as DiarySticker[];
    } catch {
      return [];
    }
  })();

  const handlePlaceSticker = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!selected || busy) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    const next = [...stickers.slice(-11), { id: String(Date.now()), emoji: activeEmoji, x, y }];
    setBusy(true);
    try {
      const res = await apiClient.saveDiaryStickers(user.id, selected.id, next);
      onStateUpdated(res.state, res.toast);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-lg glass-sheet rounded-3xl p-4 max-h-[90dvh] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-[#3b332d]">📖 主子漫畫日記簿</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-full bg-[#e87a64] text-white text-xs font-black"
          >
            關閉
          </button>
        </div>

        {diaries.length === 0 ? (
          <div className="p-6 text-center text-xs font-bold text-[#7c6d62]">
            擺放新家具互動或派貓咪外出尋寶返屋企，就會自動解鎖可愛 2D 漫畫日記啦！
          </div>
        ) : (
          <>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {diaries.map((d, idx) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDiaryId(d.id)}
                  className={`px-3 py-1 rounded-full text-xs font-black whitespace-nowrap ${
                    selected?.id === d.id ? 'bg-[#3b332d] text-white' : 'bg-white/80 text-[#594b41]'
                  }`}
                >
                  第 {diaries.length - idx} 篇
                </button>
              ))}
            </div>

            {selected && (
              <div className="space-y-2.5">
                <div
                  onClick={handlePlaceSticker}
                  className="relative p-4 rounded-2xl bg-[#fff8ee] border-2 border-[#3b332d] cursor-crosshair min-h-[160px] flex flex-col justify-between"
                >
                  <div className="text-[11px] font-bold text-[#9c7b65]">
                    {catName}・{new Date(selected.created_at).toLocaleString('zh-HK')}（點擊畫面貼上貼紙）
                  </div>
                  <div className="my-3 text-sm font-black text-[#3b332d] leading-relaxed">
                    {selected.caption_zh}
                  </div>
                  {stickers.map((s) => (
                    <span
                      key={s.id}
                      style={{ left: `${s.x}%`, top: `${s.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 text-2xl pointer-events-none select-none"
                    >
                      {s.emoji}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex gap-1">
                    {STICKER_PALETTE.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setActiveEmoji(emoji)}
                        className={`w-8 h-8 rounded-xl text-base ${
                          activeEmoji === emoji ? 'bg-[#e87a64] ring-2 ring-[#3b332d]' : 'bg-white/80'
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void exportComicDiary9x16Png(selected, catName, user.invite_code)}
                    className="px-3.5 py-2 rounded-2xl bg-[#3b332d] text-white text-xs font-black"
                  >
                    📲 匯出 9:16 直度 PNG（IG Story / Threads）
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
