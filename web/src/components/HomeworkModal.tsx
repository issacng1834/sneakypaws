'use client';

import React, { useEffect, useState } from 'react';
import { ITEM_INFO } from '@/lib/gameData';
import { playButtonBeep, playSuccess } from '@/lib/sound';
import type { Cat, DailyHomework, InventoryItem } from '@/lib/types';

interface HomeworkPanelProps {
  cat: Cat;
  homeworks: DailyHomework[];
  inventory: InventoryItem[];
  serverTime: number;
  onStartHomework: (homeworkId: number, equippedItem: string | null) => Promise<void>;
  onClaimHomework: (homeworkId: number) => Promise<DailyHomework | undefined>;
}

export const HomeworkPanel: React.FC<HomeworkPanelProps> = ({
  cat,
  homeworks,
  inventory,
  serverTime,
  onStartHomework,
  onClaimHomework,
}) => {
  const [selectedItem, setSelectedItem] = useState<string | null>(cat.equipped_item);
  const [diaryModal, setDiaryModal] = useState<DailyHomework | null>(null);
  const [busy, setBusy] = useState(false);
  const [tickOffset, setTickOffset] = useState(0);

  useEffect(() => {
    setTickOffset(0);
    const t = window.setInterval(() => setTickOffset((x) => x + 1000), 1000);
    return () => window.clearInterval(t);
  }, [serverTime]);

  const anyInProgress = homeworks.some((h) => h.status === 'in_progress');
  const approxNow = serverTime + tickOffset;

  const formatRemaining = (endsAt: number | null) => {
    if (!endsAt) return '';
    const sec = Math.max(0, Math.ceil((endsAt - approxNow) / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1">
        <span className="text-xs font-black">📚 今日搞笑貓咪功課</span>
        <span className="text-[10px] font-bold">每日刷新 3 份</span>
      </div>

      {/* Equipment Selector */}
      <div className="bg-[#d9e4be] border border-[#203018] rounded p-1.5">
        <div className="text-[10px] font-black mb-1">🎒 選擇隨身道具（出門裝備）：</div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setSelectedItem(null);
            }}
            className={`px-1.5 py-0.5 rounded text-[10px] font-black border border-[#203018] ${
              selectedItem === null ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#e3ecd0]'
            }`}
          >
            唔帶道具
          </button>
          {inventory
            .filter((i) => i.quantity > 0)
            .map((inv) => {
              const info = ITEM_INFO[inv.item_id];
              if (!info) return null;
              const active = selectedItem === inv.item_id;
              return (
                <button
                  key={inv.item_id}
                  type="button"
                  onClick={() => {
                    playButtonBeep();
                    setSelectedItem(inv.item_id);
                  }}
                  title={info.desc}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-black border border-[#203018] ${
                    active ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#e3ecd0]'
                  }`}
                >
                  {info.icon} {info.name}
                </button>
              );
            })}
        </div>
        {selectedItem && ITEM_INFO[selectedItem] && (
          <div className="text-[10px] font-bold text-[#445a34] mt-1">
            效果：{ITEM_INFO[selectedItem].desc}
          </div>
        )}
      </div>

      {/* Homework List */}
      <div className="flex flex-col gap-1.5 flex-1 overflow-y-auto">
        {homeworks.map((hw) => (
          <div
            key={hw.id}
            className="bg-[#d9e4be] border-2 border-[#203018] rounded p-2 flex flex-col gap-1"
          >
            <div className="text-[11px] font-black leading-tight">{hw.title}</div>
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-[#445a34]">
                {hw.status === 'available' && (cat.stage === 'egg' ? '🥚 孵化後可出門' : '準備就緒')}
                {hw.status === 'in_progress' && `⏳ 做緊功課 (${formatRemaining(hw.ends_at)})`}
                {hw.status === 'completed' && '🎉 做完返嚟啦！'}
                {hw.status === 'claimed' && '✅ 已領取獎勵'}
              </span>

              {hw.status === 'in_progress' && (
                <button
                  type="button"
                  onClick={() => {
                    playButtonBeep();
                    const url = `${window.location.origin}/?help=hw_${hw.id}`;
                    const txt = `我隻貓「${cat.name}」做緊功課做到頭暈！幫手撳一下打氣即刻加速 30%，仲送你免費肉泥 👉 ${url}`;
                    if (navigator.clipboard) void navigator.clipboard.writeText(txt);
                    alert('📣 已複製求助加速文案！快啲貼去 WhatsApp 叫朋友幫手啦！');
                  }}
                  className="px-2 py-1 rounded bg-[#e06d53] text-white font-black"
                >
                  📣 叫朋友加速
                </button>
              )}

              {hw.status === 'available' && (
                <button
                  type="button"
                  disabled={busy || anyInProgress || cat.stage === 'egg'}
                  onClick={async () => {
                    playButtonBeep();
                    setBusy(true);
                    try {
                      await onStartHomework(hw.id, selectedItem);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-2 py-1 rounded bg-[#203018] text-[#c7d3a8] font-black disabled:opacity-40"
                >
                  派出門
                </button>
              )}

              {hw.status === 'completed' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    playSuccess();
                    setBusy(true);
                    try {
                      const claimed = await onClaimHomework(hw.id);
                      if (claimed) setDiaryModal(claimed);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-2 py-1 rounded bg-[#e06d53] text-white font-black animate-pulse"
                >
                  睇日記領獎！
                </button>
              )}

              {hw.status === 'claimed' && hw.diary_text && (
                <button
                  type="button"
                  onClick={() => {
                    playButtonBeep();
                    setDiaryModal(hw);
                  }}
                  className="px-2 py-0.5 rounded border border-[#203018] bg-[#b5c493] font-black"
                >
                  重溫日記
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Diary Modal */}
      {diaryModal && (
        <div className="absolute inset-0 z-30 bg-[#203018]/90 text-[#c7d3a8] p-3 flex flex-col justify-between">
          <div>
            <div className="text-xs font-black border-b border-[#c7d3a8]/40 pb-1">
              📖 {cat.name} 嘅功課日記
            </div>
            <p className="text-[11px] font-bold leading-relaxed mt-2">
              {diaryModal.diary_text}
            </p>
            <div className="mt-3 bg-[#445a34] rounded p-2 text-[11px] font-black">
              獲得獎勵：🪙 {diaryModal.reward_coins} 金幣 | 🎓 {diaryModal.reward_credits} 學分
              {diaryModal.reward_item && ITEM_INFO[diaryModal.reward_item]
                ? ` | ${ITEM_INFO[diaryModal.reward_item].icon} ${ITEM_INFO[diaryModal.reward_item].name}`
                : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setDiaryModal(null);
            }}
            className="w-full py-2 rounded bg-[#c7d3a8] text-[#203018] text-xs font-black"
          >
            收好日記
          </button>
        </div>
      )}
    </div>
  );
};
