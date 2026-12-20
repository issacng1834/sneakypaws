'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { APP_VERSION } from '@/config/version';
import { useSyncPolling } from '@/hooks/useSyncPolling';
import { saveAccountToDevice } from '@/lib/accountStorage';
import { api } from '@/lib/api';
import {
  isNotificationsEnabled,
  isQuietHoursEnabled,
  requestNotificationPermission,
  scheduleTestNotification,
  setNotificationsEnabled,
  setQuietHoursEnabled,
  syncPetNotifications,
} from '@/utils/notificationHelper';
import { isMuted, playButtonBeep, playFail, playSuccess, setMuted } from '@/lib/sound';
import type { BreedId, DailyHomework, GameStatePayload, NewspaperHeadline } from '@/lib/types';
import { CentralPark } from './CentralPark';
import { ExpeditionAlchemyPanel } from './ExpeditionAlchemyPanel';
import { HomeworkPanel } from './HomeworkModal';
import { AdoptScreen, LoginScreen } from './LoginAndAdopt';
import { type RoomDrawerTab, RoomScreen } from './RoomScreen';
import { SocialHubPanel } from './SocialHubPanel';
import { VisitPanel } from './VisitPanel';
import { WelcomeNewspaperModal } from './WelcomeNewspaperModal';

const SESSION_KEY = 'sneakypaws_session_v1';

