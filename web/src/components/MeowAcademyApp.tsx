'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSyncPolling } from '@/hooks/useSyncPolling';
import { saveAccountToDevice } from '@/lib/accountStorage';
import { api, isCloudMode } from '@/lib/api';
import {
  isNotificationsEnabled,
  requestNotificationPermission,
  scheduleCareNotifications,
  setNotificationsEnabled,
} from '@/lib/notificationHelper';
import { isMuted, setMuted } from '@/lib/sound';
import type { BreedId, DailyHomework, GameStatePayload } from '@/lib/types';
import { CentralPark } from './CentralPark';
import { ExpeditionAlchemyPanel } from './ExpeditionAlchemyPanel';
import { type ActiveTab, HandheldShell } from './HandheldShell';
import { HomeworkPanel } from './HomeworkModal';
import { AdoptScreen, LoginScreen } from './LoginAndAdopt';
import { RoomScreen } from './RoomScreen';
import { SocialHubPanel } from './SocialHubPanel';
import { VisitPanel } from './VisitPanel';

const SESSION_KEY = 'sneakypaws_session_v1';

export const MeowAcademyApp: React.FC = () => {
  const [gameState, setGameState] = useState<GameStatePayload | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('room');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [notifEnabled, setNotifState] = useState(true);

  useEffect(() => {
    setMutedState(isMuted());
    setNotifState(isNotificationsEnabled());
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { nickname: string; academyId: string };
        if (parsed.nickname && parsed.academyId) {
          void handleEnter(parsed.nickname, parsed.academyId);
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

  const handleEnter = async (nickname: string, academyId: string) => {
    setLoading(true);
    setError(null);
    try {
      const state = await api.enter(nickname, academyId);
      window.localStorage.setItem(SESSION_KEY, JSON.stringify({ nickname, academyId }));
      saveAccountToDevice(nickname, academyId);
      setGameState(state);
      void scheduleCareNotifications(state.cat, state.homeworks, state.serverTime);
    } catch (e) {
      setError(e instanceof Error ? e.message : '登入失敗');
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
      void scheduleCareNotifications(state.cat, state.homeworks, state.serverTime);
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
    } catch {
      // ignore transient network hiccup during background poll
    }
  }, [gameState?.player?.academy_id]);

  const { isPaused } = useSyncPolling({
    enabled: Boolean(gameState?.cat),
    intervalMs: 4000,
    idleTimeoutMs: 60000,
    onSync: refreshState,
  });

  // Reschedule local notifications when leaving the app
  useEffect(() => {
    const onPageHide = () => {
      if (gameState?.cat) {
        void scheduleCareNotifications(gameState.cat, gameState.homeworks, gameState.serverTime);
      }
    };
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [gameState]);

  const handleAction = async (action: string, score?: number) => {
    if (!gameState) return;
    try {
      const next = await api.catAction(gameState.player.academy_id, action, score);
      setGameState(next);
      if (next.toast) showToast(next.toast);
      void scheduleCareNotifications(next.cat, next.homeworks, next.serverTime);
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
      void scheduleCareNotifications(next.cat, next.homeworks, next.serverTime);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '派出失敗');
    }
  };

  const handleClaimHomework = async (homeworkId: number): Promise<DailyHomework | undefined> => {
    if (!gameState) return undefined;
    try {
      const next = await api.claimHomework(gameState.player.academy_id, homeworkId);
      setGameState(next);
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
    showToast(next ? '🔔 已開啟本地手機護理提醒' : '🔕 已關閉推送通知');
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
      onButtonB={() => {
        if (hasCat && activeTab !== 'room') setActiveTab('room');
      }}
      onButtonA={() => {
        if (hasCat && activeTab === 'room') void refreshState();
      }}
    >
      {!gameState && <LoginScreen onEnter={handleEnter} loading={loading} error={error} />}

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
          muted={muted}
          onToggleNotif={handleToggleNotif}
          onToggleMute={handleToggleMute}
          onLogout={handleLogout}
          onAction={handleAction}
          onCatchThief={handleCatchThief}
          onThankHelper={handleThankHelper}
          onUpdateState={(next, msg) => {
            setGameState(next);
            if (msg) showToast(msg);
          }}
          onRefreshState={refreshState}
          onNotify={showToast}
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
        />
      )}

      {gameState && gameState.cat && activeTab === 'social' && (
        <SocialHubPanel
          player={gameState.player}
          cat={gameState.cat}
          onRefreshState={refreshState}
        />
      )}
    </HandheldShell>
  );
};
