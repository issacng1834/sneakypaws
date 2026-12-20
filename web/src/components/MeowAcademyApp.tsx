'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSyncPolling } from '@/hooks/useSyncPolling';
import { saveAccountToDevice } from '@/lib/accountStorage';
import { api, isCloudMode } from '@/lib/api';
import {
  isNotificationsEnabled,
  isQuietHoursEnabled,
  requestNotificationPermission,
  scheduleTestNotification,
  setNotificationsEnabled,
  setQuietHoursEnabled,
  syncPetNotifications,
} from '@/utils/notificationHelper';
import { isMuted, playFail, playSuccess, setMuted } from '@/lib/sound';
import type { BreedId, DailyHomework, GameStatePayload, NewspaperHeadline } from '@/lib/types';
import { CentralPark } from './CentralPark';
import { ExpeditionAlchemyPanel } from './ExpeditionAlchemyPanel';
import { type ActiveTab, HandheldShell } from './HandheldShell';
import { HomeworkPanel } from './HomeworkModal';
import { AdoptScreen, LoginScreen } from './LoginAndAdopt';
import { RoomScreen } from './RoomScreen';
import { SocialHubPanel } from './SocialHubPanel';
import { VisitPanel } from './VisitPanel';
import { WelcomeNewspaperModal } from './WelcomeNewspaperModal';

const SESSION_KEY = 'sneakypaws_session_v1';

export const MeowAcademyApp: React.FC = () => {
  const [gameState, setGameState] = useState<GameStatePayload | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('room');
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
  }, [gameState?.player?.academy_id]);

  const { isPaused } = useSyncPolling({
    enabled: Boolean(gameState?.cat),
    intervalMs: 4000,
    idleTimeoutMs: 60000,
    onSync: refreshState,
  });

  // Reschedule local notifications when leaving the app / hiding screen
  useEffect(() => {
    const onPageHide = () => {
      if (gameState?.cat) {
        triggerNotificationSync(gameState);
      }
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
    if (next) {
      await requestNotificationPermission();
    }
    setNotificationsEnabled(next);
    setNotifState(next);
    if (next) {
      triggerNotificationSync(gameState);
    }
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
    setActiveTab('room');
    setError(null);
  };

  const hasCat = Boolean(gameState?.cat);

  return (
    <HandheldShell
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      showTabs={hasCat}
      isPollingPaused={isPaused}
      isCloud={isCloudMode()}
      onOpenAdmin={() => {
        setAdminError(null);
        setAdminPassword('');
        setShowAdminModal(true);
      }}
      onButtonB={() => {
        if (hasCat && activeTab !== 'room') setActiveTab('room');
      }}
      onButtonA={() => {
        if (hasCat && activeTab === 'room') void refreshState();
      }}
    >
      {/* Help Boost URL Banner */}
      {helpCode && !isSystemLocked && (
        <div className="mb-1.5 bg-[#e06d53] text-white border-2 border-[#203018] rounded p-2 flex items-center justify-between gap-2 text-[10px] font-black">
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
            className="px-2 py-1 rounded bg-[#203018] text-white whitespace-nowrap"
          >
            幫手加速 -30%
          </button>
        </div>
      )}

      {isSystemLocked ? (
        <div className="flex flex-col items-center justify-center flex-1 text-center gap-3 p-4">
          <div className="text-4xl">🚧</div>
          <div className="text-sm font-black text-[#203018]">
            SneakyPaws 暫停開放／維護中
          </div>
          <p className="text-[11px] font-bold text-[#445a34]">
            學園貓咪正在進行緊急裝修與維護，請稍後再試！（管理員可點擊最底部 Admin 按鈕解鎖）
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

      {gameState && gameState.cat && activeTab === 'room' && (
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
      )}

      {gameState && gameState.cat && activeTab === 'homework' && (
        <HomeworkPanel
          cat={gameState.cat}
          homeworks={gameState.homeworks}
          inventory={gameState.inventory}
          serverTime={gameState.serverTime}
          onStartHomework={handleStartHomework}
          onClaimHomework={handleClaimHomework}
        />
      )}

      {gameState && gameState.cat && activeTab === 'expedition' && (
        <ExpeditionAlchemyPanel
          academyId={gameState.player.academy_id}
          activeExpedition={gameState.activeExpedition || null}
          materials={gameState.materials || []}
          serverTime={gameState.serverTime}
          onRefreshState={refreshState}
        />
      )}

      {gameState && gameState.cat && activeTab === 'visit' && (
        <VisitPanel
          myAcademyId={gameState.player.academy_id}
          myGuestbook={gameState.guestbook || []}
          inventory={gameState.inventory}
          materials={gameState.materials || []}
          onRefreshMyState={refreshState}
        />
      )}

      {gameState && gameState.cat && activeTab === 'park' && (
        <CentralPark
          myAcademyId={gameState.player.academy_id}
          inventory={gameState.inventory}
          materials={gameState.materials || []}
          onRefreshMyState={refreshState}
          onVisitFriend={(friendId) => {
            showToast(`🚪 請喺串門輸入 #${friendId} 探訪佢！`);
            setActiveTab('visit');
          }}
        />
      )}

      {gameState && gameState.cat && activeTab === 'social' && (
        <SocialHubPanel
          player={gameState.player}
          cat={gameState.cat}
          onRefreshState={refreshState}
        />
      )}
        </>
      )}

      {/* Offline Welcome Back Newspaper */}
      {newspaperHeadlines && (
        <WelcomeNewspaperModal
          headlines={newspaperHeadlines}
          onCounterAttack={() => {
            setNewspaperHeadlines(null);
            setActiveTab('visit');
          }}
          onClose={() => setNewspaperHeadlines(null)}
        />
      )}

      {/* Admin Global Lock Modal */}
      {showAdminModal && (
        <div className="absolute inset-0 z-50 bg-[#203018]/90 text-[#c7d3a8] p-4 flex flex-col items-center justify-center gap-3">
          <div className="text-xs font-black">🔐 管理員全局鎖定開關</div>
          <div className="text-[10px] font-bold">
            目前狀態：{isSystemLocked ? '🔴 維護鎖定中' : '🟢 正常開放'}
          </div>
          <input
            type="password"
            placeholder="輸入管理員密碼"
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded bg-[#e3ecd0] text-[#203018] text-xs font-bold border-2 border-[#c7d3a8]"
          />
          {adminError && <div className="text-[10px] font-black text-red-300">{adminError}</div>}
          <div className="flex gap-2 w-full">
            <button
              type="button"
              onClick={() => setShowAdminModal(false)}
              className="flex-1 py-1.5 rounded bg-[#445a34] text-xs font-black"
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
              className="flex-1 py-1.5 rounded bg-[#e06d53] text-white text-xs font-black"
            >
              {isSystemLocked ? '一鍵解鎖' : '一鍵鎖定'}
            </button>
          </div>
        </div>
      )}
    </HandheldShell>
  );
};
