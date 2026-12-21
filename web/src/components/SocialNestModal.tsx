'use client';

import React, { useState } from 'react';
import { FURNITURE_CATALOG } from '@/lib/catalog';
import type { CatBreed, CatState, FurnitureItem, GameStatePayload, SharedNest, UserState } from '@/lib/types';
import { apiClient } from '@/utils/apiClient';
import { RoomCanvas2D, type CanvasFurnitureNode } from './RoomCanvas2D';

interface SocialNestModalProps {
  user: UserState;
  cat: CatState;
  furniture: FurnitureItem[];
  sharedNest: SharedNest | null;
  hkDate: string;
  onClose: () => void;
  onStateUpdated: (state: GameStatePayload, msg: string) => void;
}

export const SocialNestModal: React.FC<SocialNestModalProps> = ({
  user,
  cat,
  furniture,
  sharedNest,
  hkDate,
  onClose,
  onStateUpdated,
}) => {
  const [tab, setTab] = useState<'visit' | 'nest'>('visit');
  const [friendCode, setFriendCode] = useState('');
  const [visited, setVisited] = useState<{
    host: { id: string; nickname: string; invite_code: string; glow_frame: number };
    cat: { name: string; breed: CatBreed; accessory_id: string | null; status: string } | null;
    placedFurniture: CanvasFurnitureNode[];
  } | null>(null);
  const [pairInput, setPairInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const nestLayout: Array<{ item_code: string; pos_x: number; pos_y: number; layer_z: number; owner_id: string }> = (() => {
    if (!sharedNest) return [];
    try {
      return JSON.parse(sharedNest.room_layout_json || '[]');
    } catch {
      return [];
    }
  })();

  const handleVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await apiClient.visitSocialRoom(friendCode.trim());
      setVisited(res);
    } catch (error) {
      setErr(error instanceof Error ? error.message : '探訪失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleAddFurnitureToNest = async (item: FurnitureItem) => {
    if (!sharedNest || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const exists = nestLayout.some((n) => n.item_code === item.item_code && n.owner_id === user.id);
      const next = exists
        ? nestLayout.filter((n) => !(n.item_code === item.item_code && n.owner_id === user.id))
        : [
            ...nestLayout,
            {
              item_code: item.item_code,
              pos_x: item.pos_x,
              pos_y: item.pos_y,
              layer_z: item.layer_z,
              owner_id: user.id,
            },
          ];
      const res = await apiClient.saveNestLayout(user.id, next);
      onStateUpdated(res.state, res.toast);
    } catch (error) {
      setErr(error instanceof Error ? error.message : '同步佈置失敗');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-lg glass-sheet rounded-3xl p-4 max-h-[90dvh] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-[#3b332d]">💕 好友串門・雙人合養小窩</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-full bg-[#e87a64] text-white text-xs font-black"
          >
            關閉
          </button>
        </div>

        <div className="flex gap-1.5 bg-white/60 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setTab('visit')}
            className={`flex-1 py-1.5 rounded-xl text-xs font-black ${
              tab === 'visit' ? 'bg-[#3b332d] text-white' : 'text-[#6b5d52]'
            }`}
          >
            🚪 好友房間點讚
          </button>
          <button
            type="button"
            onClick={() => setTab('nest')}
            className={`flex-1 py-1.5 rounded-xl text-xs font-black ${
              tab === 'nest' ? 'bg-[#3b332d] text-white' : 'text-[#6b5d52]'
            }`}
          >
            🏡 情侶／閨蜜合養小窩
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {tab === 'visit' && (
            <>
              <form onSubmit={handleVisit} className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="輸入好友 6 位數邀請碼"
                  value={friendCode}
                  onChange={(e) => setFriendCode(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-white/90 border border-[#e3d7cb] text-xs font-mono font-bold"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-[#3b332d] text-white text-xs font-black"
                >
                  拜訪
                </button>
              </form>

              {visited && (
                <div className="rounded-2xl bg-white/90 border border-[#e7dcd0] overflow-hidden">
                  <div className="h-52 w-full">
                    <RoomCanvas2D
                      miniPreview
                      glowFrame={visited.host.glow_frame === 1}
                      cat={
                        visited.cat
                          ? {
                              name: visited.cat.name,
                              breed: visited.cat.breed,
                              accessory_id: visited.cat.accessory_id,
                              status: 'idle',
                              health: 90,
                            }
                          : null
                      }
                      placedFurniture={visited.placedFurniture}
                    />
                  </div>
                  <div className="p-3 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-black text-[#3b332d]">
                        {visited.host.nickname} (#{visited.host.invite_code})
                      </div>
                      <div className="text-[11px] font-bold text-[#7c6d62]">
                        主子：{visited.cat?.name || '未領養'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || user.daily_like_date === hkDate}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const res = await apiClient.likeSocialRoom(user.id, visited.host.invite_code);
                          onStateUpdated(res.state, res.toast);
                        } catch (error) {
                          setErr(error instanceof Error ? error.message : '點讚失敗');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#e87a64] text-white text-xs font-black disabled:opacity-50"
                    >
                      {user.daily_like_date === hkDate ? '✅ 今日已讚' : '❤️ 點讚領雙向獎勵'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'nest' && (
            <>
              {!sharedNest ? (
                <div className="space-y-3 p-3.5 rounded-2xl bg-white/85">
                  <div className="text-xs font-bold text-[#6b5d52]">
                    與一位好友綁定共用雙人客廳，兩隻 2D 貓咪會並排訓覺同互相舔毛，累積親密愛心仲會解鎖雙人限定家具！
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const res = await apiClient.createNest(user.id);
                        onStateUpdated(res.state, res.toast || `配對碼：${res.pair_code}`);
                      } catch (error) {
                        setErr(error instanceof Error ? error.message : '建立失敗');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#e87a64] text-white text-xs font-black"
                  >
                    ✨ 建立我嘅雙人小窩（生成 6 位配對碼）
                  </button>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="輸入好友 6 位配對碼"
                      value={pairInput}
                      onChange={(e) => setPairInput(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#e3d7cb] text-xs font-mono font-bold"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const res = await apiClient.joinNest(user.id, pairInput.trim());
                          onStateUpdated(res.state, res.toast);
                        } catch (error) {
                          setErr(error instanceof Error ? error.message : '加入失敗');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-[#3b332d] text-white text-xs font-black"
                    >
                      加入
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 rounded-2xl bg-white/85 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-black text-[#3b332d]">
                        配對碼：<span className="font-mono text-[#e87a64]">{sharedNest.pair_code}</span>
                        {sharedNest.partner ? `・拍檔：${sharedNest.partner.nickname}` : '・等待拍檔加入中'}
                      </div>
                      <div className="text-[11px] font-bold text-[#7c6d62]">
                        💕 親密愛心值：{sharedNest.intimacy_points}（達 30 / 100 解鎖雙人限定家具）
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const res = await apiClient.careNest(user.id);
                          onStateUpdated(res.state, res.toast);
                        } catch (error) {
                          setErr(error instanceof Error ? error.message : '照料失敗');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-pink-500 text-white text-xs font-black"
                    >
                      💕 今日愛心照料
                    </button>
                  </div>

                  <div className="h-52 rounded-2xl overflow-hidden border border-[#e7dcd0]">
                    <RoomCanvas2D
                      miniPreview
                      cat={{
                        name: cat.name,
                        breed: cat.breed,
                        accessory_id: cat.accessory_id,
                        status: 'sleeping',
                        health: cat.health,
                      }}
                      partnerCat={
                        sharedNest.partner?.cat
                          ? {
                              name: sharedNest.partner.cat.name,
                              breed: sharedNest.partner.cat.breed,
                              accessory_id: sharedNest.partner.cat.accessory_id,
                              status: 'sleeping',
                              health: 90,
                            }
                          : null
                      }
                      placedFurniture={nestLayout}
                    />
                  </div>

                  <div className="text-xs font-black text-[#3b332d]">點擊放入／移走共用客廳家具：</div>
                  <div className="flex flex-wrap gap-1.5">
                    {furniture.map((f) => {
                      const inNest = nestLayout.some((n) => n.item_code === f.item_code && n.owner_id === user.id);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          disabled={busy}
                          onClick={() => handleAddFurnitureToNest(f)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-black ${
                            inNest ? 'bg-pink-500 text-white' : 'bg-white/80 text-[#3b332d]'
                          }`}
                        >
                          {FURNITURE_CATALOG[f.item_code]?.nameZh || f.item_code} {inNest ? '✓' : '+'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {err && <div className="text-xs font-black text-red-600 text-center">{err}</div>}
        </div>
      </div>
    </div>
  );
};
