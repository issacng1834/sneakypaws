'use client';

import React, { useEffect, useRef, useState } from 'react';
import { playButtonBeep, playFail, playSuccess } from '@/lib/sound';

interface MiniGameProps {
  onFinish: (score: number) => void;
  onCancel: () => void;
}

// 1. 貓爪推杯落檯 (15s)
export const PushCupGame: React.FC<MiniGameProps> = ({ onFinish, onCancel }) => {
  const [cupX, setCupX] = useState(20);
  const [ownerLooking, setOwnerLooking] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const holdingRef = useRef(false);

  useEffect(() => {
    const t = window.setInterval(() => {
      setOwnerLooking((prev) => !prev);
    }, 1800);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => {
      if (holdingRef.current) {
        if (ownerLooking) {
          playFail();
          holdingRef.current = false;
          setCupX(20);
        } else {
          setCupX((x) => {
            const next = x + 12;
            if (next >= 88) {
              playSuccess();
              setScore((s) => s + 3);
              return 20;
            }
            return next;
          });
        }
      }
    }, 120);
    return () => window.clearInterval(t);
  }, [ownerLooking]);

  useEffect(() => {
    if (timeLeft <= 0) {
      onFinish(score);
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [timeLeft, score, onFinish]);

  return (
    <div className="flex flex-col justify-between h-full gap-2 py-1">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1 text-xs font-black">
        <span>🥛 貓爪推杯落檯</span>
        <span>{timeLeft}s | {score}分</span>
      </div>

      <div className="flex-1 bg-[#d9e4be] border-2 border-[#203018] rounded p-3 flex flex-col justify-between relative">
        <div className="text-center text-xs font-black">
          {ownerLooking ? '👀 鏟屎官望住你！快鬆手！' : '🙈 鏟屎官背對住！長按推杯！'}
        </div>

        <div className="relative h-14 border-b-4 border-[#203018] mx-4">
          <div
            className="absolute bottom-0 text-2xl transition-all"
            style={{ left: `${cupX}%` }}
          >
            🥛
          </div>
          <div className="absolute right-0 bottom-0 text-[10px] font-black text-red-700">
            檯邊
          </div>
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
          onPointerDown={() => {
            holdingRef.current = true;
          }}
          onPointerUp={() => {
            holdingRef.current = false;
          }}
          onPointerLeave={() => {
            holdingRef.current = false;
          }}
          className="flex-1 py-2 rounded bg-[#203018] text-[#c7d3a8] text-xs font-black active:scale-95 select-none"
        >
          🐾 長按偷推水杯！
        </button>
      </div>
    </div>
  );
};

// 2. 極速拍走浮毛 (10s)
export const SwatFurGame: React.FC<MiniGameProps> = ({ onFinish, onCancel }) => {
  const [targets, setTargets] = useState<Array<{ id: number; x: number; y: number; icon: string }>>([]);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(10);

  useEffect(() => {
    const spawn = window.setInterval(() => {
      setTargets((prev) => [
        ...prev.slice(-5),
        {
          id: Date.now() + Math.random(),
          x: 10 + Math.random() * 75,
          y: 12 + Math.random() * 70,
          icon: Math.random() > 0.4 ? '💨' : '🔴',
        },
      ]);
    }, 550);
    return () => window.clearInterval(spawn);
  }, []);

  useEffect(() => {
    if (timeLeft <= 0) {
      onFinish(score);
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [timeLeft, score, onFinish]);

  return (
    <div className="flex flex-col justify-between h-full gap-2 py-1">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1 text-xs font-black">
        <span>💨 極速拍走浮毛</span>
        <span>{timeLeft}s | 拍中 {score}</span>
      </div>

      <div className="relative flex-1 min-h-[220px] bg-[#d9e4be] border-2 border-[#203018] rounded overflow-hidden">
        {targets.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              playSuccess();
              setScore((s) => s + 1);
              setTargets((prev) => prev.filter((item) => item.id !== t.id));
            }}
            style={{ left: `${t.x}%`, top: `${t.y}%` }}
            className="absolute text-xl active:scale-125 transition-transform"
          >
            {t.icon}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => {
          playButtonBeep();
          onCancel();
        }}
        className="w-full py-1.5 rounded bg-[#b5c493] border-2 border-[#203018] text-xs font-black"
      >
        提早結束
      </button>
    </div>
  );
};

// 3. 發夢跑酷小遊戲 (15s)
export const DreamRunnerGame: React.FC<MiniGameProps> = ({ onFinish, onCancel }) => {
  const [jumping, setJumping] = useState(false);
  const [obsX, setObsX] = useState(95);
  const [fishX, setFishX] = useState(60);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const jumpRef = useRef(false);
  jumpRef.current = jumping;

  useEffect(() => {
    const loop = window.setInterval(() => {
      setObsX((x) => {
        const next = x - 6;
        if (next >= 12 && next <= 22 && !jumpRef.current) {
          playFail();
          return 95;
        }
        return next < -5 ? 95 : next;
      });
      setFishX((fx) => {
        const next = fx - 5;
        if (next >= 12 && next <= 24 && jumpRef.current) {
          playSuccess();
          setScore((s) => s + 2);
          return 95;
        }
        return next < -5 ? 95 : next;
      });
    }, 85);
    return () => window.clearInterval(loop);
  }, []);

  useEffect(() => {
    if (timeLeft <= 0) {
      onFinish(score);
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [timeLeft, score, onFinish]);

  const triggerJump = () => {
    if (jumping) return;
    playButtonBeep();
    setJumping(true);
    window.setTimeout(() => setJumping(false), 550);
  };

  return (
    <div className="flex flex-col justify-between h-full gap-2 py-1">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1 text-xs font-black">
        <span>🌙 發夢跑酷食魚乾</span>
        <span>{timeLeft}s | {score}分</span>
      </div>

      <div className="relative flex-1 min-h-[200px] bg-[#2a3822] text-[#c7d3a8] border-2 border-[#203018] rounded p-3 overflow-hidden">
        <div className="text-[10px] font-bold">跳起食高處🐟魚乾，避開地面🥒青瓜！</div>
        <div className="absolute bottom-4 left-0 right-0 h-0.5 bg-[#c7d3a8]/60" />

        {/* Cat */}
        <div
          className={`absolute left-[16%] text-2xl transition-all duration-150 ${
            jumping ? 'bottom-16' : 'bottom-4'
          }`}
        >
          🐱
        </div>

        {/* Fish */}
        <div className="absolute bottom-16 text-lg" style={{ left: `${fishX}%` }}>
          🐟
        </div>

        {/* Obstacle */}
        <div className="absolute bottom-4 text-lg" style={{ left: `${obsX}%` }}>
          🥒
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onCancel()}
          className="px-3 py-2 rounded bg-[#b5c493] border-2 border-[#203018] text-xs font-black"
        >
          醒嚟
        </button>
        <button
          type="button"
          onClick={triggerJump}
          className="flex-1 py-2 rounded bg-[#203018] text-[#c7d3a8] text-xs font-black active:scale-95"
        >
          ⬆ 跳起食魚乾！
        </button>
      </div>
    </div>
  );
};
