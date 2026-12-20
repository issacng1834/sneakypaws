'use client';

import React, { useEffect, useState } from 'react';
import { downloadAccountPass } from '@/lib/accountStorage';
import { ADULT_FORM_LABELS, BREED_MAP, STAGE_LABELS } from '@/lib/gameData';
import { playAlert, playButtonBeep, playMeow, playPurr, playSuccess } from '@/lib/sound';
import type { Cat, CatExpression, DailyHomework, Player, RoomEvent } from '@/lib/types';
import { PixelCatSvg } from './PixelCatSvg';
import { TeaserMiniGame } from './TeaserMiniGame';

interface RoomScreenProps {
  player: Player;
  cat: Cat;
  homeworks: DailyHomework[];
  pendingEvents: RoomEvent[];
  serverTime: number;
  notifEnabled: boolean;
  muted: boolean;
  onToggleNotif: () => void;
  onToggleMute: () => void;
  onLogout: () => void;
  onAction: (action: string, score?: number) => Promise<void>;
  onCatchThief: (eventId: number) => Promise<void>;
  onThankHelper: (eventId: number) => Promise<void>;
  onNotify: (msg: string) => void;
  toast: string | null;
}

export const RoomScreen: React.FC<RoomScreenProps> = ({
  player,
  cat,
  homeworks,
  pendingEvents,
  serverTime,
  notifEnabled,
  muted,
  onToggleNotif,
  onToggleMute,
  onLogout,
  onAction,
  onCatchThief,
  onThankHelper,
  onNotify,
  toast,
}) => {
  const [playingTeaser, setPlayingTeaser] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 500);
    return () => window.clearInterval(t);
  }, []);

  const activeHw = homeworks.find((h) => h.status === 'in_progress');
  const thiefEvent = pendingEvents.find((e) => e.event_type === 'steal_churu' && e.status === 'pending');
  const scoopEvent = pendingEvents.find((e) => e.event_type === 'help_scoop' && e.status === 'pending');

  useEffect(() => {
    if (thiefEvent) {
      playAlert();
    }
  }, [thiefEvent?.id]);

  const runAction = async (action: string, score?: number) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action, score);
    } finally {
      setBusy(false);
    }
  };

  if (playingTeaser) {
    return (
      <TeaserMiniGame
        cat={cat}
        onCancel={() => setPlayingTeaser(false)}
        onFinish={async (score) => {
          setPlayingTeaser(false);
          await runAction('play_teaser', score);
        }}
      />
    );
  }

  let expression: CatExpression = 'breathing';
  if (activeHw) expression = 'sleeping';
  else if (cat.hunger < 25 || cat.is_sick) expression = 'hungry';
  else if (cat.mood >= 80) expression = 'happy';

  const breedMeta = BREED_MAP[cat.breed];
  const groomLabel = cat.breed === 'sphynx' ? '抹身護理' : '梳毛';
  const thiefSecLeft = thiefEvent
    ? Math.max(0, Math.ceil((thiefEvent.expires_at - serverTime - (nowTick - serverTime > 0 ? 0 : 0)) / 1000))
    : 0;

  return (
    <div className="flex flex-col justify-between h-full gap-1.5">
      {/* Top Status Header */}
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1 text-[10px] font-black">
        <div className="flex items-center gap-1.5 truncate">
          <button
            type="button"
            title="複製 6 位數學園編號"
            onClick={() => {
              playButtonBeep();
              if (navigator.clipboard) {
                void navigator.clipboard.writeText(player.academy_id);
                onNotify(`📋 已複製學園編號 #${player.academy_id}`);
              }
            }}
            className="underline decoration-dotted active:scale-95"
          >
            #{player.academy_id}
          </button>
          <span>🪙{player.coins}</span>
          <span>🎓{player.credits}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              downloadAccountPass(player.nickname, player.academy_id);
              onNotify('💾 已儲存學園編號備份到手機！');
            }}
            title="儲存編號備份到手機"
            className="px-1.5 py-0.5 rounded border border-[#203018] bg-[#d9e4be]"
          >
            💾
          </button>
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              onToggleNotif();
            }}
            title="推送通知開關"
            className="px-1.5 py-0.5 rounded border border-[#203018] bg-[#d9e4be]"
          >
            {notifEnabled ? '🔔' : '🔕'}
          </button>
          <button
            type="button"
            onClick={() => onToggleMute()}
            title="音效開關"
            className="px-1.5 py-0.5 rounded border border-[#203018] bg-[#d9e4be]"
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              onLogout();
            }}
            className="px-1.5 py-0.5 rounded border border-[#203018] bg-[#b5c493]"
          >
            登出
          </button>
        </div>
      </div>

      {/* Stat Bars */}
      <div className="grid grid-cols-3 gap-1 text-[10px] font-black">
        <div className="bg-[#d9e4be] border border-[#203018] rounded px-1.5 py-0.5">
          <div>飽食 {Math.round(cat.hunger)}%</div>
          <div className="h-1.5 bg-[#b5c493] rounded overflow-hidden mt-0.5">
            <div className="h-full bg-[#203018]" style={{ width: `${cat.hunger}%` }} />
          </div>
        </div>
        <div className="bg-[#d9e4be] border border-[#203018] rounded px-1.5 py-0.5">
          <div>心情 {Math.round(cat.mood)}%</div>
          <div className="h-1.5 bg-[#b5c493] rounded overflow-hidden mt-0.5">
            <div className="h-full bg-[#203018]" style={{ width: `${cat.mood}%` }} />
          </div>
        </div>
        <div className="bg-[#d9e4be] border border-[#203018] rounded px-1.5 py-0.5">
          <div>清潔 {Math.round(cat.hygiene)}%</div>
          <div className="h-1.5 bg-[#b5c493] rounded overflow-hidden mt-0.5">
            <div className="h-full bg-[#203018]" style={{ width: `${cat.hygiene}%` }} />
          </div>
        </div>
      </div>

      {/* Pet Room Stage */}
      <div className="relative flex-1 min-h-[190px] bg-[#b8c796] border-2 border-[#203018] rounded p-2 flex flex-col items-center justify-center overflow-hidden">
        {/* Cat Name & Stage Pill */}
        <div className="absolute top-1.5 left-1.5 text-[10px] font-black bg-[#d9e4be] border border-[#203018] rounded px-1.5 py-0.5">
          {cat.name}・{breedMeta.shortName} ({STAGE_LABELS[cat.stage]}
          {cat.stage === 'adult' ? `・${ADULT_FORM_LABELS[cat.adult_form]}` : ''})
        </div>
        <div className="absolute top-1.5 right-1.5 text-[10px] font-black">
          ⚖️{cat.weight.toFixed(1)}kg
        </div>

        {/* Sickness Warning */}
        {cat.is_sick === 1 && (
          <button
            type="button"
            onClick={() => runAction('cure')}
            className="absolute top-8 right-1.5 px-2 py-0.5 rounded bg-red-700 text-white text-[10px] font-black animate-bounce"
          >
            🤒 生病啦！睇醫生(20🪙)
          </button>
        )}

        {/* 8-Second Thief Catch Overlay */}
        {thiefEvent && (
          <div className="absolute inset-0 z-20 bg-[#203018]/90 text-[#c7d3a8] p-2.5 flex flex-col items-center justify-center gap-2 text-center">
            <div className="text-xs font-black text-amber-300 animate-pulse">
              🚨 抓包警報！有人想偷食雪櫃肉泥！({thiefSecLeft}s)
            </div>
            <PixelCatSvg
              breed={thiefEvent.visitor_breed}
              stage="adult"
              expression="happy"
              size={64}
              waddle
            />
            <div className="text-[11px] font-bold">{thiefEvent.message}</div>
            <button
              type="button"
              onClick={async () => {
                playSuccess();
                await onCatchThief(thiefEvent.id);
              }}
              className="px-4 py-2 rounded bg-[#e06d53] text-white border-2 border-white text-xs font-black active:scale-95"
            >
              📢 抓包！大喝嚇走佢！
            </button>
          </div>
        )}

        {/* Helper Scoop Heart Thank Prompt */}
        {!thiefEvent && scoopEvent && (
          <div className="absolute top-8 left-1.5 right-1.5 z-10 bg-[#e3ecd0] border-2 border-[#203018] rounded p-1.5 flex items-center justify-between gap-2 text-[10px]">
            <span className="font-bold">💖 {scoopEvent.message}</span>
            <button
              type="button"
              onClick={async () => {
                playSuccess();
                await onThankHelper(scoopEvent.id);
              }}
              className="px-2 py-1 rounded bg-[#e06d53] text-white font-black whitespace-nowrap"
            >
              派心心感謝
            </button>
          </div>
        )}

        {/* Main Cat (clickable to meow/purr) */}
        {activeHw ? (
          <div className="flex flex-col items-center gap-1 mt-4">
            <div className="text-xs font-black">🎒 出門做緊功課...</div>
            <div className="text-[10px] font-bold text-[#445a34] text-center px-4">
              {activeHw.title}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (cat.mood >= 70) playPurr();
              else playMeow();
            }}
            className="mt-4 focus:outline-none active:scale-95 transition-transform"
            title="摸下貓咪"
          >
            <PixelCatSvg
              breed={cat.breed}
              variant={cat.variant}
              stage={cat.stage}
              adultForm={cat.adult_form}
              expression={expression}
              equippedItem={cat.equipped_item}
              size={104}
            />
          </button>
        )}

        {/* Corner Litter Box (貓砂盆) */}
        <button
          type="button"
          onClick={() => runAction('scoop_poop')}
          title="點擊鏟屎"
          className="absolute bottom-1.5 right-1.5 bg-[#d9e4be] border-2 border-[#203018] rounded px-2 py-1 flex items-center gap-1 text-[10px] font-black active:scale-95"
        >
          <span>🪣 貓砂盆</span>
          {cat.poop_count > 0 ? (
            <span className="text-amber-900">{'💩'.repeat(Math.min(3, cat.poop_count))}</span>
          ) : (
            <span className="text-[#445a34]">✨乾淨</span>
          )}
        </button>
      </div>

      {/* Toast Message */}
      {toast && (
        <div className="text-[10px] font-black bg-[#203018] text-[#c7d3a8] rounded px-2 py-1 text-center">
          {toast}
        </div>
      )}

      {/* Care Action Buttons */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            playButtonBeep();
            void runAction('feed_kibble');
          }}
          className="py-1.5 px-1 rounded bg-[#d9e4be] border-2 border-[#203018] text-[11px] font-black active:translate-y-0.5 disabled:opacity-50"
        >
          🥣 無穀物貓糧
        </button>
        <button
          type="button"
          disabled={busy || cat.churu_used_today >= 2}
          onClick={() => {
            playButtonBeep();
            void runAction('feed_churu');
          }}
          className="py-1.5 px-1 rounded bg-[#d9e4be] border-2 border-[#203018] text-[11px] font-black active:translate-y-0.5 disabled:opacity-40"
        >
          🍡 肉泥 ({cat.churu_used_today}/2)
        </button>
        <button
          type="button"
          disabled={busy || cat.stage === 'egg'}
          onClick={() => {
            playButtonBeep();
            setPlayingTeaser(true);
          }}
          className="py-1.5 px-1 rounded bg-[#d9e4be] border-2 border-[#203018] text-[11px] font-black active:translate-y-0.5 disabled:opacity-40"
        >
          🪶 逗貓棒遊戲
        </button>
        <button
          type="button"
          disabled={busy || cat.poop_count <= 0}
          onClick={() => {
            playButtonBeep();
            void runAction('scoop_poop');
          }}
          className="py-1.5 px-1 rounded bg-[#d9e4be] border-2 border-[#203018] text-[11px] font-black active:translate-y-0.5 disabled:opacity-40"
        >
          🧹 鏟屎 ({cat.poop_count})
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            playButtonBeep();
            void runAction('groom');
          }}
          className="col-span-2 py-1.5 px-1 rounded bg-[#d9e4be] border-2 border-[#203018] text-[11px] font-black active:translate-y-0.5 disabled:opacity-50"
        >
          ✨ {groomLabel}
        </button>
      </div>
    </div>
  );
};
