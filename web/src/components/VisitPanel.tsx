'use client';

import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { BREED_MAP, ITEM_INFO, MATERIAL_INFO } from '@/lib/gameData';
import { playAlert, playButtonBeep, playFail, playSuccess } from '@/lib/sound';
import type { Cat, GuestbookEntry, InventoryItem, MaterialItem, Player } from '@/lib/types';
import { PixelCatSvg } from './PixelCatSvg';

interface VisitPanelProps {
  myAcademyId: string;
  myGuestbook: GuestbookEntry[];
  inventory: InventoryItem[];
  materials: MaterialItem[];
  onRefreshMyState: () => Promise<void>;
}

export const VisitPanel: React.FC<VisitPanelProps> = ({
  myAcademyId,
  myGuestbook,
  inventory,
  materials,
  onRefreshMyState,
}) => {
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftCode, setGiftCode] = useState('');
  const [giftMsg, setGiftMsg] = useState('送份小禮物畀你隻貓！');
  const [targetInput, setTargetInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [visited, setVisited] = useState<{
    isOnline: boolean;
    hostPlayer: Player;
    hostCat: Cat;
    guestbook: GuestbookEntry[];
  } | null>(null);
  const [pendingEventId, setPendingEventId] = useState<number | null>(null);

  // Poll pending steal event if host was online (8s window)
  useEffect(() => {
    if (!pendingEventId) return;
    const timer = window.setInterval(async () => {
      try {
        const res = await api.checkEvent(pendingEventId);
        if (res.event.status === 'caught') {
          playFail();
          setFeedback('😱 哎呀！被屋主當場抓包大喝嚇走，好彩走得快！');
          setPendingEventId(null);
        } else if (res.event.status === 'succeeded') {
          playSuccess();
          setFeedback('😈 8 秒過咗屋主無發現！偷食肉泥大成功，心情 +15，金幣 +10！');
          setPendingEventId(null);
          await onRefreshMyState();
        }
      } catch {
        setPendingEventId(null);
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [pendingEventId, onRefreshMyState]);

  const loadRoom = async (targetId?: string) => {
    setError(null);
    setFeedback(null);
    setLoading(true);
    try {
      const res = await api.visitRoom(myAcademyId, targetId);
      setVisited({
        isOnline: res.isOnline,
        hostPlayer: res.hostPlayer,
        hostCat: res.hostCat,
        guestbook: res.guestbook,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : '串門失敗');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1">
        <span className="text-xs font-black">🚪 鄰居串門 & 留言簿</span>
        {visited && (
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setVisited(null);
              setFeedback(null);
            }}
            className="text-[10px] font-black underline"
          >
            返回我嘅留言簿
          </button>
        )}
      </div>

      {/* Search / Random Bar */}
      <div className="flex gap-1">
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="好友6位編號"
          value={targetInput}
          onChange={(e) => setTargetInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="flex-1 px-2 py-1 rounded bg-[#e3ecd0] border-2 border-[#203018] text-xs font-bold focus:outline-none"
        />
        <button
          type="button"
          disabled={loading || targetInput.length !== 6}
          onClick={() => {
            playButtonBeep();
            void loadRoom(targetInput);
          }}
          className="px-2 py-1 rounded bg-[#203018] text-[#c7d3a8] text-[11px] font-black disabled:opacity-40"
        >
          探訪
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => {
            playButtonBeep();
            void loadRoom();
          }}
          className="px-2 py-1 rounded bg-[#e06d53] text-white border border-[#203018] text-[11px] font-black"
        >
          🎲 隨機串門
        </button>
      </div>

      {error && (
        <div className="text-[10px] font-black text-red-900 bg-red-200/80 border border-red-900 rounded px-2 py-1">
          {error}
        </div>
      )}

      {feedback && (
        <div className="text-[10px] font-black bg-[#203018] text-[#c7d3a8] rounded px-2 py-1">
          {feedback}
        </div>
      )}

      {/* Visited Room View OR My Guestbook */}
      {visited ? (
        <div className="flex flex-col gap-2 flex-1 overflow-y-auto">
          <div className="bg-[#b8c796] border-2 border-[#203018] rounded p-2 flex items-center justify-between">
            <div>
              <div className="text-xs font-black">
                {visited.hostPlayer.nickname} 嘅屋企 (#{visited.hostPlayer.academy_id})
              </div>
              <div className="text-[10px] font-bold text-[#445a34]">
                {visited.hostCat.name}・{BREED_MAP[visited.hostCat.breed].shortName} |{' '}
                {visited.isOnline ? '🟢 屋主在線（小心抓包！）' : '⚪ 屋主唔喺度'}
              </div>
              <div className="text-[10px] font-bold mt-0.5">
                貓砂盆便便：{visited.hostCat.poop_count} 舊
              </div>
            </div>
            <PixelCatSvg
              breed={visited.hostCat.breed}
              variant={visited.hostCat.variant}
              stage={visited.hostCat.stage}
              adultForm={visited.hostCat.adult_form}
              equippedItem={visited.hostCat.equipped_item}
              activeEffect={visited.hostCat.active_effect}
              size={68}
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={pendingEventId !== null}
              onClick={async () => {
                playAlert();
                try {
                  const res = await api.stealChuru(visited.hostPlayer.academy_id, myAcademyId);
                  setFeedback(res.message);
                  if (res.mode === 'pending_catch' && res.eventId) {
                    setPendingEventId(res.eventId);
                  } else {
                    await onRefreshMyState();
                  }
                } catch (e) {
                  setError(e instanceof Error ? e.message : '偷食失敗');
                }
              }}
              className="py-1.5 px-2 rounded bg-[#e06d53] text-white border-2 border-[#203018] text-[11px] font-black disabled:opacity-50"
            >
              🧊 偷食雪櫃肉泥
            </button>
            <button
              type="button"
              onClick={async () => {
                playSuccess();
                try {
                  const res = await api.helpScoop(visited.hostPlayer.academy_id, myAcademyId);
                  setFeedback(res.message);
                  await loadRoom(visited.hostPlayer.academy_id);
                  await onRefreshMyState();
                } catch (e) {
                  setError(e instanceof Error ? e.message : '幫手失敗');
                }
              }}
              className="py-1.5 px-2 rounded bg-[#d9e4be] border-2 border-[#203018] text-[11px] font-black"
            >
              💖 愛心幫手鏟屎
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 text-[10px]">
            <button
              type="button"
              onClick={async () => {
                playSuccess();
                try {
                  const res = await api.invitePlaydate(myAcademyId, visited.hostPlayer.academy_id);
                  setFeedback(res.message);
                  await onRefreshMyState();
                } catch (e) {
                  setError(e instanceof Error ? e.message : '邀請失敗');
                }
              }}
              className="py-1 px-1 rounded bg-[#b5c493] border border-[#203018] font-black"
            >
              🤝 寄宿2h
            </button>
            <button
              type="button"
              onClick={async () => {
                playAlert();
                try {
                  const res = await api.sendPrank(visited.hostPlayer.academy_id, myAcademyId, 'prank_cucumber');
                  setFeedback(res.message);
                  await onRefreshMyState();
                } catch (e) {
                  setError(e instanceof Error ? e.message : '整蠱失敗');
                }
              }}
              className="py-1 px-1 rounded bg-[#d9e4be] border border-[#203018] font-black"
            >
              🥒 放青瓜
            </button>
            <button
              type="button"
              onClick={async () => {
                playAlert();
                try {
                  const res = await api.sendPrank(visited.hostPlayer.academy_id, myAcademyId, 'prank_catnip');
                  setFeedback(res.message);
                  await onRefreshMyState();
                } catch (e) {
                  setError(e instanceof Error ? e.message : '整蠱失敗');
                }
              }}
              className="py-1 px-1 rounded bg-[#d9e4be] border border-[#203018] font-black"
            >
              🌿 貓薄荷
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setGiftOpen((v) => !v);
            }}
            className="py-1 rounded bg-[#203018] text-[#c7d3a8] text-[10px] font-black"
          >
            🎁 打包送禮物盒畀 {visited.hostPlayer.nickname}
          </button>

          {giftOpen && (
            <div className="bg-[#e3ecd0] border border-[#203018] rounded p-1.5 flex flex-col gap-1 text-[10px]">
              <select
                value={giftCode}
                onChange={(e) => setGiftCode(e.target.value)}
                className="px-1.5 py-1 rounded bg-white border border-[#203018] font-bold"
              >
                <option value="">-- 揀選飾物／傢俬／料理 --</option>
                {inventory
                  .filter((i) => i.quantity > 0 && ITEM_INFO[i.item_id])
                  .map((i) => (
                    <option key={`inv:${i.item_id}`} value={`inventory:${i.item_id}`}>
                      {ITEM_INFO[i.item_id].icon} {ITEM_INFO[i.item_id].name} (x{i.quantity})
                    </option>
                  ))}
                {materials
                  .filter((m) => m.quantity > 0 && MATERIAL_INFO[m.material_code])
                  .map((m) => (
                    <option key={`mat:${m.material_code}`} value={`material:${m.material_code}`}>
                      {MATERIAL_INFO[m.material_code].icon} {MATERIAL_INFO[m.material_code].name} (x{m.quantity})
                    </option>
                  ))}
              </select>
              <input
                type="text"
                maxLength={50}
                value={giftMsg}
                onChange={(e) => setGiftMsg(e.target.value)}
                placeholder="寫句禮物留言…"
                className="px-1.5 py-1 rounded bg-white border border-[#203018]"
              />
              <button
                type="button"
                disabled={!giftCode}
                onClick={async () => {
                  const [itemType, itemCode] = giftCode.split(':') as ['inventory' | 'material', string];
                  try {
                    const res = await api.sendGift(myAcademyId, visited.hostPlayer.academy_id, itemType, itemCode, giftMsg);
                    playSuccess();
                    setFeedback(res.message);
                    setGiftOpen(false);
                    await onRefreshMyState();
                  } catch (e) {
                    setError(e instanceof Error ? e.message : '送禮失敗');
                  }
                }}
                className="py-1 rounded bg-[#e06d53] text-white font-black disabled:opacity-40"
              >
                寄出禮物盒！
              </button>
            </div>
          )}

          <div className="bg-[#d9e4be] border border-[#203018] rounded p-1.5 flex-1 overflow-y-auto">
            <div className="text-[10px] font-black mb-1">📝 對方訪客留言簿</div>
            {visited.guestbook.length === 0 ? (
              <div className="text-[10px] text-[#445a34]">暫時未有訪客留言</div>
            ) : (
              <div className="flex flex-col gap-1">
                {visited.guestbook.map((g) => (
                  <div key={g.id} className="text-[10px] border-b border-[#203018]/20 pb-0.5">
                    <span className="font-black">{g.visitor_nickname}：</span>
                    <span>{g.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-[#d9e4be] border border-[#203018] rounded p-2 flex-1 overflow-y-auto">
          <div className="text-[11px] font-black mb-1.5">📖 我嘅訪客留言簿</div>
          {myGuestbook.length === 0 ? (
            <div className="text-[10px] font-bold text-[#445a34]">
              暫時未有鄰居嚟過，試下輸入朋友編號或者「隨機串門」啦！
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {myGuestbook.map((g) => (
                <div key={g.id} className="text-[10px] bg-[#e3ecd0] border border-[#203018]/40 rounded p-1.5">
                  <div className="font-black">{g.visitor_nickname} ({BREED_MAP[g.visitor_breed]?.shortName})</div>
                  <div>{g.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
