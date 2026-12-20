'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { BREED_MAP } from '@/lib/gameData';
import { playButtonBeep, playFail, playSuccess } from '@/lib/sound';
import type { Cat, Gang, GangMember, MeowgramPost, Player } from '@/lib/types';

interface SocialHubPanelProps {
  player: Player;
  cat: Cat;
  onRefreshState: () => Promise<void>;
}

export const SocialHubPanel: React.FC<SocialHubPanelProps> = ({
  player,
  cat,
  onRefreshState,
}) => {
  const [subTab, setSubTab] = useState<'meowgram' | 'gang'>('meowgram');
  const [posts, setPosts] = useState<MeowgramPost[]>([]);
  const [commentText, setCommentText] = useState<Record<number, string>>({});
  const [myGang, setMyGang] = useState<Gang | null>(null);
  const [members, setMembers] = useState<GangMember[]>([]);
  const [topGangs, setTopGangs] = useState<Gang[]>([]);
  const [gangName, setGangName] = useState('');
  const [gangCodeInput, setGangCodeInput] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    try {
      const res = await api.getMeowgram();
      setPosts(res.posts);
    } catch {
      // ignore
    }
  }, []);

  const loadGang = useCallback(async () => {
    try {
      const res = await api.getGang(player.academy_id);
      setMyGang(res.myGang);
      setMembers(res.members);
      setTopGangs(res.topGangs);
    } catch {
      // ignore
    }
  }, [player.academy_id]);

  useEffect(() => {
    if (subTab === 'meowgram') void loadFeed();
    else void loadGang();
  }, [subTab, loadFeed, loadGang]);

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1">
        <span className="text-xs font-black">
          📱 MeowGram ({cat.mbti || 'INTJ'}) & 🏴 幫派
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setSubTab('meowgram');
            }}
            className={`px-2 py-0.5 rounded text-[10px] font-black border border-[#203018] ${
              subTab === 'meowgram' ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
            }`}
          >
            動態牆
          </button>
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setSubTab('gang');
            }}
            className={`px-2 py-0.5 rounded text-[10px] font-black border border-[#203018] ${
              subTab === 'gang' ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
            }`}
          >
            街坊幫派
          </button>
        </div>
      </div>

      {msg && (
        <div className="text-[10px] font-black bg-[#203018] text-[#c7d3a8] rounded px-2 py-1">
          {msg}
        </div>
      )}

      {subTab === 'meowgram' ? (
        <div className="flex-1 overflow-y-auto flex flex-col gap-1.5">
          {posts.map((p) => {
            let comments: Array<{ nickname: string; text: string }> = [];
            try {
              comments = JSON.parse(p.comments_json || '[]');
            } catch {
              comments = [];
            }
            return (
              <div key={p.id} className="bg-[#d9e4be] border border-[#203018] rounded p-2 text-[10px]">
                <div className="flex items-center justify-between font-black">
                  <span>
                    {p.cat_name} ({BREED_MAP[p.breed]?.shortName})・{p.mbti}
                  </span>
                  <span className="text-[9px] text-[#445a34]">{p.nickname}</span>
                </div>
                <p className="mt-1 font-bold leading-snug">{p.content}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      playSuccess();
                      await api.likeMeowgram(p.id);
                      await loadFeed();
                    }}
                    className="px-2 py-0.5 rounded bg-[#e3ecd0] border border-[#203018] font-black"
                  >
                    ❤️ {p.likes_count}
                  </button>
                  <input
                    type="text"
                    placeholder="留句言…"
                    value={commentText[p.id] || ''}
                    onChange={(e) => setCommentText((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    className="flex-1 px-1.5 py-0.5 rounded bg-[#e3ecd0] border border-[#203018]"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const txt = (commentText[p.id] || '').trim();
                      if (!txt) return;
                      await api.commentMeowgram(p.id, player.nickname, txt);
                      setCommentText((prev) => ({ ...prev, [p.id]: '' }));
                      await loadFeed();
                    }}
                    className="px-2 py-0.5 rounded bg-[#203018] text-[#c7d3a8] font-black"
                  >
                    送出
                  </button>
                </div>
                {comments.length > 0 && (
                  <div className="mt-1 border-t border-[#203018]/20 pt-1 flex flex-col gap-0.5">
                    {comments.map((c, idx) => (
                      <div key={idx} className="text-[9px]">
                        <span className="font-black">{c.nickname}：</span>
                        {c.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto flex flex-col gap-2 text-[10px]">
          {myGang ? (
            <div className="bg-[#d9e4be] border-2 border-[#203018] rounded p-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black">🏴 {myGang.name} ({myGang.gang_code})</span>
                <span className="px-1.5 py-0.5 rounded bg-[#e06d53] text-white font-black text-[9px]">
                  {myGang.weekly_title}
                </span>
              </div>
              <div className="font-bold text-[#445a34]">
                總學分：{myGang.total_credits} | 基地金幣：{myGang.base_coins} | 基地場景：{myGang.unlocked_bg}
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await api.donateGang(player.academy_id, 30);
                    playSuccess();
                    setMsg(res.message);
                    await loadGang();
                    await onRefreshState();
                  } catch (e) {
                    playFail();
                    setMsg(e instanceof Error ? e.message : '捐獻失敗');
                  }
                }}
                className="py-1 rounded bg-[#203018] text-[#c7d3a8] font-black"
              >
                🪙 捐獻 30 金幣升級幫派基地
              </button>
              <div className="font-black mt-1">成員貢獻榜 ({members.length}/5)：</div>
              {members.map((m) => (
                <div key={m.academy_id} className="flex justify-between border-b border-[#203018]/20 pb-0.5">
                  <span>{m.nickname} (#{m.academy_id})</span>
                  <span>🪙{m.contributed_coins} | 🎓{m.contributed_credits}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-[#d9e4be] border border-[#203018] rounded p-2 flex flex-col gap-1.5">
              <div className="font-black">建立 5 人街坊貓幫派：</div>
              <div className="flex gap-1">
                <input
                  type="text"
                  placeholder="幫派名稱（如：旺角魚蛋幫）"
                  value={gangName}
                  onChange={(e) => setGangName(e.target.value)}
                  className="flex-1 px-2 py-1 rounded bg-[#e3ecd0] border border-[#203018]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await api.createGang(player.academy_id, gangName);
                      playSuccess();
                      setMsg(res.message);
                      await loadGang();
                    } catch (e) {
                      playFail();
                      setMsg(e instanceof Error ? e.message : '建立失敗');
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-[#203018] text-[#c7d3a8] font-black"
                >
                  建立
                </button>
              </div>
              <div className="font-black mt-1">或輸入幫派代碼加入：</div>
              <div className="flex gap-1">
                <input
                  type="text"
                  placeholder="代碼（如：G12345）"
                  value={gangCodeInput}
                  onChange={(e) => setGangCodeInput(e.target.value)}
                  className="flex-1 px-2 py-1 rounded bg-[#e3ecd0] border border-[#203018]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await api.joinGang(player.academy_id, gangCodeInput);
                      playSuccess();
                      setMsg(res.message);
                      await loadGang();
                    } catch (e) {
                      playFail();
                      setMsg(e instanceof Error ? e.message : '加入失敗');
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-[#e06d53] text-white font-black"
                >
                  加入
                </button>
              </div>
            </div>
          )}

          <div className="bg-[#d9e4be] border border-[#203018] rounded p-2">
            <div className="font-black mb-1">🏆 街坊幫派排行榜：</div>
            {topGangs.map((g, idx) => (
              <div key={g.gang_code} className="flex justify-between">
                <span>#{idx + 1} {g.name}</span>
                <span className="font-black">🎓{g.total_credits}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
