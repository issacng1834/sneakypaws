'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { BREED_MAP, PARK_FUNNY_PHRASES } from '@/lib/gameData';
import { playAlert, playButtonBeep, playFail, playSuccess } from '@/lib/sound';
import type { InventoryItem, MaterialItem, ParkCat, ParkDuel } from '@/lib/types';
import { FleaMarketPanel } from './FleaMarketPanel';
import { PixelCatSvg } from './PixelCatSvg';

interface CentralParkProps {
  myAcademyId: string;
  inventory: InventoryItem[];
  materials: MaterialItem[];
  onRefreshMyState: () => Promise<void>;
}

export const CentralPark: React.FC<CentralParkProps> = ({
  myAcademyId,
  inventory,
  materials,
  onRefreshMyState,
}) => {
  const [subTab, setSubTab] = useState<'park' | 'market'>('park');
  const [onlineCats, setOnlineCats] = useState<ParkCat[]>([]);
  const [duel, setDuel] = useState<ParkDuel | null>(null);
  const [serverTime, setServerTime] = useState<number>(Date.now());
  const [duelMsg, setDuelMsg] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(Date.now());

  const loadPark = useCallback(async () => {
    try {
      const res = await api.getPark(myAcademyId);
      setOnlineCats(res.onlineCats);
      setDuel(res.activeDuel);
      setServerTime(res.serverTime);
    } catch {
      // ignore transient poll error
    }
  }, [myAcademyId]);

  useEffect(() => {
    void loadPark();
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadPark();
      }
    }, 3500);
    return () => window.clearInterval(poll);
  }, [loadPark]);

  useEffect(() => {
    const tick = window.setInterval(() => setNowTick(Date.now()), 200);
    return () => window.clearInterval(tick);
  }, []);

  const isDuelReady =
    duel && duel.status === 'waiting' && nowTick >= duel.signal_at && nowTick <= duel.expires_at;
  const isDuelWaitingSignal = duel && duel.status === 'waiting' && nowTick < duel.signal_at;

  useEffect(() => {
    if (isDuelReady) {
      playAlert();
    }
  }, [isDuelReady]);

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1">
        <span className="text-xs font-black">🌳 中央公園 ({onlineCats.length}隻)</span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setSubTab('park');
            }}
            className={`px-2 py-0.5 rounded text-[10px] font-black border border-[#203018] ${
              subTab === 'park' ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
            }`}
          >
            散步對決
          </button>
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setSubTab('market');
            }}
            className={`px-2 py-0.5 rounded text-[10px] font-black border border-[#203018] ${
              subTab === 'market' ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
            }`}
          >
            黑市交易
          </button>
        </div>
      </div>

      {subTab === 'market' ? (
        <FleaMarketPanel
          academyId={myAcademyId}
          inventory={inventory}
          materials={materials}
          onRefreshState={onRefreshMyState}
        />
      ) : (
        <>

      {/* 5-second Fish-Snatch Duel Arena */}
      <div className="bg-[#d9e4be] border-2 border-[#203018] rounded p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black">🐟 5 秒搶魚乾對決</span>
          {!duel || duel.status === 'finished' || nowTick > duel.expires_at ? (
            <button
              type="button"
              onClick={async () => {
                playButtonBeep();
                setDuelMsg(null);
                const res = await api.startParkDuel(myAcademyId);
                setDuel(res.duel);
                setServerTime(res.serverTime);
              }}
              className="px-2 py-0.5 rounded bg-[#203018] text-[#c7d3a8] text-[10px] font-black"
            >
              發起對決
            </button>
          ) : null}
        </div>

        {duel && duel.status === 'waiting' && nowTick <= duel.expires_at && (
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await api.tapParkDuel(myAcademyId, duel.id);
                setDuel(res.duel);
                playSuccess();
                setDuelMsg(`🏆 ${res.duel.winner_nickname} 搶到魚乾！反應 ${res.duel.winner_reaction_ms}ms (+25🪙)`);
                await onRefreshMyState();
              } catch (e) {
                playFail();
                setDuelMsg(e instanceof Error ? e.message : '偷跑犯規！');
              }
            }}
            className={`w-full py-2 rounded border-2 border-[#203018] text-xs font-black transition-colors ${
              isDuelReady
                ? 'bg-[#e06d53] text-white animate-pulse'
                : 'bg-[#b5c493] text-[#203018]'
            }`}
          >
            {isDuelWaitingSignal ? '👀 準備好…等魚乾跌落嚟！' : '🐟 魚乾跌落嚟啦！快搶！'}
          </button>
        )}

        {duel && duel.status === 'finished' && (
          <div className="text-[10px] font-black text-[#203018]">
            🥇 上局勝出：{duel.winner_nickname} ({duel.winner_reaction_ms}ms)
          </div>
        )}
        {duelMsg && <div className="text-[10px] font-black text-[#e06d53]">{duelMsg}</div>}
      </div>

      {/* Strolling Online Cats */}
      <div className="flex-1 bg-[#b8c796] border-2 border-[#203018] rounded p-2 overflow-y-auto">
        {onlineCats.length === 0 ? (
          <div className="text-[11px] font-bold text-center py-8 text-[#445a34]">
            公園暫時靜悄悄，陣間再睇下～
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {onlineCats.map((c) => {
              const showPhrase =
                c.park_phrase && serverTime - c.park_phrase_at < 45_000;
              return (
                <div
                  key={c.academy_id}
                  className="bg-[#d9e4be]/90 border border-[#203018] rounded p-1.5 flex flex-col items-center relative"
                >
                  {showPhrase && (
                    <div className="w-full text-[9px] font-black bg-[#e3ecd0] border border-[#203018] rounded px-1 py-0.5 text-center mb-1 leading-tight">
                      「{c.park_phrase}」
                    </div>
                  )}
                  <PixelCatSvg
                    breed={c.breed}
                    variant={c.variant}
                    stage={c.stage}
                    adultForm={c.adult_form}
                    equippedItem={c.equipped_item}
                    activeEffect={c.active_effect}
                    size={54}
                    waddle
                  />
                  <div className="text-[10px] font-black mt-0.5 truncate max-w-full">
                    {c.cat_name}
                  </div>
                  <div className="text-[9px] font-bold text-[#445a34] truncate max-w-full">
                    {c.nickname}・{BREED_MAP[c.breed]?.shortName}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Preset Funny Phrases */}
      <div className="flex flex-col gap-1">
        <div className="text-[10px] font-black">💬 發送搞笑短語：</div>
        <div className="flex flex-wrap gap-1">
          {PARK_FUNNY_PHRASES.slice(0, 4).map((p) => (
            <button
              key={p}
              type="button"
              onClick={async () => {
                playButtonBeep();
                await api.sendParkPhrase(myAcademyId, p);
                await loadPark();
              }}
              className="px-1.5 py-0.5 rounded bg-[#d9e4be] border border-[#203018] text-[9px] font-black active:scale-95"
            >
              {p}
            </button>
          ))}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
