'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { APP_VERSION } from '@/config/version';
import { FURNITURE_CATALOG } from '@/lib/catalog';
import { LOTTIE_AURA_GLOW, LOTTIE_HEART_BURST } from '@/lib/lottieAnimations';
import { isMuted, playButtonBeep, playFail, playMeow, playPurr, playSuccess, setMuted } from '@/lib/sound';
import type { FurnitureItem, GameStatePayload } from '@/lib/types';
import {
  apiClient,
  getStoredUserId,
  loadCachedState,
  registerSyncConflictHandler,
  registerSystemLockHandler,
} from '@/utils/apiClient';
import { asmrMixer } from '@/utils/asmrAudio';
import { triggerHaptic } from '@/utils/hapticsHelper';
import { syncPetNotifications } from '@/utils/notificationHelper';
import {
  isDesktopWalkSimAllowed,
  isWalkingFeatureSupported,
  readTodayAndroidSteps,
} from '@/utils/pedometerHelper';
import { exportRoomSharePng } from '@/utils/shareExporter';
import { AdoptModal } from './AdoptModal';
import { BlindBoxGachaModal } from './BlindBoxGachaModal';
import { CloudSyncModal } from './CloudSyncModal';
import { ContestDuelModal } from './ContestDuelModal';
import { LottieOverlay } from './LottieOverlay';
import { OfflineRewardModal, OutingModal } from './OutingAndOfflineModals';
import { PocketWalkModal, ShopIapModal } from './PocketWalkAndShopModals';
import { RoomCanvas2D } from './RoomCanvas2D';
import { SocialNestModal } from './SocialNestModal';
import { ComicDiaryModal, StrayDexModal } from './StrayAndDiaryModals';

type ActiveModal =
  | 'none'
  | 'sync'
  | 'gacha'
  | 'outing'
  | 'offline'
  | 'stray'
  | 'diary'
  | 'contest'
  | 'social'
  | 'walk'
  | 'shop';

