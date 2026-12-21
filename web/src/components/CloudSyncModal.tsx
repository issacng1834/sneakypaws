'use client';

import React, { useState } from 'react';
import type { GameStatePayload, UserState } from '@/lib/types';
import { apiClient } from '@/utils/apiClient';
import { signInWithAppleOrGuest } from '@/utils/iapHelper';
import {
  isNotificationsEnabled,
  isQuietHoursEnabled,
  requestNotificationPermission,
  scheduleTestNotification,
  setNotificationsEnabled,
  setQuietHoursEnabled,
} from '@/utils/notificationHelper';

interface CloudSyncModalProps {
  user: UserState;
  onClose: () => void;
  onSynced: (state: GameStatePayload, msg: string) => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({ user, onClose, onSynced }) => {
  const [pinInput, setPinInput] = useState('');
  const [nickInput, setNickInput] = useState(user.nickname);
  const [targetCode, setTargetCode] = useState('');
  const [targetPin, setTargetPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [notifOn, setNotifOn] = useState(isNotificationsEnabled());
  const [quietOn, setQuietOn] = useState(isQuietHoursEnabled());

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiClient.setSyncPin(user.id, pinInput.trim(), nickInput.trim());
      setPinInput('');
      onSynced(res.state, `✅ 已設定 6 位數同步密碼！玩家編號：#${res.invite_code}`);
      setMsg(`✅ 已儲存同步密碼（版本 v${res.state.user.sync_version}）`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : '設定失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInfo = async () => {
    const text = `SneakyPaws 跨裝置引繼資料\n玩家編號：${user.invite_code}\n暱稱：${user.nickname}\n請配合你設定嘅 6 位同步密碼於另一部裝置登入！`;
    try {
      await navigator.clipboard.writeText(text);
      setMsg('📋 已複製引繼資料到剪貼簿！');
    } catch {
      setMsg(`玩家編號：#${user.invite_code}`);
    }
  };

  const handleBindDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiClient.bindDevice(targetCode.trim(), targetPin.trim());
      onSynced(res.state, `☁️ 已切換並載入 #${res.state.user.invite_code} 嘅雲端進度！`);
      onClose();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : '載入進度失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleManualPull = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const state = await apiClient.pullState(user.id);
      onSynced(state, `☁️ 雲端同步完成（存檔版本 v${state.user.sync_version}）`);
      setMsg(`☁️ 已拉取最新進度（v${state.user.sync_version}）`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : '同步失敗');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-md glass-sheet rounded-3xl p-4 max-h-[88dvh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-[#3b332d]">☁️ 跨裝置同步（網頁 ↔ 手機 App）</h2>
            <p className="text-[11px] font-bold text-[#7c6d62]">
              雲端存檔版本 v{user.sync_version}・{user.has_sync_pin ? '已設定同步密碼' : '尚未設定同步密碼'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-full bg-[#e87a64] text-white text-xs font-black"
          >
            關閉
          </button>
        </div>

        {/* 上半部：匯出本機進度 */}
        <div className="p-3.5 rounded-2xl bg-white/80 border border-[#e7dcd0] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[#3b332d]">📤 上半部：匯出本機進度</span>
            <button
              type="button"
              onClick={handleManualPull}
              disabled={busy}
              className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-800 text-[11px] font-black"
            >
              🔄 立即強制同步
            </button>
          </div>

          <div className="flex items-center justify-between bg-[#fff5e6] px-3 py-2 rounded-xl">
            <div>
              <div className="text-[10px] font-bold text-[#7c6d62]">本機 6 位數玩家編號</div>
              <div className="text-lg font-mono font-black text-[#e87a64]">#{user.invite_code}</div>
            </div>
            <button
              type="button"
              onClick={handleCopyInfo}
              className="px-3 py-1.5 rounded-xl bg-[#3b332d] text-white text-xs font-black"
            >
              📋 一鍵複製引繼資料
            </button>
          </div>

          <form onSubmit={handleSetPin} className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={16}
                placeholder="鏟屎官暱稱"
                value={nickInput}
                onChange={(e) => setNickInput(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-[#e3d7cb] text-xs font-bold"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="設定 6 位同步密碼"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-[#e3d7cb] text-xs font-mono font-bold"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-[#e87a64] text-white text-xs font-black"
            >
              🔐 設定／修改 6 位數同步密碼
            </button>
          </form>
        </div>

        {/* 下半部：載入其他裝置進度 */}
        <form onSubmit={handleBindDevice} className="p-3.5 rounded-2xl bg-white/80 border border-[#e7dcd0] space-y-2.5">
          <div className="text-xs font-black text-[#3b332d]">📥 下半部：載入其他裝置進度</div>
          <p className="text-[11px] font-bold text-[#7c6d62]">
            輸入另一部裝置（例如電腦網頁版）嘅 6 位數玩家編號同同步密碼，即時覆蓋並載入雲端房間！
          </p>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="對方 6 位編號"
              value={targetCode}
              onChange={(e) => setTargetCode(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-[#e3d7cb] text-xs font-mono font-bold"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="對方 6 位密碼"
              value={targetPin}
              onChange={(e) => setTargetPin(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-[#e3d7cb] text-xs font-mono font-bold"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2 rounded-xl bg-[#3b332d] text-white text-xs font-black"
          >
            ☁️ 載入並繼承該裝置進度
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                const state = await signInWithAppleOrGuest(user.id);
                onSynced(state, '🍎 Apple 帳號雲端綁定成功！');
              } catch (err) {
                setMsg(err instanceof Error ? err.message : 'Apple 登入失敗');
              }
            }}
            className="w-full py-2 rounded-xl bg-black text-white text-xs font-black"
          >
             綁定 Sign in with Apple
          </button>
        </form>

        {/* 本地通知與 00:00-08:00 夜間勿擾 */}
        <div className="p-3.5 rounded-2xl bg-white/80 border border-[#e7dcd0] space-y-2">
          <div className="text-xs font-black text-[#3b332d]">🔔 本地護理提醒與夜間勿擾</div>
          <div className="flex items-center justify-between text-xs font-bold">
            <span>手機本地推送通知</span>
            <button
              type="button"
              onClick={async () => {
                const next = !notifOn;
                if (next) await requestNotificationPermission();
                setNotificationsEnabled(next);
                setNotifOn(next);
              }}
              className={`px-3 py-1 rounded-full text-xs font-black ${
                notifOn ? 'bg-emerald-500 text-white' : 'bg-stone-200 text-stone-600'
              }`}
            >
              {notifOn ? '已開啟' : '已關閉'}
            </button>
          </div>
          <div className="flex items-center justify-between text-xs font-bold">
            <span>🌙 00:00–08:00 夜間勿擾（順延至 08:00）</span>
            <button
              type="button"
              onClick={() => {
                const next = !quietOn;
                setQuietHoursEnabled(next);
                setQuietOn(next);
              }}
              className={`px-3 py-1 rounded-full text-xs font-black ${
                quietOn ? 'bg-indigo-500 text-white' : 'bg-stone-200 text-stone-600'
              }`}
            >
              {quietOn ? '開啟中' : '已關閉'}
            </button>
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await scheduleTestNotification();
              setMsg(res.message);
            }}
            className="w-full py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-black"
          >
            ⏱️ 測試 5 秒後發送通知
          </button>
        </div>

        {msg && <div className="text-xs font-black text-center text-[#3b332d] bg-white/90 p-2 rounded-xl">{msg}</div>}
      </div>
    </div>
  );
};