export const MeowAcademyApp: React.FC = () => {
  const [gameState, setGameState] = useState<GameStatePayload | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<RoomDrawerTab>('none');
  const [exploreTab, setExploreTab] = useState<'expedition' | 'homework' | 'park'>('expedition');
  const [socialTab, setSocialTab] = useState<'visit' | 'meowgram'>('visit');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [notifEnabled, setNotifState] = useState(true);
  const [quietHours, setQuietHoursState] = useState(true);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [helpCode, setHelpCode] = useState<string | null>(null);
  const [isSystemLocked, setIsSystemLocked] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [newspaperHeadlines, setNewspaperHeadlines] = useState<NewspaperHeadline[] | null>(null);

  // 5-tap version admin trigger
  const [tapCount, setTapCount] = useState(0);
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const resetTimerRef = useRef<number | null>(null);
  const lastNotifSigRef = useRef<string>('');

  const triggerNotificationSync = useCallback((state: GameStatePayload | null) => {
    if (!state) return;
    const activeHw = state.homeworks?.find((h) => h.status === 'in_progress') ?? null;
    void syncPetNotifications(state.cat, activeHw, state.serverTime);
  }, []);

  useEffect(() => {
    setMutedState(isMuted());
    setNotifState(isNotificationsEnabled());
    setQuietHoursState(isQuietHoursEnabled());

    const params = new URLSearchParams(window.location.search);
    const inv = params.get('invite');
    const hlp = params.get('help');
    if (inv && /^\d{6}$/.test(inv)) setInviteCode(inv);
    if (hlp) setHelpCode(hlp);

    void api.getStatus().then((s) => setIsSystemLocked(s.is_locked)).catch(() => {});

    const raw = window.localStorage.getItem(SESSION_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { nickname: string; academyId: string };
        if (parsed.nickname && parsed.academyId) {
          void handleEnter(parsed.nickname, parsed.academyId, inv || undefined);
        }
      } catch {
        // ignore invalid saved session
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const openNewspaper = async (academyId: string) => {
    try {
      const res = await api.getNewspaper(academyId);
      setNewspaperHeadlines(res.headlines);
    } catch {
      // ignore
    }
  };

  const handleEnter = async (nickname: string, academyId: string, invOverride?: string) => {
    setLoading(true);
    setError(null);
    try {
      const state = await api.enter(nickname, academyId, invOverride ?? (inviteCode || undefined));
      window.localStorage.setItem(SESSION_KEY, JSON.stringify({ nickname, academyId }));
      saveAccountToDevice(nickname, academyId);
      setGameState(state);
      triggerNotificationSync(state);
    } catch (e) {
      if ((e as { isLocked?: boolean }).isLocked) {
        setIsSystemLocked(true);
      } else {
        setError(e instanceof Error ? e.message : '登入失敗');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAdopt = async (breed: BreedId, variant: string, catName: string) => {
    if (!gameState) return;
    setLoading(true);
    setError(null);
    try {
      const state = await api.adopt(gameState.player.academy_id, breed, variant, catName);
      setGameState(state);
      triggerNotificationSync(state);
    } catch (e) {
      setError(e instanceof Error ? e.message : '領養失敗');
    } finally {
      setLoading(false);
    }
  };

  const refreshState = useCallback(async () => {
    if (!gameState?.player?.academy_id) return;
    try {
      const next = await api.getState(gameState.player.academy_id);
      setGameState(next);
      const activeHw = next.homeworks?.find((h) => h.status === 'in_progress') ?? null;
      const sig = next.cat
        ? `${next.cat.stage}:${Math.round(next.cat.hunger)}:${next.cat.poop_count}:${next.cat.last_poop_at}:${activeHw?.id ?? 'none'}:${activeHw?.ends_at ?? 0}`
        : 'no_cat';
      if (sig !== lastNotifSigRef.current) {
        lastNotifSigRef.current = sig;
        triggerNotificationSync(next);
      }
      if (next.showOfflineNewspaper) {
        void openNewspaper(gameState.player.academy_id);
      }
    } catch (e) {
      if ((e as { isLocked?: boolean }).isLocked) {
        setIsSystemLocked(true);
      }
    }
  }, [gameState?.player?.academy_id, triggerNotificationSync]);

  useSyncPolling({
    enabled: Boolean(gameState?.cat),
    intervalMs: 4000,
    idleTimeoutMs: 60000,
    onSync: refreshState,
  });

  useEffect(() => {
    const onPageHide = () => {
      if (gameState?.cat) triggerNotificationSync(gameState);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && gameState?.cat) {
        triggerNotificationSync(gameState);
      }
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [gameState, triggerNotificationSync]);

  const handleAction = async (action: string, score?: number) => {
    if (!gameState) return;
    try {
      const next = await api.catAction(gameState.player.academy_id, action, score);
      setGameState(next);
      if (next.toast) showToast(next.toast);
      triggerNotificationSync(next);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '操作失敗');
    }
  };

  const handleStartHomework = async (homeworkId: number, equippedItem: string | null) => {
    if (!gameState) return;
    try {
      const next = await api.startHomework(gameState.player.academy_id, homeworkId, equippedItem);
      setGameState(next);
      showToast('貓貓出門做功課啦！');
      triggerNotificationSync(next);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '派出失敗');
    }
  };

  const handleClaimHomework = async (homeworkId: number): Promise<DailyHomework | undefined> => {
    if (!gameState) return undefined;
    try {
      const next = await api.claimHomework(gameState.player.academy_id, homeworkId);
      setGameState(next);
      triggerNotificationSync(next);
      return next.claimedHomework;
    } catch (e) {
      showToast(e instanceof Error ? e.message : '領獎失敗');
      return undefined;
    }
  };

  const handleCatchThief = async (eventId: number) => {
    if (!gameState) return;
    try {
      const res = await api.catchThief(eventId, gameState.player.academy_id);
      showToast(res.message);
      await refreshState();
    } catch (e) {
      showToast(e instanceof Error ? e.message : '慢咗一步！');
    }
  };

  const handleThankHelper = async (eventId: number) => {
    if (!gameState) return;
    try {
      const res = await api.thankHelper(eventId, gameState.player.academy_id);
      showToast(res.message);
      await refreshState();
    } catch (e) {
      showToast(e instanceof Error ? e.message : '派心心失敗');
    }
  };

  const handleToggleNotif = async () => {
    const next = !notifEnabled;
    if (next) await requestNotificationPermission();
    setNotificationsEnabled(next);
    setNotifState(next);
    if (next) triggerNotificationSync(gameState);
    showToast(next ? '🔔 已開啟本地手機護理提醒' : '🔕 已關閉推送通知');
  };

  const handleToggleQuietHours = () => {
    const next = !quietHours;
    setQuietHoursEnabled(next);
    setQuietHoursState(next);
    triggerNotificationSync(gameState);
    showToast(
      next
        ? '🌙 已開啟夜間勿擾（00:00–08:00 貓咪訓覺）'
        : '☀️ 已關閉夜間勿擾，通知將按實際時間送出'
    );
  };

  const handleTestNotification = async () => {
    const res = await scheduleTestNotification();
    showToast(res.message);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
  };

  const handleLogout = () => {
    window.localStorage.removeItem(SESSION_KEY);
    setGameState(null);
    setActiveDrawer('none');
    setError(null);
  };

  const handleVersionTap = () => {
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
    }
    const next = tapCount + 1;
    if (next >= 5) {
      playButtonBeep();
      setTapCount(0);
      setShowAdminMenu(true);
      return;
    }
    setTapCount(next);
    resetTimerRef.current = window.setTimeout(() => {
      setTapCount(0);
    }, 2000);
  };

  return (
    <main className="h-[100dvh] w-screen overflow-hidden relative select-none">
      {/* Help Boost URL Banner */}
      {helpCode && !isSystemLocked && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 glass-pill rounded-full px-4 py-1.5 flex items-center gap-2 text-xs font-black shadow-lg">
          <span>⚡ 好友向你發出打氣加速求助！</span>
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await api.boostHelp(helpCode, gameState?.player?.academy_id);
                playSuccess();
                showToast(res.message);
                setHelpCode(null);
                if (gameState?.player?.academy_id) await refreshState();
              } catch (e) {
                playFail();
                showToast(e instanceof Error ? e.message : '加速失敗');
                setHelpCode(null);
              }
            }}
            className="px-3 py-1 rounded-full bg-[#e87a64] text-white whitespace-nowrap"
          >
            幫手加速 -30%
          </button>
        </div>
      )}

      {isSystemLocked ? (
        <div className="h-full w-full flex flex-col items-center justify-center text-center gap-3 p-6 bg-gradient-to-br from-[#fff5e6] to-[#f0e5d8]">
          <div className="text-5xl">🚧</div>
          <div className="text-lg font-black text-[#3b332d]">
            SneakyPaws 暫停開放／維護中
          </div>
          <p className="text-xs font-bold text-[#7c6d62] max-w-sm">
            學園貓咪正在進行緊急裝修與維護，請稍後再試！（管理員可連續點擊底部版本號 5 次解鎖）
          </p>
        </div>
      ) : (
        <>
          {!gameState && (
            <LoginScreen
              onEnter={(nick, id) => handleEnter(nick, id)}
              inviteCode={inviteCode}
              loading={loading}
              error={error}
            />
          )}

          {gameState && !gameState.cat && (
            <AdoptScreen
              nickname={gameState.player.nickname}
              onAdopt={handleAdopt}
              loading={loading}
              error={error}
            />
          )}

          {gameState && gameState.cat && (
            <>
              <RoomScreen
                player={gameState.player}
                cat={gameState.cat}
                inventory={gameState.inventory}
                materials={gameState.materials || []}
                homeworks={gameState.homeworks}
                pendingEvents={gameState.pendingEvents || []}
                activePlaydate={gameState.activePlaydate || null}
                unopenedGifts={gameState.unopenedGifts || []}
                serverTime={gameState.serverTime}
                notifEnabled={notifEnabled}
                quietHours={quietHours}
                muted={muted}
                activeDrawer={activeDrawer}
                onChangeDrawer={setActiveDrawer}
                onToggleNotif={handleToggleNotif}
                onToggleQuietHours={handleToggleQuietHours}
                onTestNotification={handleTestNotification}
                onToggleMute={handleToggleMute}
                onLogout={handleLogout}
                onAction={handleAction}
                onCatchThief={handleCatchThief}
                onThankHelper={handleThankHelper}
                onUpdateState={(next, msg) => {
                  setGameState(next);
                  triggerNotificationSync(next);
                  if (msg) showToast(msg);
                }}
                onRefreshState={refreshState}
                onNotify={showToast}
                onOpenNewspaper={() => void openNewspaper(gameState.player.academy_id)}
                toast={toast}
              />

              {/* Explore Drawer: 地圖探險 / 學園功課 / 中央公園・黑市 */}
              {activeDrawer === 'explore' && (
                <div className="absolute inset-0 z-30 bg-black/25 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
                  <div className="w-full max-w-lg h-[82dvh] glass-sheet rounded-3xl p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        {[
                          { id: 'expedition' as const, label: '🗺️ 探險' },
                          { id: 'homework' as const, label: '🎒 功課' },
                          { id: 'park' as const, label: '🌳 公園・黑市' },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              playButtonBeep();
                              setExploreTab(tab.id);
                            }}
                            className={`px-3 py-1.5 rounded-full text-xs font-black transition ${
                              exploreTab === tab.id
                                ? 'bg-[#3b332d] text-white'
                                : 'bg-white/75 text-[#594b41]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveDrawer('none')}
                        className="px-3 py-1.5 rounded-full bg-[#e87a64] text-white text-xs font-black"
                      >
                        關閉
                      </button>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-[#d6dfc2]/90 p-2.5">
                      {exploreTab === 'expedition' && (
                        <ExpeditionAlchemyPanel
                          academyId={gameState.player.academy_id}
                          activeExpedition={gameState.activeExpedition || null}
                          materials={gameState.materials || []}
                          serverTime={gameState.serverTime}
                          onRefreshState={refreshState}
                        />
                      )}
                      {exploreTab === 'homework' && (
                        <HomeworkPanel
                          cat={gameState.cat}
                          homeworks={gameState.homeworks}
                          inventory={gameState.inventory}
                          serverTime={gameState.serverTime}
                          onStartHomework={handleStartHomework}
                          onClaimHomework={handleClaimHomework}
                        />
                      )}
                      {exploreTab === 'park' && (
                        <CentralPark
                          myAcademyId={gameState.player.academy_id}
                          inventory={gameState.inventory}
                          materials={gameState.materials || []}
                          onRefreshMyState={refreshState}
                          onVisitFriend={(friendId) => {
                            showToast(`🚪 請喺串門輸入 #${friendId} 探訪佢！`);
                            setActiveDrawer('social');
                            setSocialTab('visit');
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Social Drawer: 串門寄宿 / MeowGram 動態牆 */}
              {activeDrawer === 'social' && (
                <div className="absolute inset-0 z-30 bg-black/25 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
                  <div className="w-full max-w-lg h-[82dvh] glass-sheet rounded-3xl p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        {[
                          { id: 'visit' as const, label: '🚪 串門・寄宿' },
                          { id: 'meowgram' as const, label: '📸 MeowGram 動態' },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              playButtonBeep();
                              setSocialTab(tab.id);
                            }}
                            className={`px-3 py-1.5 rounded-full text-xs font-black transition ${
                              socialTab === tab.id
                                ? 'bg-[#3b332d] text-white'
                                : 'bg-white/75 text-[#594b41]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveDrawer('none')}
                        className="px-3 py-1.5 rounded-full bg-[#e87a64] text-white text-xs font-black"
                      >
                        關閉
                      </button>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-[#d6dfc2]/90 p-2.5">
                      {socialTab === 'visit' && (
                        <VisitPanel
                          myAcademyId={gameState.player.academy_id}
                          myGuestbook={gameState.guestbook || []}
                          inventory={gameState.inventory}
                          materials={gameState.materials || []}
                          onRefreshMyState={refreshState}
                        />
                      )}
                      {socialTab === 'meowgram' && (
                        <SocialHubPanel
                          player={gameState.player}
                          cat={gameState.cat}
                          onRefreshState={refreshState}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Offline Welcome Back Newspaper */}
      {newspaperHeadlines && (
        <div className="absolute inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-md h-[70dvh] rounded-3xl overflow-hidden shadow-2xl">
            <WelcomeNewspaperModal
              headlines={newspaperHeadlines}
              onCounterAttack={() => {
                setNewspaperHeadlines(null);
                setActiveDrawer('social');
                setSocialTab('visit');
              }}
              onClose={() => setNewspaperHeadlines(null)}
            />
          </div>
        </div>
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
          className="cursor-pointer text-[10px] font-bold text-[#6b5d52]/70 hover:text-[#3b332d] transition-colors px-2 py-0.5 rounded-full bg-white/35 backdrop-blur-sm"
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
                    const res = await api.toggleAdminLock(adminPassword);
                    playSuccess();
                    setIsSystemLocked(res.is_locked);
                    setShowAdminModal(false);
                    showToast(res.is_locked ? '🔒 已開啟全局維護鎖定' : '🔓 已解除鎖定，恢復開放！');
                    if (!res.is_locked && gameState?.player?.academy_id) {
                      void refreshState();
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
