'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { downloadAccountPass } from '@/lib/accountStorage';
import { api } from '@/lib/api';
import { ADULT_FORM_LABELS, BREED_MAP, STAGE_LABELS } from '@/lib/gameData';
import { playAlert, playButtonBeep, playMeow, playPurr, playSuccess } from '@/lib/sound';
import type {
  Cat,
  CatExpression,
  DailyHomework,
  GameStatePayload,
  GiftBox,
  InventoryItem,
  MaterialItem,
  PhotoEntry,
  Playdate,
  Player,
  RoomEvent,
} from '@/lib/types';
import { CheckinModal } from './CheckinModal';
import { DreamRunnerGame, PushCupGame, SwatFurGame } from './MiniGames';
import { PixelCatSvg } from './PixelCatSvg';
import { ShareCardGenerator } from './ShareCardGenerator';

const Room3D = dynamic(() => import('./three/Room3D').then((m) => m.Room3D), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[215px] flex items-center justify-center bg-[#b8c796] text-xs font-black">
      🧱 正在載入 3D 立體貓屋...
    </div>
  ),
});
import { ShopWardrobeModal } from './ShopWardrobeModal';
import { TeaserMiniGame } from './TeaserMiniGame';

interface RoomScreenProps {
  player: Player;
  cat: Cat;
  inventory: InventoryItem[];
  materials: MaterialItem[];
  homeworks: DailyHomework[];
  pendingEvents: RoomEvent[];
  activePlaydate: Playdate | null;
  unopenedGifts: GiftBox[];
  serverTime: number;
  notifEnabled: boolean;
  quietHours: boolean;
  muted: boolean;
  onToggleNotif: () => void;
  onToggleQuietHours: () => void;
  onTestNotification: () => Promise<void>;
  onToggleMute: () => void;
  onLogout: () => void;
  onAction: (action: string, score?: number) => Promise<void>;
  onCatchThief: (eventId: number) => Promise<void>;
  onThankHelper: (eventId: number) => Promise<void>;
  onUpdateState: (next: GameStatePayload, toastMsg?: string) => void;
  onRefreshState: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenNewspaper?: () => void;
  toast: string | null;
}