export const SneakyPawsApp: React.FC = () => {
  const [gameState, setGameState] = useState<GameStatePayload | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [toast, setToast] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [isSystemLocked, setIsSystemLocked] = useState(false);
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [tapCount, setTapCount] = useState(0);
  const resetTimerRef = useRef<number | null>(null);

  const [asmrMode, setAsmrMode] = useState(false);
  const [asmrVols, setAsmrVols] = useState(asmrMixer.getVolumes());
  const [walkMode, setWalkMode] = useState(false);
  const [decorateMode, setDecorateMode] = useState(false);
  const [draftFurniture, setDraftFurniture] = useState<FurnitureItem[]>([]);
  const [selectedFurnitureCode, setSelectedFurnitureCode] = useState<string | null>(null);
  const [showHeartLottie, setShowHeartLottie] = useState(false);
  const [walkSupported, setWalkSupported] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const applyState = useCallback((next: GameStatePayload, msg?: string) => {
    setGameState(next);
    void syncPetNotifications(next.cat, next.serverTime);
    if (msg) showToast(msg);
  }, [showToast]);

  const pullLatestFromCloud = useCallback(async (uid: string) => {
    try {
      const latest = await apiClient.pullState(uid);
      applyState(latest);
      if (isWalkingFeatureSupported()) {
        const steps = await readTodayAndroidSteps();
        if (steps !== null && steps > 0) {
          const stepRes = await apiClient.syncSteps(uid, steps);
          applyState(stepRes.state);
        }
      }
    } catch {
      // keep cached state if offline
    }
  }, [applyState]);

  useEffect(() => {
    setMutedState(isMuted());
    setWalkSupported(isWalkingFeatureSupported() || isDesktopWalkSimAllowed());

    registerSyncConflictHandler((latest, msg) => {
      applyState(latest, msg);
    });
    registerSystemLockHandler(() => {
      setIsSystemLocked(true);
    });

    const cached = loadCachedState();
    if (cached) {
      setGameState(cached);
    }

    const storedId = getStoredUserId();
    void apiClient.getStatus().then((s) => setIsSystemLocked(s.is_locked)).catch(() => {});

    void apiClient
      .authInit(storedId)
      .then(async (state) => {
        applyState(state);
        if (isWalkingFeatureSupported()) {
          const steps = await readTodayAndroidSteps();
          if (steps !== null && steps > 0) {
            const stepRes = await apiClient.syncSteps(state.user.id, steps);
            applyState(stepRes.state);
          }
        }
      })
      .catch(() => {});
  }, [applyState]);

  // Pull-First Lifecycle Auto-Sync: visibilitychange & Capacitor App appStateChange
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const uid = getStoredUserId();
        if (uid) void pullLatestFromCloud(uid);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    let capListener: { remove: () => Promise<void> } | null = null;
    if (Capacitor.isNativePlatform()) {
      void import('@capacitor/app').then(({ App }) => {
        void App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            const uid = getStoredUserId();
            if (uid) void pullLatestFromCloud(uid);
          }
        }).then((handle) => {
          capListener = handle;
        });
      });
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (capListener) void capListener.remove();
    };
  }, [pullLatestFromCloud]);

  useEffect(() => {
    if (asmrMode) {
      asmrMixer.start();
    } else {
      asmrMixer.stop();
    }
    return () => asmrMixer.stop();
  }, [asmrMode]);

  const handleCareAction = async (
    action: 'feed_can' | 'comb_fur' | 'pat_head' | 'interact_furniture' | 'toggle_sleep',
    furnitureCode?: string
  ) => {
    if (!gameState?.cat) return;
    try {
      if (action === 'pat_head' || action === 'comb_fur') {
        setShowHeartLottie(true);
        window.setTimeout(() => setShowHeartLottie(false), 1100);
        playPurr();
        void triggerHaptic('light');
      } else {
        playMeow();
        void triggerHaptic('medium');
      }
      const res = await apiClient.careCat(gameState.user.id, action, furnitureCode);
      applyState(res.state, res.toast);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '操作失敗');
    }
  };

  const handleVersionTap = () => {
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    const next = tapCount + 1;
    if (next >= 5) {
      playButtonBeep();
      setTapCount(0);
      setShowAdminMenu(true);
      return;
    }
    setTapCount(next);
    resetTimerRef.current = window.setTimeout(() => setTapCount(0), 2000);
  };

  const activeFurnitureList = decorateMode
    ? draftFurniture
    : gameState?.furniture || [];
  const placedFurniture = activeFurnitureList.filter((f) => f.is_placed === 1);

  return (
    <main className="h-[100dvh] w-screen overflow-hidden relative select-none bg-[#fbf3e4]">
      {isSystemLocked ? (
        <div className="h-full w-full flex flex-col items-center justify-center text-center gap-3 p-6 bg-gradient-to-br from-[#fff5e6] to-[#f0e5d8]">
          <div className="text-5xl">🚧</div>
          <div className="text-lg font-black text-[#3b332d]">SneakyPaws 暫停開放／維護中</div>
          <p className="text-xs font-bold text-[#7c6d62] max-w-sm">
            小窩正在進行緊急維護，請稍後再試！（管理員可連續點擊底部版本號 5 次解鎖）
          </p>
        </div>
      ) : !gameState ? (
        <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-sm font-black text-[#7c6d62]">
          <div className="text-4xl animate-bounce">🐾</div>
          <div>正在連接 SneakyPaws 雲端小窩...</div>
        </div>
      ) : !gameState.cat ? (
        <AdoptModal
          userId={gameState.user.id}
          defaultNickname={gameState.user.nickname}
          onAdopted={(state) => applyState(state, '🎉 領養成功！快啲摸下主子啦！')}
          onBoundDevice={(state, msg) => applyState(state, msg)}
        />
      ) : (
        <>
          {/* Fullscreen 2D Multi-Layer Canvas Stage */}
          <div className="absolute inset-0">
            <RoomCanvas2D
              ref={canvasRef}
              cat={{
                name: gameState.cat.name,
                breed: gameState.cat.breed,
                accessory_id: gameState.cat.accessory_id,
                status: asmrMode ? 'sleeping' : gameState.cat.status,
                health: gameState.cat.health,
                interacting_furniture_code: gameState.cat.interacting_furniture_code,
              }}
              placedFurniture={placedFurniture}
              activeStray={gameState.activeStrayVisitor}
              glowFrame={gameState.user.glow_frame === 1}
              decorateMode={decorateMode}
              selectedItemCode={selectedFurnitureCode}
              walkMode={walkMode}
              asmrMode={asmrMode}
              onSelectFurniture={(code) => {
                setSelectedFurnitureCode(code);
                if (!decorateMode && code) {
                  void handleCareAction('interact_furniture', code);
                }
              }}
              onMoveFurniture={(code, posX, posY) => {
                setDraftFurniture((prev) =>
                  prev.map((item) =>
                    item.item_code === code ? { ...item, pos_x: posX, pos_y: posY } : item
                  )
                );
              }}
              onPatCat={() => void handleCareAction('pat_head')}
              onCombCat={() => void handleCareAction('comb_fur')}
              onTapStray={() => {
                if (gameState.activeStrayVisitor) {
                  showToast(`🐈 ${gameState.activeStrayVisitor.nameZh} 到訪中！去圖鑑睇下信物進度啦～`);
                  setActiveModal('stray');
                }
              }}
            />
          </div>

          {/* Lottie Burst Overlay */}
          {showHeartLottie && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
              <LottieOverlay animationData={LOTTIE_HEART_BURST} className="w-44 h-44" />
            </div>
          )}

          {/* Top HUD (hidden smoothly in ASMR mode) */}
          {!asmrMode && (
            <header className="absolute top-2.5 inset-x-2.5 z-20 flex flex-col gap-2 pointer-events-none">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                {/* Cat Status Capsule */}
                <div className="pointer-events-auto glass-pill rounded-full px-3 py-1.5 flex items-center gap-2.5 text-[11px] font-black text-[#3b332d]">
                  <span className="text-xs">{gameState.cat.name}</span>
                  <span>🥣 {gameState.cat.hunger}</span>
                  <span>😊 {gameState.cat.mood}</span>
                  <span className="flex items-center gap-0.5 text-rose-600">
                    ❤️ {gameState.cat.health}
                    {gameState.cat.health >= 80 && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px]">
                        <LottieOverlay animationData={LOTTIE_AURA_GLOW} loop className="w-3.5 h-3.5" />
                        元氣+25%
                      </span>
                    )}
                  </span>
                </div>

                {/* Currencies & Cloud Sync & Top Actions */}
                <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setActiveModal('shop')}
                    className="glass-pill rounded-full px-3 py-1.5 flex items-center gap-2 text-[11px] font-black text-[#3b332d]"
                  >
                    <span>🪙 {gameState.user.coins}</span>
                    <span>🐟 {gameState.user.fish}</span>
                    <span>💎 {gameState.user.gems}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void pullLatestFromCloud(gameState.user.id);
                      setActiveModal('sync');
                    }}
                    className="glass-pill rounded-full px-2.5 py-1.5 text-[11px] font-black text-sky-800"
                  >
                    ☁️ 雲端同步 #{gameState.user.invite_code}
                  </button>

                  <button
                    type="button"
                    onClick={() => setAsmrMode(true)}
                    className="glass-pill rounded-full px-2.5 py-1.5 text-[11px] font-black text-[#3b332d]"
                  >
                    🎧 專注陪伴
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void exportRoomSharePng(
                        canvasRef.current,
                        gameState.cat?.name || '小主子',
                        gameState.user.invite_code
                      )
                    }
                    className="glass-pill rounded-full px-2.5 py-1.5 text-[11px] font-black text-[#3b332d]"
                  >
                    📸 截圖分享
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !muted;
                      setMuted(next);
                      setMutedState(next);
                    }}
                    className="glass-pill rounded-full px-2.5 py-1.5 text-[11px] font-black"
                  >
                    {muted ? '🔇' : '🔊'}
                  </button>
                </div>
              </div>

              {/* Offline Earnings / Outing Ready Quick Banner */}
              <div className="flex items-center gap-2 flex-wrap">
                {gameState.pendingOffline.coins > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveModal('offline')}
                    className="pointer-events-auto px-3 py-1 rounded-full bg-amber-400 text-[#3b332d] text-[11px] font-black shadow"
                  >
                    🪙 領取離線收益 (+{gameState.pendingOffline.coins}🪙)
                  </button>
                )}
                {gameState.cat.status === 'outing' && (
                  <button
                    type="button"
                    onClick={() => setActiveModal('outing')}
                    className="pointer-events-auto px-3 py-1 rounded-full bg-emerald-500 text-white text-[11px] font-black shadow"
                  >
                    🎒 主子外出尋寶中（點擊查看／加速）
                  </button>
                )}
              </div>
            </header>
          )}

          {/* Decorate Mode Floating Toolbar */}
          {decorateMode && !asmrMode && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 glass-sheet rounded-2xl px-4 py-2.5 flex items-center gap-2 flex-wrap shadow-xl">
              <span className="text-xs font-black text-[#3b332d]">
                ✋ 拖曳家具擺位{selectedFurnitureCode ? `：${FURNITURE_CATALOG[selectedFurnitureCode]?.nameZh || selectedFurnitureCode}` : ''}
              </span>
              {selectedFurnitureCode && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftFurniture((prev) =>
                        prev.map((f) =>
                          f.item_code === selectedFurnitureCode
                            ? { ...f, layer_z: Math.min(5, f.layer_z + 1) }
                            : f
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded-xl bg-white text-xs font-black"
                  >
                    ⬆️ 前景
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftFurniture((prev) =>
                        prev.map((f) =>
                          f.item_code === selectedFurnitureCode
                            ? { ...f, layer_z: Math.max(1, f.layer_z - 1) }
                            : f
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded-xl bg-white text-xs font-black"
                  >
                    ⬇️ 背景
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await apiClient.saveFurnitureLayout(
                      gameState.user.id,
                      draftFurniture.map((d) => ({
                        item_code: d.item_code,
                        is_placed: d.is_placed,
                        pos_x: d.pos_x,
                        pos_y: d.pos_y,
                        layer_z: d.layer_z,
                      }))
                    );
                    setDecorateMode(false);
                    setSelectedFurnitureCode(null);
                    applyState(res.state, res.toast);
                  } catch (e) {
                    showToast(e instanceof Error ? e.message : '儲存佈置失敗');
                  }
                }}
                className="px-3 py-1 rounded-xl bg-emerald-500 text-white text-xs font-black"
              >
                ✅ 儲存佈置
              </button>
              <button
                type="button"
                onClick={() => {
                  setDecorateMode(false);
                  setSelectedFurnitureCode(null);
                }}
                className="px-3 py-1 rounded-xl bg-stone-200 text-xs font-black"
              >
                取消
              </button>
            </div>
          )}

          {/* ASMR Focus Mode Mixer Overlay */}
          {asmrMode && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 w-[90%] max-w-sm glass-sheet rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#3b332d]">🎧 ASMR 陪伴混音器</span>
                <button
                  type="button"
                  onClick={() => setAsmrMode(false)}
                  className="px-3 py-1 rounded-full bg-[#3b332d] text-white text-xs font-black"
                >
                  退出專注
                </button>
              </div>
              {(
                [
                  { key: 'rain', label: '🌧️ 柔和落雨聲' },
                  { key: 'fire', label: '🔥 壁爐柴火聲' },
                  { key: 'purr', label: '🐾 貓咪呼嚕聲' },
                ] as const
              ).map((track) => (
                <div key={track.key} className="flex items-center gap-2 text-xs font-bold text-[#3b332d]">
                  <span className="w-28 shrink-0">{track.label}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(asmrVols[track.key] * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      asmrMixer.setVolume(track.key, val);
                      setAsmrVols(asmrMixer.getVolumes());
                    }}
                    className="flex-1 accent-[#e87a64]"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Toast */}
          {toast && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 glass-pill rounded-full px-4 py-1.5 text-xs font-black text-[#3b332d] shadow-lg text-center max-w-[90%]">
              {toast}
            </div>
          )}

          {/* Bottom Action Dock */}
          {!asmrMode && !decorateMode && (
            <nav className="absolute bottom-7 left-1/2 -translate-x-1/2 z-20 w-[96%] max-w-2xl glass-pill rounded-3xl px-2.5 py-2 flex items-center justify-around gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => void handleCareAction('feed_can')}
                className="px-2.5 py-1.5 rounded-2xl hover:bg-white/70 text-[11px] font-black whitespace-nowrap"
              >
                🥫 餵罐罐
              </button>
              <button
                type="button"
                onClick={() => void handleCareAction('comb_fur')}
                className="px-2.5 py-1.5 rounded-2xl hover:bg-white/70 text-[11px] font-black whitespace-nowrap"
              >
                🪮 梳毛
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('gacha')}
                className="px-2.5 py-1.5 rounded-2xl hover:bg-white/70 text-[11px] font-black whitespace-nowrap"
              >
                🎁 盲盒
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftFurniture(gameState.furniture);
                  setDecorateMode(true);
                }}
                className="px-2.5 py-1.5 rounded-2xl hover:bg-white/70 text-[11px] font-black whitespace-nowrap"
              >
                🛋️ 佈置
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('outing')}
                className="px-2.5 py-1.5 rounded-2xl hover:bg-white/70 text-[11px] font-black whitespace-nowrap"
              >
                🎒 尋寶
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('diary')}
                className="px-2.5 py-1.5 rounded-2xl hover:bg-white/70 text-[11px] font-black whitespace-nowrap"
              >
                📖 日記
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('stray')}
                className="px-2.5 py-1.5 rounded-2xl hover:bg-white/70 text-[11px] font-black whitespace-nowrap"
              >
                🐈 圖鑑
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('contest')}
                className="px-2.5 py-1.5 rounded-2xl hover:bg-white/70 text-[11px] font-black whitespace-nowrap"
              >
                🏆 選美
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('social')}
                className="px-2.5 py-1.5 rounded-2xl hover:bg-white/70 text-[11px] font-black whitespace-nowrap"
              >
                💕 小窩
              </button>
              {walkSupported && (
                <button
                  type="button"
                  onClick={() => setActiveModal('walk')}
                  className="px-2.5 py-1.5 rounded-2xl bg-emerald-500/15 text-emerald-900 text-[11px] font-black whitespace-nowrap"
                >
                  👟 散步
                </button>
              )}
            </nav>
          )}

          {/* Modals */}
          {activeModal === 'sync' && (
            <CloudSyncModal
              user={gameState.user}
              onClose={() => setActiveModal('none')}
              onSynced={(state, msg) => applyState(state, msg)}
            />
          )}
          {activeModal === 'gacha' && (
            <BlindBoxGachaModal
              user={gameState.user}
              cat={gameState.cat}
              furniture={gameState.furniture}
              hkDate={gameState.hkDate}
              onClose={() => setActiveModal('none')}
              onStateUpdated={(state, msg) => applyState(state, msg)}
              onEnterDecorate={() => {
                setDraftFurniture(gameState.furniture);
                setDecorateMode(true);
              }}
            />
          )}
          {activeModal === 'outing' && (
            <OutingModal
              user={gameState.user}
              cat={gameState.cat}
              serverTime={gameState.serverTime}
              onClose={() => setActiveModal('none')}
              onStateUpdated={(state, msg) => applyState(state, msg)}
            />
          )}
          {activeModal === 'offline' && (
            <OfflineRewardModal
              user={gameState.user}
              pendingOffline={gameState.pendingOffline}
              onClose={() => setActiveModal('none')}
              onStateUpdated={(state, msg) => applyState(state, msg)}
            />
          )}
          {activeModal === 'stray' && (
            <StrayDexModal strayDex={gameState.strayDex} onClose={() => setActiveModal('none')} />
          )}
          {activeModal === 'diary' && (
            <ComicDiaryModal
              user={gameState.user}
              catName={gameState.cat.name}
              diaries={gameState.diaries}
              onClose={() => setActiveModal('none')}
              onStateUpdated={(state, msg) => applyState(state, msg)}
            />
          )}
          {activeModal === 'contest' && (
            <ContestDuelModal
              user={gameState.user}
              contestInfo={gameState.contestInfo}
              onClose={() => setActiveModal('none')}
              onStateUpdated={(state, msg) => applyState(state, msg)}
            />
          )}
          {activeModal === 'social' && (
            <SocialNestModal
              user={gameState.user}
              cat={gameState.cat}
              furniture={gameState.furniture}
              sharedNest={gameState.sharedNest}
              hkDate={gameState.hkDate}
              onClose={() => setActiveModal('none')}
              onStateUpdated={(state, msg) => applyState(state, msg)}
            />
          )}
          {activeModal === 'walk' && walkSupported && (
            <PocketWalkModal
              user={gameState.user}
              cat={gameState.cat}
              walkModeActive={walkMode}
              onToggleWalkMode={() => setWalkMode((w) => !w)}
              onClose={() => setActiveModal('none')}
              onStateUpdated={(state, msg) => applyState(state, msg)}
            />
          )}
          {activeModal === 'shop' && (
            <ShopIapModal
              user={gameState.user}
              hkDate={gameState.hkDate}
              serverTime={gameState.serverTime}
              onClose={() => setActiveModal('none')}
              onStateUpdated={(state, msg) => applyState(state, msg)}
            />
          )}
        </>
      )}

      {/* Subtle Floating Bottom Version Number + 5-Tap Admin Trigger */}
      <footer className="absolute bottom-1 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1">
        {showAdminMenu && (
          <div className="flex items-center gap-2 glass-pill rounded-full px-3 py-1 text-[10px] mb-1">
            <button
              type="button"
              onClick={() => {
                playButtonBeep();
                setAdminError(null);
                setAdminPassword('');
                setShowAdminModal(true);
              }}
              className="px-2.5 py-0.5 rounded-full bg-[#e87a64] text-white font-black"
            >
              🔐 切換系統鎖定
            </button>
            <button
              type="button"
              onClick={() => {
                playButtonBeep();
                setShowAdminMenu(false);
                setTapCount(0);
              }}
              className="px-2.5 py-0.5 rounded-full bg-[#3b332d] text-white font-black"
            >
              收起
            </button>
          </div>
        )}
        <span
          onClick={handleVersionTap}
          className="cursor-pointer text-[10px] font-bold text-[#6b5d52]/70 hover:text-[#3b332d] transition-colors px-2 py-0.5 rounded-full bg-white/40 backdrop-blur-sm"
        >
          SneakyPaws {APP_VERSION}
        </span>
      </footer>

      {/* Admin Global Lock Modal */}
      {showAdminModal && (
        <div className="absolute inset-0 z-50 bg-black/45 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-xs glass-sheet rounded-3xl p-5 flex flex-col items-center gap-3">
            <div className="text-sm font-black text-[#3b332d]">🔐 管理員全局鎖定開關</div>
            <div className="text-xs font-bold text-[#6b5d52]">
              目前狀態：{isSystemLocked ? '🔴 維護鎖定中' : '🟢 正常開放'}
            </div>
            <input
              type="password"
              placeholder="輸入管理員密碼"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-2xl bg-white/85 text-[#3b332d] text-xs font-bold border border-[#e3d7cb] focus:outline-none"
            />
            {adminError && <div className="text-xs font-black text-red-600">{adminError}</div>}
            <div className="flex gap-2 w-full">
              <button
                type="button"
                onClick={() => setShowAdminModal(false)}
                className="flex-1 py-2 rounded-2xl bg-stone-200 text-[#3b332d] text-xs font-black"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  setAdminError(null);
                  try {
                    const res = await apiClient.toggleAdminLock(adminPassword);
                    playSuccess();
                    setIsSystemLocked(res.is_locked);
                    setShowAdminModal(false);
                    showToast(res.is_locked ? '🔒 已開啟全局維護鎖定' : '🔓 已解除鎖定，恢復開放！');
                    if (!res.is_locked && gameState?.user?.id) {
                      void pullLatestFromCloud(gameState.user.id);
                    }
                  } catch (e) {
                    playFail();
                    setAdminError(e instanceof Error ? e.message : '密碼錯誤');
                  }
                }}
                className="flex-1 py-2 rounded-2xl bg-[#e87a64] text-white text-xs font-black"
              >
                {isSystemLocked ? '一鍵解鎖' : '一鍵鎖定'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
