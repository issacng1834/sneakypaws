'use client';

import React, { useState } from 'react';
import { api } from '@/lib/api';
import { playButtonBeep, playFail, playSuccess } from '@/lib/sound';
import type { GameStatePayload, Player } from '@/lib/types';

interface CheckinModalProps {
  player: Player;
  onUpdateState: (next: GameStatePayload, toastMsg?: string) => void;
  onClose: () => void;
}

export const CheckinModal: React.FC<CheckinModalProps> = ({
  player,
  onUpdateState,
  onClose,
}) => {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const streak = player.login_streak || 0;
  const rewards = ['30🪙', '50🪙+肉泥', '70🪙', '90🪙+肉泥', '120🪙', '150🪙+肉泥', '250🪙+限定'];

  const handleCheckin = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.checkin(player.academy_id);
      playSuccess();
      setMsg(res.message);
      onUpdateState(res, res.message);
    } catch (e) {
      playFail();
      setMsg(e instanceof Error ? e.message : '簽到失敗');
    } finally {
      setBusy(false);
    }
  };

  const copyInviteLink = () => {
    playButtonBeep();
    const url = `${window.location.origin}/?invite=${player.academy_id}`;
    const text = `嚟玩《SneakyPaws 鬼祟肉球》養香港像素貓！用我條邀請連結免註冊即拎 300 金幣＋限定領巾 👉 ${url}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setMsg('📣 已複製邀請文案＋連結！快啲貼去 WhatsApp 啦！');
    }
  };

  return (
    <div className="absolute inset-0 z-40 bg-[#c7d3a8] p-2.5 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1">
        <span className="text-xs font-black">📅 七日連續簽到 & 好友裂變邀請</span>
        <button type="button" onClick={onClose} className="px-2 py-0.5 rounded bg-[#203018] text-white text-[10px] font-black">
          關閉
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1 text-[10px]">
        {rewards.map((r, idx) => {
          const day = idx + 1;
          const done = streak >= day;
          return (
            <div
              key={day}
              className={`border-2 border-[#203018] rounded p-1.5 text-center font-black ${
                done ? 'bg-[#e06d53] text-white' : 'bg-[#d9e4be]'
              }`}
            >
              <div>第 {day} 日</div>
              <div className="text-[9px] mt-0.5">{r}</div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={handleCheckin}
        className="w-full py-2 rounded bg-[#203018] text-[#c7d3a8] text-xs font-black"
      >
        ✅ 今日簽到領獎！(已連續 {streak} 日)
      </button>

      {/* Viral Invite Section */}
      <div className="bg-[#d9e4be] border-2 border-[#203018] rounded p-2 flex flex-col gap-1 text-[10px]">
        <div className="font-black">
          🎁 邀請好友雙贏獎賞（已邀請 {player.invite_count || 0} 人
          {player.invite_title ? `・稱號：${player.invite_title}` : ''}）
        </div>
        <div className="text-[9px] text-[#445a34] font-bold">
          好友經你連結開局，雙方齊齊拎 300🪙！滿 3 人解鎖「街坊拉客貓王」，滿 5 人送「港式霓虹燈牌」！
        </div>
        <button
          type="button"
          onClick={copyInviteLink}
          className="mt-1 py-1.5 rounded bg-[#e06d53] text-white font-black"
        >
          📋 複製 WhatsApp 邀請連結
        </button>
      </div>

      {msg && <div className="text-[10px] font-black bg-[#203018] text-[#c7d3a8] rounded px-2 py-1">{msg}</div>}
    </div>
  );
};
