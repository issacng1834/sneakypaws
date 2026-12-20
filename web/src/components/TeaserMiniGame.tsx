'use client';

import React, { useEffect, useRef, useState } from 'react';
import { playButtonBeep, playFail, playSuccess } from '@/lib/sound';
import type { Cat } from '@/lib/types';
import { PixelCatSvg } from './PixelCatSvg';

interface TeaserMiniGameProps {
  cat: Cat;
  onFinish: (score: number) => void;
  onCancel: () => void;
}

export const TeaserMiniGame: React.FC<TeaserMiniGameProps> = ({ cat, onFinish, onCancel }) => {
  const [pos, setPos] = useState(50);
  const [hits, setHits] = useState(0);
  const [timeLeft, setTimeLeft] = useState(10);
  const dirRef = useRef(1);

  useEffect(() => {
    const moveTimer = window.setInterval(() => {
      setPos((p) => {
        let next = p + dirRef.current * 7;
        if (next >= 92) {
          next = 92;
          dirRef.current = -1;
        } else if (next <= 8) {
          next = 8;
          dirRef.current = 1;
        }
        return next;
      });
    }, 55);
    return () => window.clearInterval(moveTimer);
  }, []);

  useEffect(() => {
    if (timeLeft <= 0) {
      onFinish(hits);
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [timeLeft, hits, onFinish]);

  const handlePounce = () => {
    // Sweet spot: 36% - 64%
    if (pos >= 35 && pos <= 65) {
      playSuccess();
      setHits((h) => h + 1);
    } else {
      playFail();
    }
  };

  return (
    <div className="flex flex-col justify-between h-full gap-2 py-1">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1">
        <span className="text-xs font-black">🪶 逗貓棒撲撲樂</span>
        <span className="text-xs font-black">剩餘 {timeLeft}s | 命中 {hits}</span>
      </div>

      <div className="flex flex-col items-center justify-center flex-1 gap-3">
        <PixelCatSvg
          breed={cat.breed}
          variant={cat.variant}
          stage={cat.stage}
          adultForm={cat.adult_form}
          expression="happy"
          size={84}
          waddle
        />

        {/* Timing bar */}
        <div className="w-full px-2">
          <div className="relative h-6 bg-[#d9e4be] border-2 border-[#203018] rounded overflow-hidden">
            {/* Sweet spot */}
            <div className="absolute top-0 bottom-0 left-[35%] w-[30%] bg-[#9ead7b] border-x border-[#203018]" />
            {/* Moving feather */}
            <div
              className="absolute top-0.5 bottom-0.5 w-4 -ml-2 flex items-center justify-center text-sm"
              style={{ left: `${pos}%` }}
            >
              🪶
            </div>
          </div>
          <p className="text-[10px] font-bold text-center mt-1">
            趁逗貓棒飛入中間深色區即刻按「撲過去！」
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            playButtonBeep();
            onCancel();
          }}
          className="px-3 py-2 rounded bg-[#b5c493] border-2 border-[#203018] text-xs font-black"
        >
          結束
        </button>
        <button
          type="button"
          onClick={handlePounce}
          className="flex-1 py-2 rounded bg-[#203018] text-[#c7d3a8] text-xs font-black active:scale-95"
        >
          🐾 撲過去！
        </button>
      </div>
    </div>
  );
};