export const RoomScreen: React.FC<RoomScreenProps> = ({
  player,
  cat,
  inventory,
  materials,
  homeworks,
  pendingEvents,
  activePlaydate,
  unopenedGifts,
  serverTime,
  notifEnabled,
  quietHours,
  muted,
  onToggleNotif,
  onToggleQuietHours,
  onTestNotification,
  onToggleMute,
  onLogout,
  onAction,
  onCatchThief,
  onThankHelper,
  onUpdateState,
  onRefreshState,
  onNotify,
  onOpenNewspaper,
  toast,
}) => {
  const [activeGame, setActiveGame] = useState<'none' | 'teaser' | 'push_cup' | 'swat_fur' | 'dream'>('none');
  const [showGameMenu, setShowGameMenu] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showAlbum, setShowAlbum] = useState(false);
  const [showCheckin, setShowCheckin] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [testingNotif, setTestingNotif] = useState(false);
  const [openedGiftResult, setOpenedGiftResult] = useState<{ sender: string; item: string; msg: string } | null>(null);
  const [peekingBox, setPeekingBox] = useState(false);
  const [randomMoment, setRandomMoment] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const lastPetSyncRef = useRef<number>(0);

  const handlePetCat = () => {
    const now = Date.now();
    if (now - lastPetSyncRef.current >= 30_000) {
      lastPetSyncRef.current = now;
      void runAction('pet');
    } else {
      onNotify(`${cat.name}：呼嚕呼嚕～好舒服！（摸摸開心）`);
    }
  };

  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 500);
    return () => window.clearInterval(t);
  }, []);

  // Occasional random photo-worthy moment
  useEffect(() => {
    if (cat.stage === 'egg') return;
    if ((serverTime % 7) === 0 && !randomMoment) {
      setRandomMoment(serverTime % 2 === 0 ? '⚡ 半夜跑酷暴走中！' : '👁️ 盯住牆角空氣發呆中…');
    }
  }, [serverTime, cat.stage, randomMoment]);

  const activeHw = homeworks.find((h) => h.status === 'in_progress');
  const thiefEvent = pendingEvents.find((e) => e.event_type === 'steal_churu' && e.status === 'pending');
  const scoopEvent = pendingEvents.find((e) => e.event_type === 'help_scoop' && e.status === 'pending');
  const prankEvent = pendingEvents.find(
    (e) => (e.event_type === 'prank_cucumber' || e.event_type === 'prank_catnip') && e.status === 'pending'
  );

  useEffect(() => {
    if (thiefEvent) playAlert();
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

  if (activeGame === 'teaser') {
    return (
      <TeaserMiniGame
        cat={cat}
        onCancel={() => setActiveGame('none')}
        onFinish={async (score) => {
          setActiveGame('none');
          await runAction('play_teaser', score);
        }}
      />
    );
  }
  if (activeGame === 'push_cup') {
    return (
      <PushCupGame
        onCancel={() => setActiveGame('none')}
        onFinish={async (score) => {
          setActiveGame('none');
          const res = await api.submitMinigame(player.academy_id, 'push_cup', score);
          onUpdateState(res, res.toast);
        }}
      />
    );
  }
  if (activeGame === 'swat_fur') {
    return (
      <SwatFurGame
        onCancel={() => setActiveGame('none')}
        onFinish={async (score) => {
          setActiveGame('none');
          const res = await api.submitMinigame(player.academy_id, 'swat_fur', score);
          onUpdateState(res, res.toast);
        }}
      />
    );
  }
  if (activeGame === 'dream') {
    return (
      <DreamRunnerGame
        onCancel={() => setActiveGame('none')}
        onFinish={async (score) => {
          setActiveGame('none');
          const res = await api.submitMinigame(player.academy_id, 'dream_runner', score);
          onUpdateState(res, res.toast);
        }}
      />
    );
  }

  let expression: CatExpression = 'breathing';
  if (activeHw) expression = 'sleeping';
  else if (cat.hunger < 25 || cat.is_sick) expression = 'hungry';
  else if (cat.mood >= 80) expression = 'happy';

  let furniture: string[] = [];
  try {
    furniture = JSON.parse(cat.equipped_furniture || '[]');
  } catch {
    furniture = [];
  }

  let album: PhotoEntry[] = [];
  try {
    album = JSON.parse(cat.photo_album || '[]');
  } catch {
    album = [];
  }

  const breedMeta = BREED_MAP[cat.breed];
  const groomLabel = cat.breed === 'sphynx' ? '抹身護理' : '梳毛';
  const thiefSecLeft = thiefEvent
    ? Math.max(0, Math.ceil((thiefEvent.expires_at - serverTime) / 1000))
    : 0;

  const effectiveVisual =
    prankEvent?.event_type === 'prank_cucumber'
      ? 'cucumber_shock'
      : prankEvent?.event_type === 'prank_catnip'
      ? 'catnip_high'
      : cat.active_effect;

  return (
    <div className="flex flex-col justify-between h-full gap-1.5 relative">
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
              setShowCheckin(true);
            }}
            title="七日簽到・邀請好友"
            className="px-1.5 py-0.5 rounded border border-[#203018] bg-[#d9e4be]"
          >
            📅
          </button>
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setShowShare(true);
            }}
            title="生成港式分享海報"
            className="px-1.5 py-0.5 rounded border border-[#203018] bg-[#d9e4be]"
          >
            🖼️
          </button>
          {onOpenNewspaper && (
            <button
              type="button"
              onClick={() => {
                playButtonBeep();
                onOpenNewspaper();
              }}
              title="離線八卦日報"
              className="px-1.5 py-0.5 rounded border border-[#203018] bg-[#d9e4be]"
            >
              📰
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setShowShop(true);
            }}
            title="商店・衣櫃・扭蛋"
            className="px-1.5 py-0.5 rounded border border-[#203018] bg-[#e06d53] text-white"
          >
            🛍️
          </button>
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setShowAlbum(true);
            }}
            title="成長相簿"
            className="px-1.5 py-0.5 rounded border border-[#203018] bg-[#d9e4be]"
          >
            📷
          </button>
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
              setShowNotifMenu((prev) => !prev);
            }}
            title="通知設定選單"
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

      {/* 3D Miniature Pet Room Stage */}
      <div className="relative flex-1 min-h-[260px] border-2 border-[#203018] rounded overflow-hidden">
        {activeHw ? (
          <div className="w-full h-full bg-[#b8c796] flex flex-col items-center justify-center gap-2 p-3">
            <div className="text-xs font-black">🎒 {cat.name} 出門做緊功課...</div>
            <div className="text-[10px] font-bold text-[#445a34] text-center">{activeHw.title}</div>
            <button
              type="button"
              onClick={() => setActiveGame('dream')}
              className="px-3 py-1 rounded bg-[#203018] text-[#c7d3a8] text-[10px] font-black"
            >
              🌙 潛入夢境跑酷
            </button>
          </div>
        ) : (
          <Room3D
            cat={cat}
            furniture={furniture}
            activePlaydate={activePlaydate}
            thiefEvent={thiefEvent}
            scoopEvent={scoopEvent}
            isSleeping={expression === 'sleeping'}
            effectiveVisual={effectiveVisual}
            onPet={handlePetCat}
            onVisitorClick={(ev) => {
              if (ev.event_type === 'steal_churu') {
                playSuccess();
                void onCatchThief(ev.id);
              } else if (ev.event_type === 'help_scoop') {
                playSuccess();
                void onThankHelper(ev.id);
              }
            }}
            onScoopPoop={() => void runAction('scoop_poop')}
            onFeedKibble={() => void runAction('feed_kibble')}
            onInteractFurniture={(id) => {
              playMeow();
              if (id === 'cardboard_box') {
                setPeekingBox((v) => !v);
                onNotify('📦 貓貓好鍾意呢個 3D 紙皮箱！');
              } else if (id === 'cat_tree') {
                onNotify('🪵 貓貓跳上豪華貓爬架巡視領土！');
              }
            }}
          />
        )}

        {/* Name & MBTI Pill */}
        <div className="absolute top-1.5 left-1.5 z-10 text-[10px] font-black bg-[#d9e4be]/95 border border-[#203018] rounded px-1.5 py-0.5">
          {cat.name}・{breedMeta.shortName} ({STAGE_LABELS[cat.stage]}
          {cat.stage === 'adult' ? `・${ADULT_FORM_LABELS[cat.adult_form]}` : ''})
          {cat.mbti ? ` [${cat.mbti}]` : ''}
        </div>
        <div className="absolute top-1.5 right-1.5 z-10 text-[10px] font-black bg-[#d9e4be]/90 px-1 rounded border border-[#203018]">
          ⚖️{cat.weight.toFixed(1)}kg
        </div>

        {/* Corner Mystery Parcel (HK 08:00+) */}
        {(() => {
          const hkMs = serverTime + 8 * 3600 * 1000;
          const hkDate = new Date(hkMs).toISOString().slice(0, 10);
          const hkHour = new Date(hkMs).getUTCHours();
          const showParcel = hkHour >= 8 && player.last_parcel_date !== hkDate;
          if (!showParcel) return null;
          return (
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await api.openParcel(player.academy_id);
                  playSuccess();
                  onUpdateState(res, res.message);
                } catch (e) {
                  onNotify(e instanceof Error ? e.message : '拆箱失敗');
                }
              }}
              className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-10 px-2 py-0.5 rounded bg-amber-300 border-2 border-[#203018] text-[10px] font-black animate-bounce shadow"
            >
              ✨📦 門前神秘紙皮箱
            </button>
          );
        })()}

        {/* Unopened Gift Box Badge */}
        {unopenedGifts.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              const g = unopenedGifts[0];
              const res = await api.openGift(g.id, player.academy_id);
              playSuccess();
              setOpenedGiftResult({
                sender: g.sender_nickname,
                item: res.itemLabel,
                msg: g.message,
              });
              await onRefreshState();
            }}
            className="absolute top-8 left-1.5 z-10 px-2 py-0.5 rounded bg-[#e06d53] text-white border border-[#203018] text-[10px] font-black animate-bounce"
          >
            🎁 拆禮物 ({unopenedGifts.length})
          </button>
        )}

        {/* Sickness Warning */}
        {cat.is_sick === 1 && (
          <button
            type="button"
            onClick={() => runAction('cure')}
            className="absolute top-8 right-1.5 z-10 px-2 py-0.5 rounded bg-red-700 text-white text-[10px] font-black animate-bounce"
          >
            🤒 生病啦！睇醫生(20🪙)
          </button>
        )}

        {/* Random Photo Event Banner */}
        {randomMoment && !thiefEvent && !prankEvent && (
          <div className="absolute top-8 left-1/2 -translate-x-1/2 z-10 bg-[#e3ecd0] border border-[#203018] rounded px-2 py-0.5 flex items-center gap-1.5 text-[9px] font-black whitespace-nowrap">
            <span>{randomMoment}</span>
            <button
              type="button"
              onClick={async () => {
                const res = await api.savePhoto(player.academy_id, randomMoment);
                playSuccess();
                onUpdateState(res, res.toast);
                setRandomMoment(null);
              }}
              className="px-1.5 py-0.5 rounded bg-[#203018] text-[#c7d3a8]"
            >
              📸 影相留念
            </button>
          </div>
        )}

        {/* Prank Banner */}
        {prankEvent && !thiefEvent && (
          <div className="absolute top-8 left-1.5 right-1.5 z-10 bg-amber-200 border-2 border-[#203018] rounded p-1 flex items-center justify-between text-[10px] font-black">
            <span>😜 {prankEvent.message}</span>
            <button
              type="button"
              onClick={async () => {
                await api.dismissEvent(prankEvent.id);
                await onRefreshState();
              }}
              className="px-2 py-0.5 rounded bg-[#203018] text-white"
            >
              原諒佢
            </button>
          </div>
        )}

        {/* 8-Second Thief Catch Overlay */}
        {thiefEvent && (
          <div className="absolute inset-0 z-20 bg-[#203018]/90 text-[#c7d3a8] p-2.5 flex flex-col items-center justify-center gap-2 text-center">
            <div className="text-xs font-black text-amber-300 animate-pulse">
              🚨 抓包警報！有人想偷食雪櫃肉泥！({thiefSecLeft}s)
            </div>
            <PixelCatSvg breed={thiefEvent.visitor_breed} stage="adult" expression="happy" size={64} waddle />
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

        {/* Corner Litter Box (Quick button fallback) */}
        <button
          type="button"
          onClick={() => runAction('scoop_poop')}
          title="點擊鏟屎"
          className="absolute bottom-1.5 right-1.5 z-10 bg-[#d9e4be] border-2 border-[#203018] rounded px-2 py-1 flex items-center gap-1 text-[10px] font-black active:scale-95"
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
            setShowGameMenu((v) => !v);
          }}
          className="py-1.5 px-1 rounded bg-[#e06d53] text-white border-2 border-[#203018] text-[11px] font-black active:translate-y-0.5 disabled:opacity-40"
        >
          🎮 小遊戲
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
          className="py-1.5 px-1 rounded bg-[#d9e4be] border-2 border-[#203018] text-[11px] font-black active:translate-y-0.5 disabled:opacity-50"
        >
          ✨ {groomLabel}
        </button>
        <button
          type="button"
          disabled={cat.stage === 'egg'}
          onClick={() => {
            playButtonBeep();
            setActiveGame('dream');
          }}
          className="py-1.5 px-1 rounded bg-[#d9e4be] border-2 border-[#203018] text-[11px] font-black active:translate-y-0.5 disabled:opacity-40"
        >
          🌙 潛入夢境
        </button>
      </div>

      {/* Mini-game Selector Popup */}
      {showGameMenu && (
        <div className="absolute bottom-20 left-2 right-2 z-20 bg-[#203018] text-[#c7d3a8] border-2 border-white rounded p-2 flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-black">
            <span>揀選 15 秒快節奏小遊戲：</span>
            <button type="button" onClick={() => setShowGameMenu(false)}>✕</button>
          </div>
          <div className="grid grid-cols-3 gap-1 text-[10px] font-black">
            <button type="button" onClick={() => { setShowGameMenu(false); setActiveGame('teaser'); }} className="py-1.5 rounded bg-[#445a34]">🪶 逗貓棒</button>
            <button type="button" onClick={() => { setShowGameMenu(false); setActiveGame('push_cup'); }} className="py-1.5 rounded bg-[#445a34]">🥛 推水杯</button>
            <button type="button" onClick={() => { setShowGameMenu(false); setActiveGame('swat_fur'); }} className="py-1.5 rounded bg-[#445a34]">💨 拍浮毛</button>
          </div>
        </div>
      )}

      {/* Shop / Wardrobe / Gacha Modal */}
      {showShop && (
        <ShopWardrobeModal
          player={player}
          cat={cat}
          inventory={inventory}
          materials={materials}
          onUpdateState={onUpdateState}
          onClose={() => setShowShop(false)}
        />
      )}

      {/* Photo Album Modal */}
      {showAlbum && (
        <div className="absolute inset-0 z-30 bg-[#c7d3a8] p-2.5 flex flex-col gap-2">
          <div className="flex justify-between border-b-2 border-[#203018] pb-1 text-xs font-black">
            <span>📷 {cat.name} 嘅成長相簿</span>
            <button type="button" onClick={() => setShowAlbum(false)} className="px-2 py-0.5 rounded bg-[#203018] text-white text-[10px]">關閉</button>
          </div>
          <div className="flex-1 overflow-y-auto flex flex-col gap-1.5">
            {album.length === 0 ? (
              <div className="text-[10px] text-[#445a34] text-center py-8 font-bold">
                暫時未有相片！等隨機搞笑事件出現時撳「📸 影相留念」啦！
              </div>
            ) : (
              album.map((p) => (
                <div key={p.id} className="bg-[#d9e4be] border border-[#203018] rounded p-2 text-[10px]">
                  <div className="font-black">📸 {p.caption}</div>
                  <div className="text-[9px] text-[#445a34]">
                    {new Date(p.createdAt).toLocaleString('zh-HK')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Gift Unboxing Modal */}
      {openedGiftResult && (
        <div className="absolute inset-0 z-30 bg-[#203018]/90 text-[#c7d3a8] p-4 flex flex-col items-center justify-center gap-3 text-center">
          <div className="text-4xl animate-bounce">🎁✨</div>
          <div className="text-xs font-black">收到來自 {openedGiftResult.sender} 嘅禮物！</div>
          <div className="text-sm font-black text-amber-300">獲得：【{openedGiftResult.item}】</div>
          <div className="text-[11px] bg-[#445a34] rounded px-3 py-1.5">「{openedGiftResult.msg}」</div>
          <button
            type="button"
            onClick={() => setOpenedGiftResult(null)}
            className="px-4 py-1.5 rounded bg-[#c7d3a8] text-[#203018] text-xs font-black"
          >
            收好禮物！
          </button>
        </div>
      )}

      {showCheckin && (
        <CheckinModal
          player={player}
          onUpdateState={onUpdateState}
          onClose={() => setShowCheckin(false)}
        />
      )}

      {showShare && (
        <ShareCardGenerator
          player={player}
          cat={cat}
          initialTemplate={thiefEvent ? 'wanted' : 'meowgram'}
          customText={thiefEvent ? `${thiefEvent.visitor_nickname} 偷食雪櫃肉泥！` : undefined}
          onClose={() => setShowShare(false)}
        />
      )}

      {/* Notification Settings Modal */}
      {showNotifMenu && (
        <div className="absolute inset-0 z-40 bg-[#c7d3a8] p-2.5 flex flex-col justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1.5">
              <span className="text-xs font-black">🔔 手機通知設定</span>
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  setShowNotifMenu(false);
                }}
                className="px-2 py-0.5 rounded bg-[#203018] text-[#c7d3a8] text-[10px] font-black"
              >
                關閉
              </button>
            </div>

            <div className="bg-[#d9e4be] border-2 border-[#203018] rounded p-2 flex items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] font-black">
                  {notifEnabled ? '🔔 手機護理推送提醒' : '🔕 手機護理推送提醒'}
                </span>
                <span className="text-[9px] font-bold text-[#445a34]">
                  肚餓、貓砂盆有便便或做完功課時主動提醒
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  onToggleNotif();
                }}
                className={`px-2.5 py-1 rounded border border-[#203018] text-[10px] font-black whitespace-nowrap ${
                  notifEnabled ? 'bg-[#3f7a44] text-white' : 'bg-[#b5c493] text-[#203018]'
                }`}
              >
                {notifEnabled ? '已開啟' : '已關閉'}
              </button>
            </div>

            <div className="bg-[#d9e4be] border-2 border-[#203018] rounded p-2 flex items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] font-black">
                  🌙 夜間勿擾（00:00–08:00 貓咪訓覺）
                </span>
                <span className="text-[9px] font-bold text-[#445a34]">
                  凌晨提醒會自動順延至朝早 08:00–08:02 錯開送出
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  onToggleQuietHours();
                }}
                className={`px-2.5 py-1 rounded border border-[#203018] text-[10px] font-black whitespace-nowrap ${
                  quietHours ? 'bg-[#3f7a44] text-white' : 'bg-[#b5c493] text-[#203018]'
                }`}
              >
                {quietHours ? '開啟' : '關閉'}
              </button>
            </div>

            <div className="bg-[#d9e4be] border-2 border-[#203018] rounded p-2 flex flex-col gap-1.5">
              <button
                type="button"
                disabled={testingNotif}
                onClick={async () => {
                  playButtonBeep();
                  setTestingNotif(true);
                  try {
                    await onTestNotification();
                  } finally {
                    setTestingNotif(false);
                  }
                }}
                className="w-full py-1.5 rounded border-2 border-[#203018] bg-[#e06d53] text-white text-[11px] font-black active:translate-y-0.5 disabled:opacity-60"
              >
                {testingNotif ? '排程中...' : '⏱️ 測試 5 秒後彈出通知'}
              </button>
              <span className="text-[9px] font-bold text-[#445a34] text-center">
                不受夜間勿擾限制，方便打包 APK 後即場測試橫幅與提示聲
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setShowNotifMenu(false);
            }}
            className="w-full py-1.5 rounded bg-[#203018] text-[#c7d3a8] text-xs font-black"
          >
            完成設定
          </button>
        </div>
      )}
    </div>
  );
};
