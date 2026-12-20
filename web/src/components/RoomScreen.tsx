'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { downloadAccountPass } from '@/lib/accountStorage';
import { api } from '@/lib/api';
import { ADULT_FORM_LABELS, BREED_MAP, STAGE_LABELS } from '@/lib/gameData';
import {
  addIntimacyXp,
  getIntimacyInfo,
  INTIMACY_ACTION_META,
  type IntimacyActionId,
  type IntimacyInfo,
} from '@/lib/intimacy';
import { playAlert, playButtonBeep, playMeow, playSuccess } from '@/lib/sound';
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
import { ShopWardrobeModal } from './ShopWardrobeModal';
import { TeaserMiniGame } from './TeaserMiniGame';
import type { RoomInteractionMode } from './three/Room3D';

const Room3D = dynamic(() => import('./three/Room3D').then((m) => m.Room3D), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#f4efe4] text-sm font-black text-[#6b5d52]">
      ☀️ 正在佈置日系陽光貓咪客廳...
    </div>
  ),
});

export type RoomDrawerTab = 'none' | 'decor' | 'explore' | 'social';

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
  activeDrawer: RoomDrawerTab;
  onChangeDrawer: (drawer: RoomDrawerTab) => void;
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
  activeDrawer,
  onChangeDrawer,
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
  const [dockPopup, setDockPopup] = useState<'none' | 'play' | 'care'>('none');
  const [interactionMode, setInteractionMode] = useState<RoomInteractionMode>('idle');
  const [toyHits, setToyHits] = useState(0);
  const [brushProgress, setBrushProgress] = useState(0);
  const [feedingTrigger, setFeedingTrigger] = useState(0);
  const [forcedAction, setForcedAction] = useState<IntimacyActionId | null>(null);
  const [behaviorLabel, setBehaviorLabel] = useState('散步巡邏中');
  const [followCat, setFollowCat] = useState(true);

  const [showIntimacyModal, setShowIntimacyModal] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showAlbum, setShowAlbum] = useState(false);
  const [showCheckin, setShowCheckin] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [testingNotif, setTestingNotif] = useState(false);
  const [openedGiftResult, setOpenedGiftResult] = useState<{ sender: string; item: string; msg: string } | null>(null);
  const [randomMoment, setRandomMoment] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [intimacy, setIntimacy] = useState<IntimacyInfo>(() =>
    getIntimacyInfo(player.academy_id, player.credits)
  );

  const lastPetSyncRef = useRef<number>(0);

  useEffect(() => {
    setIntimacy(getIntimacyInfo(player.academy_id, player.credits));
  }, [player.academy_id, player.credits]);

  const gainIntimacy = (xp: number) => {
    const res = addIntimacyXp(player.academy_id, xp, player.credits);
    setIntimacy(res.next);
    if (res.leveledUp) {
      playSuccess();
      onNotify(`💖 親密度升級！Lv.${res.next.level}【${res.next.title}】解鎖新互動！`);
    }
  };

  const handlePetCat = () => {
    gainIntimacy(4);
    const now = Date.now();
    if (now - lastPetSyncRef.current >= 30_000) {
      lastPetSyncRef.current = now;
      void runAction('pet');
    } else {
      onNotify(`${cat.name}：呼嚕呼嚕～好舒服！（親密 +4）`);
    }
  };

  // Occasional random photo-worthy moment
  useEffect(() => {
    if (cat.stage === 'egg') return;
    if (serverTime % 7 === 0 && !randomMoment) {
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

  const handleFeed = async (action: 'feed_kibble' | 'feed_churu') => {
    setFeedingTrigger((n) => n + 1);
    gainIntimacy(action === 'feed_churu' ? 10 : 5);
    await runAction(action);
  };

  const handleToyCatch = () => {
    playMeow();
    gainIntimacy(6);
    setToyHits((prev) => {
      const next = prev + 1;
      if (next >= 5) {
        void runAction('play_teaser', 5);
        setInteractionMode('idle');
        return 0;
      }
      onNotify(`🐾 ${cat.name} 撲中玩具啦！(${next}/5)`);
      return next;
    });
  };

  const handleBrushStroke = () => {
    setBrushProgress((prev) => {
      const next = prev + 12;
      if (next >= 100) {
        gainIntimacy(18);
        void runAction('groom');
        setInteractionMode('idle');
        return 0;
      }
      return next;
    });
  };

  const triggerIntimacySpecial = (actionId: IntimacyActionId) => {
    setForcedAction(actionId);
    setShowIntimacyModal(false);
    onNotify(`💖 ${cat.name} 展示專屬親密動作：${INTIMACY_ACTION_META[actionId].label}！`);
    window.setTimeout(() => {
      setForcedAction((curr) => (curr === actionId ? null : curr));
    }, 3900);
  };

  if (activeGame === 'teaser') {
    return (
      <div className="h-full w-full flex items-center justify-center p-4 bg-[#f4efe4]">
        <div className="w-full max-w-md glass-sheet rounded-3xl p-4">
          <TeaserMiniGame
            cat={cat}
            onCancel={() => setActiveGame('none')}
            onFinish={async (score) => {
              setActiveGame('none');
              gainIntimacy(8 + score);
              await runAction('play_teaser', score);
            }}
          />
        </div>
      </div>
    );
  }
  if (activeGame === 'push_cup') {
    return (
      <div className="h-full w-full flex items-center justify-center p-4 bg-[#f4efe4]">
        <div className="w-full max-w-md glass-sheet rounded-3xl p-4">
          <PushCupGame
            onCancel={() => setActiveGame('none')}
            onFinish={async (score) => {
              setActiveGame('none');
              const res = await api.submitMinigame(player.academy_id, 'push_cup', score);
              onUpdateState(res, res.toast);
            }}
          />
        </div>
      </div>
    );
  }
  if (activeGame === 'swat_fur') {
    return (
      <div className="h-full w-full flex items-center justify-center p-4 bg-[#f4efe4]">
        <div className="w-full max-w-md glass-sheet rounded-3xl p-4">
          <SwatFurGame
            onCancel={() => setActiveGame('none')}
            onFinish={async (score) => {
              setActiveGame('none');
              const res = await api.submitMinigame(player.academy_id, 'swat_fur', score);
              onUpdateState(res, res.toast);
            }}
          />
        </div>
      </div>
    );
  }
  if (activeGame === 'dream') {
    return (
      <div className="h-full w-full flex items-center justify-center p-4 bg-[#f4efe4]">
        <div className="w-full max-w-md glass-sheet rounded-3xl p-4">
          <DreamRunnerGame
            onCancel={() => setActiveGame('none')}
            onFinish={async (score) => {
              setActiveGame('none');
              const res = await api.submitMinigame(player.academy_id, 'dream_runner', score);
              onUpdateState(res, res.toast);
            }}
          />
        </div>
      </div>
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
  const groomLabel = cat.breed === 'sphynx' ? '抹身護理' : '手指梳毛';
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
    <div className="relative w-full h-full overflow-hidden">
      {/* Full-Viewport 3D Sunlit Japanese Apartment */}
      <div className="absolute inset-0">
        {activeHw ? (
          <div className="w-full h-full bg-gradient-to-br from-[#f8f1e5] to-[#e4eedc] flex flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="text-4xl animate-bounce">🎒</div>
            <div className="text-base font-black text-[#3b332d]">{cat.name} 出門做緊功課...</div>
            <div className="text-xs font-bold text-[#7c6d62]">{activeHw.title}</div>
            <button
              type="button"
              onClick={() => setActiveGame('dream')}
              className="px-5 py-2.5 rounded-full bg-[#3b332d] text-white text-xs font-black shadow-lg active:scale-95"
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
            interactionMode={interactionMode}
            feedingTrigger={feedingTrigger}
            forcedAction={forcedAction}
            intimacyLevel={intimacy.level}
            followCat={followCat}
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
            onFeedKibble={() => void handleFeed('feed_kibble')}
            onInteractFurniture={(id) => {
              playMeow();
              if (id === 'cardboard_box') {
                onNotify('📦 貓貓好鍾意呢個 3D 紙皮箱！');
              } else if (id === 'cat_tree') {
                onNotify('🪵 貓貓跳上劍麻貓爬架巡視領土！');
              }
            }}
            onToyCatch={handleToyCatch}
            onBrushStroke={handleBrushStroke}
            onBehaviorChange={setBehaviorLabel}
          />
        )}
      </div>

      {/* Top Floating Frosted-Glass Status Capsule */}
      <header className="absolute top-3 left-3 right-3 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
        <div className="pointer-events-auto w-full max-w-2xl glass-pill rounded-full px-3.5 py-2 flex items-center justify-between gap-2">
          {/* Left: Name + Intimacy Level */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-black text-[#3b332d] truncate">
                  {cat.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playButtonBeep();
                    setShowIntimacyModal(true);
                  }}
                  className="px-2 py-0.5 rounded-full bg-[#ffe2e8] text-[#c44569] text-[10px] font-black whitespace-nowrap active:scale-95"
                  title="查看親密度與專屬親密動作"
                >
                  💖 Lv.{intimacy.level}
                </button>
              </div>
              <span className="text-[10px] font-bold text-[#7c6d62] truncate">
                {breedMeta.shortName} · {STAGE_LABELS[cat.stage]}
                {cat.stage === 'adult' ? ` · ${ADULT_FORM_LABELS[cat.adult_form]}` : ''}
              </span>
            </div>
          </div>

          {/* Center: Hunger & Mood Bars */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-16 sm:w-24">
              <div className="flex justify-between text-[9px] font-black text-[#6b5d52]">
                <span>飽食</span>
                <span>{Math.round(cat.hunger)}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-black/10 overflow-hidden mt-0.5">
                <div
                  className="h-full rounded-full bg-[#f4a261] transition-all"
                  style={{ width: `${cat.hunger}%` }}
                />
              </div>
            </div>

            <div className="w-16 sm:w-24">
              <div className="flex justify-between text-[9px] font-black text-[#6b5d52]">
                <span>心情</span>
                <span>{Math.round(cat.mood)}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-black/10 overflow-hidden mt-0.5">
                <div
                  className="h-full rounded-full bg-[#e87a90] transition-all"
                  style={{ width: `${cat.mood}%` }}
                />
              </div>
            </div>
          </div>

          {/* Right: Coins & Bell Notification Toggle */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="px-2.5 py-1 rounded-full bg-amber-100/90 text-[#8a5a00] text-[11px] font-black">
              🪙 {player.coins}
            </div>
            <button
              type="button"
              onClick={() => {
                playButtonBeep();
                setShowNotifMenu((prev) => !prev);
              }}
              aria-label="通知與設定選單"
              className="w-8 h-8 rounded-full bg-white/80 hover:bg-white flex items-center justify-center text-sm shadow-sm active:scale-95"
            >
              {notifEnabled ? '🔔' : '🔕'}
            </button>
          </div>
        </div>

        {/* Subtle Live Behavior Status Pill */}
        {!activeHw && interactionMode === 'idle' && (
          <div className="px-3 py-0.5 rounded-full bg-white/60 backdrop-blur-md text-[10px] font-bold text-[#6b5d52] shadow-sm">
            🐾 {behaviorLabel}
          </div>
        )}

        {/* Active Interactive Toy / Brush Mode Bar */}
        {interactionMode !== 'idle' && (
          <div className="pointer-events-auto glass-pill rounded-full px-4 py-1.5 flex items-center gap-3">
            {interactionMode === 'brush' ? (
              <>
                <span className="text-[11px] font-black text-[#594b41]">
                  🪮 按住貓咪身體來回滑動梳毛 ({brushProgress}%)
                </span>
                <div className="w-20 h-2 rounded-full bg-black/10 overflow-hidden">
                  <div
                    className="h-full bg-[#f4a261] transition-all"
                    style={{ width: `${brushProgress}%` }}
                  />
                </div>
              </>
            ) : (
              <span className="text-[11px] font-black text-[#594b41]">
                {interactionMode === 'feather' ? '🪶 拖動羽毛逗貓棒' : '🔴 移動雷射紅點'} · 撲中 {toyHits}/5
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                playButtonBeep();
                setInteractionMode('idle');
                setToyHits(0);
                setBrushProgress(0);
              }}
              className="px-2.5 py-0.5 rounded-full bg-[#3b332d] text-white text-[10px] font-black"
            >
              收起
            </button>
          </div>
        )}
      </header>

      {/* Floating Event Badges (Parcel / Gifts / Sickness / Random Photo / Prank / Helper) */}
      <div className="absolute top-24 left-3 right-3 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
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
              className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-amber-300/95 text-[#3b332d] text-xs font-black shadow-lg animate-bounce"
            >
              ✨📦 門前神秘紙皮箱（點擊拆開）
            </button>
          );
        })()}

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
            className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-[#e87a64] text-white text-xs font-black shadow-lg animate-bounce"
          >
            🎁 拆好友禮物 ({unopenedGifts.length})
          </button>
        )}

        {cat.is_sick === 1 && (
          <button
            type="button"
            onClick={() => runAction('cure')}
            className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-rose-600 text-white text-xs font-black shadow-lg animate-bounce"
          >
            🤒 生病啦！睇獸醫 (20🪙)
          </button>
        )}

        {randomMoment && !thiefEvent && !prankEvent && (
          <div className="pointer-events-auto glass-pill rounded-full px-3 py-1 flex items-center gap-2 text-[11px] font-black">
            <span>{randomMoment}</span>
            <button
              type="button"
              onClick={async () => {
                const res = await api.savePhoto(player.academy_id, randomMoment);
                playSuccess();
                onUpdateState(res, res.toast);
                setRandomMoment(null);
              }}
              className="px-2.5 py-0.5 rounded-full bg-[#3b332d] text-white text-[10px]"
            >
              📸 影相留念
            </button>
          </div>
        )}

        {prankEvent && !thiefEvent && (
          <div className="pointer-events-auto glass-pill rounded-2xl px-3.5 py-2 flex items-center gap-3 text-xs font-black">
            <span>😜 {prankEvent.message}</span>
            <button
              type="button"
              onClick={async () => {
                await api.dismissEvent(prankEvent.id);
                await onRefreshState();
              }}
              className="px-3 py-1 rounded-full bg-[#3b332d] text-white text-[10px]"
            >
              原諒佢
            </button>
          </div>
        )}

        {!thiefEvent && scoopEvent && (
          <div className="pointer-events-auto glass-pill rounded-2xl px-3.5 py-2 flex items-center gap-3 text-xs">
            <span className="font-bold">💖 {scoopEvent.message}</span>
            <button
              type="button"
              onClick={async () => {
                playSuccess();
                await onThankHelper(scoopEvent.id);
              }}
              className="px-3 py-1 rounded-full bg-[#e87a64] text-white font-black whitespace-nowrap text-[11px]"
            >
              派心心感謝
            </button>
          </div>
        )}
      </div>

      {/* Toast Floating Pill */}
      {toast && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-1.5 rounded-full bg-[#3b332d]/90 text-[#fff8ef] text-xs font-bold shadow-lg backdrop-blur-md whitespace-nowrap max-w-[90vw] truncate">
          {toast}
        </div>
      )}

      {/* Dock Sub-Popups (互動玩耍 / 餵食梳毛) */}
      {dockPopup === 'play' && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 glass-pill rounded-2xl p-2 flex items-center gap-1.5 shadow-xl">
          <button
            type="button"
            disabled={cat.stage === 'egg'}
            onClick={() => {
              playButtonBeep();
              setDockPopup('none');
              setToyHits(0);
              setInteractionMode('feather');
              onNotify('🪶 喺客廳拖動羽毛逗貓棒，主子會飛撲抓捕！');
            }}
            className="px-3 py-2 rounded-xl bg-white/85 hover:bg-white text-xs font-black text-[#3b332d] disabled:opacity-40 whitespace-nowrap"
          >
            🪶 羽毛逗貓棒
          </button>
          <button
            type="button"
            disabled={cat.stage === 'egg'}
            onClick={() => {
              playButtonBeep();
              setDockPopup('none');
              setToyHits(0);
              setInteractionMode('laser');
              onNotify('🔴 喺地板移動雷射紅點引導主子追擊！');
            }}
            className="px-3 py-2 rounded-xl bg-white/85 hover:bg-white text-xs font-black text-[#3b332d] disabled:opacity-40 whitespace-nowrap"
          >
            🔴 雷射筆
          </button>
          <button
            type="button"
            disabled={cat.stage === 'egg'}
            onClick={() => {
              playButtonBeep();
              setDockPopup('none');
              setActiveGame('teaser');
            }}
            className="px-3 py-2 rounded-xl bg-[#e87a64] text-white text-xs font-black disabled:opacity-40 whitespace-nowrap"
          >
            🎮 15秒小遊戲
          </button>
        </div>
      )}

      {dockPopup === 'care' && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 glass-pill rounded-2xl p-2 flex flex-wrap justify-center items-center gap-1.5 shadow-xl max-w-[92vw]">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              playButtonBeep();
              setDockPopup('none');
              void handleFeed('feed_kibble');
            }}
            className="px-3 py-2 rounded-xl bg-white/85 hover:bg-white text-xs font-black text-[#3b332d] whitespace-nowrap"
          >
            🥣 無穀物貓糧
          </button>
          <button
            type="button"
            disabled={busy || cat.churu_used_today >= 2}
            onClick={() => {
              playButtonBeep();
              setDockPopup('none');
              void handleFeed('feed_churu');
            }}
            className="px-3 py-2 rounded-xl bg-white/85 hover:bg-white text-xs font-black text-[#3b332d] disabled:opacity-40 whitespace-nowrap"
          >
            🥫 罐罐／肉泥 ({cat.churu_used_today}/2)
          </button>
          <button
            type="button"
            disabled={busy || cat.stage === 'egg'}
            onClick={() => {
              playButtonBeep();
              setDockPopup('none');
              setBrushProgress(0);
              setInteractionMode('brush');
              onNotify('🪮 按住貓咪身體來回滑動梳毛，可刷出細毛粒子並大幅提升親密度！');
            }}
            className="px-3 py-2 rounded-xl bg-[#ffe2e8] text-[#a93357] text-xs font-black disabled:opacity-40 whitespace-nowrap"
          >
            🪮 {groomLabel}
          </button>
          <button
            type="button"
            disabled={busy || cat.poop_count <= 0}
            onClick={() => {
              playButtonBeep();
              setDockPopup('none');
              void runAction('scoop_poop');
            }}
            className="px-3 py-2 rounded-xl bg-white/85 hover:bg-white text-xs font-black text-[#3b332d] disabled:opacity-40 whitespace-nowrap"
          >
            🧹 鏟屎 ({cat.poop_count})
          </button>
        </div>
      )}

      {/* Bottom Floating Minimal Rounded Icon Dock (5 Actions) */}
      <nav className="absolute bottom-7 left-1/2 -translate-x-1/2 z-20 w-[94vw] max-w-lg flex justify-center">
        <div className="glass-pill rounded-3xl px-2.5 py-2 grid grid-cols-5 gap-1.5 w-full">
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              onChangeDrawer('none');
              setDockPopup((p) => (p === 'play' ? 'none' : 'play'));
            }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition active:scale-95 ${
              dockPopup === 'play' || interactionMode === 'feather' || interactionMode === 'laser'
                ? 'bg-[#e87a64] text-white shadow-sm'
                : 'hover:bg-white/60 text-[#4c4037]'
            }`}
          >
            <span className="text-lg leading-none">🪶</span>
            <span className="text-[10px] font-black mt-1">互動玩耍</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              onChangeDrawer('none');
              setDockPopup((p) => (p === 'care' ? 'none' : 'care'));
            }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition active:scale-95 ${
              dockPopup === 'care' || interactionMode === 'brush'
                ? 'bg-[#e87a64] text-white shadow-sm'
                : 'hover:bg-white/60 text-[#4c4037]'
            }`}
          >
            <span className="text-lg leading-none">🥣</span>
            <span className="text-[10px] font-black mt-1">餵食梳毛</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setDockPopup('none');
              onChangeDrawer(activeDrawer === 'decor' ? 'none' : 'decor');
            }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition active:scale-95 ${
              activeDrawer === 'decor'
                ? 'bg-[#e87a64] text-white shadow-sm'
                : 'hover:bg-white/60 text-[#4c4037]'
            }`}
          >
            <span className="text-lg leading-none">🛋️</span>
            <span className="text-[10px] font-black mt-1">房間佈置</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setDockPopup('none');
              onChangeDrawer(activeDrawer === 'explore' ? 'none' : 'explore');
            }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition active:scale-95 ${
              activeDrawer === 'explore'
                ? 'bg-[#e87a64] text-white shadow-sm'
                : 'hover:bg-white/60 text-[#4c4037]'
            }`}
          >
            <span className="text-lg leading-none">🧭</span>
            <span className="text-[10px] font-black mt-1">外出探險</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setDockPopup('none');
              onChangeDrawer(activeDrawer === 'social' ? 'none' : 'social');
            }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition active:scale-95 ${
              activeDrawer === 'social'
                ? 'bg-[#e87a64] text-white shadow-sm'
                : 'hover:bg-white/60 text-[#4c4037]'
            }`}
          >
            <span className="text-lg leading-none">🐾</span>
            <span className="text-[10px] font-black mt-1">好友社交</span>
          </button>
        </div>
      </nav>

      {/* 8-Second Thief Catch Overlay */}
      {thiefEvent && (
        <div className="absolute inset-0 z-40 bg-[#2b211c]/80 backdrop-blur-md text-white p-6 flex flex-col items-center justify-center gap-3 text-center">
          <div className="text-sm font-black text-amber-300 animate-pulse">
            🚨 抓包警報！有人想偷食雪櫃肉泥！({thiefSecLeft}s)
          </div>
          <PixelCatSvg breed={thiefEvent.visitor_breed} stage="adult" expression="happy" size={76} waddle />
          <div className="text-xs font-bold">{thiefEvent.message}</div>
          <button
            type="button"
            onClick={async () => {
              playSuccess();
              await onCatchThief(thiefEvent.id);
            }}
            className="px-6 py-2.5 rounded-full bg-[#e87a64] text-white text-sm font-black shadow-lg active:scale-95"
          >
            📢 抓包！大喝嚇走佢！
          </button>
        </div>
      )}

      {/* Room Decor / Shop / Wardrobe / Gacha Modal */}
      {activeDrawer === 'decor' && (
        <div className="absolute inset-0 z-30 bg-black/25 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="relative w-full max-w-lg h-[80dvh] rounded-3xl overflow-hidden shadow-2xl">
            <ShopWardrobeModal
              player={player}
              cat={cat}
              inventory={inventory}
              materials={materials}
              onUpdateState={onUpdateState}
              onClose={() => onChangeDrawer('none')}
            />
          </div>
        </div>
      )}

      {/* Intimacy Level & Special Actions Modal */}
      {showIntimacyModal && (
        <div className="absolute inset-0 z-40 bg-black/25 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm glass-sheet rounded-3xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-[#3b332d]">
                💖 {cat.name} 的親密度等級
              </span>
              <button
                type="button"
                onClick={() => setShowIntimacyModal(false)}
                className="px-2.5 py-1 rounded-full bg-[#3b332d] text-white text-[10px] font-black"
              >
                關閉
              </button>
            </div>
            <div className="bg-white/80 rounded-2xl p-3">
              <div className="flex justify-between items-baseline">
                <span className="text-base font-black text-[#c44569]">
                  Lv.{intimacy.level} · {intimacy.title}
                </span>
                <span className="text-[11px] font-bold text-[#7c6d62]">
                  {intimacy.xp} / {intimacy.nextLevelXp} XP
                </span>
              </div>
              <div className="h-2 rounded-full bg-rose-100 overflow-hidden mt-2">
                <div
                  className="h-full bg-gradient-to-r from-[#ff8fa3] to-[#e87a64]"
                  style={{ width: `${intimacy.progressPct}%` }}
                />
              </div>
              <p className="text-[10px] font-bold text-[#7c6d62] mt-1.5">
                摸摸頭、手指梳毛、玩逗貓棒或餵肉泥都會提升親密度！
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="text-xs font-black text-[#594b41]">專屬親密動作（點擊即刻展示）：</div>
              {(['intimacy_knead', 'intimacy_belly', 'intimacy_spin'] as IntimacyActionId[]).map((aid) => {
                const meta = INTIMACY_ACTION_META[aid];
                const unlocked = intimacy.level >= meta.minLevel;
                return (
                  <button
                    key={aid}
                    type="button"
                    disabled={!unlocked || cat.stage === 'egg'}
                    onClick={() => triggerIntimacySpecial(aid)}
                    className={`flex items-center justify-between px-3 py-2 rounded-2xl text-left border transition ${
                      unlocked
                        ? 'bg-white/90 hover:bg-white border-rose-200 text-[#3b332d]'
                        : 'bg-black/5 border-transparent text-[#8c7e73] opacity-60'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-black">
                        {meta.icon} {meta.label}
                      </div>
                      <div className="text-[10px] font-bold">{meta.desc}</div>
                    </div>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-[#c44569]">
                      {unlocked ? '展示' : `Lv.${meta.minLevel}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Photo Album Modal */}
      {showAlbum && (
        <div className="absolute inset-0 z-40 bg-black/25 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[75dvh] glass-sheet rounded-3xl p-4 flex flex-col gap-3">
            <div className="flex justify-between items-center border-b border-[#e5d8cb] pb-2">
              <span className="text-sm font-black">📷 {cat.name} 嘅成長相簿</span>
              <button
                type="button"
                onClick={() => setShowAlbum(false)}
                className="px-3 py-1 rounded-full bg-[#3b332d] text-white text-[11px] font-black"
              >
                關閉
              </button>
            </div>
            <div className="flex-1 overflow-y-auto flex flex-col gap-2">
              {album.length === 0 ? (
                <div className="text-xs text-[#7c6d62] text-center py-8 font-bold">
                  暫時未有相片！等隨機搞笑事件出現時撳「📸 影相留念」啦！
                </div>
              ) : (
                album.map((p) => (
                  <div key={p.id} className="bg-white/80 rounded-2xl p-3 text-xs">
                    <div className="font-black">📸 {p.caption}</div>
                    <div className="text-[10px] text-[#7c6d62] mt-0.5">
                      {new Date(p.createdAt).toLocaleString('zh-HK')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Gift Unboxing Modal */}
      {openedGiftResult && (
        <div className="absolute inset-0 z-40 bg-black/45 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-sm glass-sheet rounded-3xl p-6 flex flex-col items-center gap-3 text-center">
            <div className="text-5xl animate-bounce">🎁✨</div>
            <div className="text-xs font-black text-[#6b5d52]">
              收到來自 {openedGiftResult.sender} 嘅禮物！
            </div>
            <div className="text-base font-black text-[#e87a64]">
              獲得：【{openedGiftResult.item}】
            </div>
            <div className="text-xs bg-white/80 rounded-2xl px-4 py-2 text-[#3b332d]">
              「{openedGiftResult.msg}」
            </div>
            <button
              type="button"
              onClick={() => setOpenedGiftResult(null)}
              className="px-6 py-2 rounded-full bg-[#3b332d] text-white text-xs font-black"
            >
              收好禮物！
            </button>
          </div>
        </div>
      )}

      {showCheckin && (
        <div className="absolute inset-0 z-40 bg-black/25 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-md h-[76dvh] rounded-3xl overflow-hidden shadow-2xl">
            <CheckinModal
              player={player}
              onUpdateState={onUpdateState}
              onClose={() => setShowCheckin(false)}
            />
          </div>
        </div>
      )}

      {showShare && (
        <div className="absolute inset-0 z-40 bg-black/25 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-md h-[80dvh] rounded-3xl overflow-hidden shadow-2xl">
            <ShareCardGenerator
              player={player}
              cat={cat}
              initialTemplate={thiefEvent ? 'wanted' : 'meowgram'}
              customText={thiefEvent ? `${thiefEvent.visitor_nickname} 偷食雪櫃肉泥！` : undefined}
              onClose={() => setShowShare(false)}
            />
          </div>
        </div>
      )}

      {/* Notification & Quick Tools Sheet */}
      {showNotifMenu && (
        <div className="absolute inset-0 z-40 bg-black/25 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[84dvh] glass-sheet rounded-3xl p-4 flex flex-col gap-2.5 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#e5d8cb] pb-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-black">🔔 通知與客廳工具</span>
                <button
                  type="button"
                  onClick={() => {
                    playButtonBeep();
                    if (navigator.clipboard) {
                      void navigator.clipboard.writeText(player.academy_id);
                      onNotify(`📋 已複製學園編號 #${player.academy_id}`);
                    }
                  }}
                  className="px-2 py-0.5 rounded-full bg-white text-[10px] font-black text-[#6b5d52] border border-[#e3d7cb]"
                >
                  #{player.academy_id} 複製
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  setShowNotifMenu(false);
                }}
                className="px-3 py-1 rounded-full bg-[#3b332d] text-white text-[11px] font-black"
              >
                關閉
              </button>
            </div>

            {/* Quick Utilities Row */}
            <div className="grid grid-cols-4 gap-1.5 text-[11px] font-black">
              <button
                type="button"
                onClick={() => {
                  setShowNotifMenu(false);
                  setShowCheckin(true);
                }}
                className="py-2 rounded-2xl bg-white/80 hover:bg-white text-center"
              >
                📅 簽到
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNotifMenu(false);
                  setShowShare(true);
                }}
                className="py-2 rounded-2xl bg-white/80 hover:bg-white text-center"
              >
                🖼️ 海報
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNotifMenu(false);
                  setShowAlbum(true);
                }}
                className="py-2 rounded-2xl bg-white/80 hover:bg-white text-center"
              >
                📷 相簿
              </button>
              {onOpenNewspaper && (
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifMenu(false);
                    onOpenNewspaper();
                  }}
                  className="py-2 rounded-2xl bg-white/80 hover:bg-white text-center"
                >
                  📰 日報
                </button>
              )}
            </div>

            {/* Camera & Sound */}
            <div className="grid grid-cols-2 gap-2 text-xs font-black">
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  setFollowCat((f) => !f);
                }}
                className="py-2 px-3 rounded-2xl bg-white/80 flex items-center justify-between"
              >
                <span>{followCat ? '🎯 鏡頭跟隨主子' : '🗺️ 客廳全景視角'}</span>
                <span className="text-[10px] text-[#7c6d62]">切換</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleMute()}
                className="py-2 px-3 rounded-2xl bg-white/80 flex items-center justify-between"
              >
                <span>{muted ? '🔇 音效已靜音' : '🔊 音效開啟'}</span>
                <span className="text-[10px] text-[#7c6d62]">切換</span>
              </button>
            </div>

            {/* Local Notification Toggles */}
            <div className="bg-white/75 rounded-2xl p-3 flex items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-black">
                  {notifEnabled ? '🔔 手機護理推送提醒' : '🔕 手機護理推送提醒'}
                </span>
                <span className="text-[10px] font-bold text-[#7c6d62]">
                  肚餓、貓砂盆有便便或做完功課時主動提醒
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  onToggleNotif();
                }}
                className={`px-3 py-1 rounded-full text-[11px] font-black whitespace-nowrap ${
                  notifEnabled ? 'bg-emerald-600 text-white' : 'bg-stone-200 text-stone-700'
                }`}
              >
                {notifEnabled ? '已開啟' : '已關閉'}
              </button>
            </div>

            <div className="bg-white/75 rounded-2xl p-3 flex items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-black">🌙 夜間勿擾 (00:00–08:00)</span>
                <span className="text-[10px] font-bold text-[#7c6d62]">
                  凌晨提醒順延至朝早 08:00 錯開送出
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  onToggleQuietHours();
                }}
                className={`px-3 py-1 rounded-full text-[11px] font-black whitespace-nowrap ${
                  quietHours ? 'bg-[#3b332d] text-white' : 'bg-stone-200 text-stone-700'
                }`}
              >
                {quietHours ? '已開啟' : '已關閉'}
              </button>
            </div>

            <div className="flex gap-2">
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
                className="flex-1 py-2 rounded-2xl bg-[#e87a64] text-white text-xs font-black disabled:opacity-50"
              >
                {testingNotif ? '排程中...' : '📲 測試 5 秒通知'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  downloadAccountPass(player.nickname, player.academy_id);
                  onNotify('💾 已儲存學園編號備份到手機！');
                }}
                className="px-3 py-2 rounded-2xl bg-white/85 text-xs font-black"
              >
                💾 備份編號
              </button>
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  onLogout();
                }}
                className="px-3 py-2 rounded-2xl bg-stone-200 text-stone-800 text-xs font-black"
              >
                登出
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
