'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { CatBreed, ContestEntry, GameStatePayload, UserState } from '@/lib/types';
import { apiClient } from '@/utils/apiClient';
import { RoomCanvas2D, type CanvasFurnitureNode } from './RoomCanvas2D';

interface ContestDuelModalProps {
  user: UserState;
  contestInfo: GameStatePayload['contestInfo'];
  onClose: () => void;
  onStateUpdated: (state: GameStatePayload, msg: string) => void;
}

interface ParsedSnapshot {
  nickname: string;
  catName: string;
  breed: CatBreed;
  accessory_id?: string | null;
  placedFurniture: CanvasFurnitureNode[];
}

function parseSnapshot(json: string): ParsedSnapshot {
  try {
    return JSON.parse(json) as ParsedSnapshot;
  } catch {
    return { nickname: '貓奴', catName: '小貓', breed: 'british_shorthair', placedFurniture: [] };
  }
}

export const ContestDuelModal: React.FC<ContestDuelModalProps> = ({
  user,
  contestInfo,
  onClose,
  onStateUpdated,
}) => {
  const [tab, setTab] = useState<'vote' | 'rank'>('vote');
  const [pair, setPair] = useState<[ContestEntry, ContestEntry] | null>(null);
  const [leaderboard, setLeaderboard] = useState<ContestEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const loadContest = useCallback(async () => {
    try {
      const data = await apiClient.getContestCurrent(user.id);
      setPair(data.pair);
      setLeaderboard(data.leaderboard);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '載入選美失敗');
    }
  }, [user.id]);

  useEffect(() => {
    void loadContest();
  }, [loadContest]);

  const handleVote = async (winnerId: number) => {
    if (!pair || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await apiClient.voteContest(user.id, pair[0].id, pair[1].id, winnerId);
      onStateUpdated(res.state, res.toast);
      await loadContest();
    } catch (e) {
      setErr(e instanceof Error ? e.message : '投票失敗');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-xl glass-sheet rounded-3xl p-4 max-h-[90dvh] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-[#3b332d]">🏆 每週裝修選美：{contestInfo.theme.nameZh}</h2>
            <p className="text-[11px] font-bold text-[#7c6d62]">
              {contestInfo.theme.descZh}・今日已投 {contestInfo.dailyVotesCount} 票（每 5 票送 1 張盲盒券）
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

        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('vote')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black ${
                tab === 'vote' ? 'bg-[#3b332d] text-white' : 'bg-white/75 text-[#594b41]'
              }`}
            >
              ⚖️ 二選一投票
            </button>
            <button
              type="button"
              onClick={() => setTab('rank')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black ${
                tab === 'rank' ? 'bg-[#3b332d] text-white' : 'bg-white/75 text-[#594b41]'
              }`}
            >
              ✨ 頭 10 名展示牆
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const res = await apiClient.submitContest(user.id);
                onStateUpdated(res.state, res.toast);
                await loadContest();
              } catch (e) {
                setErr(e instanceof Error ? e.message : '投稿失敗');
              } finally {
                setBusy(false);
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-[#e87a64] text-white text-xs font-black"
          >
            {contestInfo.hasSubmitted ? '🔄 更新我嘅房間快照' : '📸 一鍵投稿我嘅房間'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2">
          {tab === 'vote' && (
            <>
              {!pair ? (
                <div className="p-6 rounded-2xl bg-white/80 text-center text-xs font-bold text-[#7c6d62]">
                  本週所有對決都已經投完票啦！等更多鏟屎官投稿新房間啦～
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {pair.map((entry) => {
                    const snap = parseSnapshot(entry.room_snapshot_json);
                    return (
                      <div
                        key={entry.id}
                        className="rounded-2xl bg-white/90 border border-[#e7dcd0] overflow-hidden flex flex-col"
                      >
                        <div className="h-44 w-full">
                          <RoomCanvas2D
                            miniPreview
                            cat={{
                              name: snap.catName,
                              breed: snap.breed,
                              accessory_id: snap.accessory_id || null,
                              status: 'idle',
                              health: 90,
                            }}
                            placedFurniture={snap.placedFurniture}
                          />
                        </div>
                        <div className="p-2.5 flex flex-col gap-1.5">
                          <div className="text-xs font-black text-[#3b332d] truncate">
                            {snap.nickname}・{snap.catName}
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleVote(entry.id)}
                            className="w-full py-2 rounded-xl bg-[#e87a64] text-white text-xs font-black"
                          >
                            ❤️ 投呢間！
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'rank' && (
            <div className="space-y-2">
              {leaderboard.map((entry, idx) => {
                const snap = parseSnapshot(entry.room_snapshot_json);
                return (
                  <div
                    key={entry.id}
                    className="p-3 rounded-2xl bg-white/85 flex items-center justify-between border border-[#e7dcd0]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center text-xs font-black">
                        #{idx + 1}
                      </span>
                      <div>
                        <div className="text-xs font-black text-[#3b332d]">
                          {snap.nickname}（{snap.catName}）
                        </div>
                        <div className="text-[10px] font-bold text-[#7c6d62]">
                          ✨ 發光房間相框得主
                        </div>
                      </div>
                    </div>
                    <div className="text-xs font-black text-[#e87a64]">❤️ {entry.votes_count} 票</div>
                  </div>
                );
              })}
            </div>
          )}
          {err && <div className="text-xs font-black text-red-600 text-center">{err}</div>}
        </div>
      </div>
    </div>
  );
};
