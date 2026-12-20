'use client';

import React, { useRef, useState } from 'react';
import { APP_VERSION } from '@/config/version';
import { playButtonBeep } from '@/lib/sound';

export type ActiveTab = 'room' | 'homework' | 'expedition' | 'visit' | 'park' | 'social';

interface HandheldShellProps {
  children: React.ReactNode;
  activeTab: ActiveTab;
  onChangeTab?: (tab: ActiveTab) => void;
  showTabs: boolean;
  onButtonA?: () => void;
  onButtonB?: () => void;
  isPollingPaused?: boolean;
  isCloud?: boolean;
  onOpenAdmin?: () => void;
}

export const HandheldShell: React.FC<HandheldShellProps> = ({
  children,
  activeTab,
  onChangeTab,
  showTabs,
  onButtonA,
  onButtonB,
  isPollingPaused,
  isCloud,
  onOpenAdmin,
}) => {
  const [tapCount, setTapCount] = useState(0);
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  const handleVersionTap = () => {
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
    }
    const next = tapCount + 1;
    if (next >= 5) {
      playButtonBeep();
      setTapCount(0);
      setShowAdminMenu(true);
      return;
    }
    setTapCount(next);
    resetTimerRef.current = window.setTimeout(() => {
      setTapCount(0);
    }, 2000);
  };
  const tabs: Array<{ id: ActiveTab; label: string }> = [
    { id: 'room', label: '屋企' },
    { id: 'homework', label: '功課' },
    { id: 'expedition', label: '探險' },
    { id: 'visit', label: '串門' },
    { id: 'park', label: '公園' },
    { id: 'social', label: '動態' },
  ];

  const cycleTab = (dir: -1 | 1) => {
    if (!onChangeTab || !showTabs) return;
    playButtonBeep();
    const idx = tabs.findIndex((t) => t.id === activeTab);
    const nextIdx = (idx + dir + tabs.length) % tabs.length;
    onChangeTab(tabs[nextIdx].id);
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-2 sm:p-4 bg-[#22201d]">
      {/* Console Casing */}
      <div className="w-full max-w-[440px] rounded-[28px] bg-[#f3ebd8] border-4 border-[#3a342c] shadow-[0_12px_0_#1a1714] p-3 sm:p-4 flex flex-col gap-3">
        {/* Top Bezel Header */}
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full border border-[#3a342c] ${
                isPollingPaused ? 'bg-amber-400' : 'bg-emerald-500 animate-pulse'
              }`}
              title={isPollingPaused ? '省電暫停同步中' : '雲端實時同步中'}
            />
            <span className="text-xs font-black tracking-wider text-[#3a342c]">
              SNEAKYPAWS COLOR
            </span>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#dfd3ba] border border-[#3a342c] text-[#3a342c]">
            {isCloud ? '☁️ 雲端同步' : '💾 本機試玩'}
          </span>
        </div>

        {/* LCD Bezel */}
        <div className="rounded-2xl bg-[#4b4741] border-4 border-[#3a342c] p-2.5 sm:p-3">
          {/* Olive/Sage Pixel LCD Screen */}
          <div className="rounded-lg bg-[#c7d3a8] lcd-grid border-2 border-[#203018] min-h-[450px] max-h-[540px] overflow-y-auto p-2.5 flex flex-col justify-between relative">
            {children}
          </div>
        </div>

        {/* Tab Bar (Menu Strip) */}
        {showTabs && onChangeTab && (
          <div className="grid grid-cols-6 gap-1 px-0.5">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playButtonBeep();
                    onChangeTab(t.id);
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-black border-2 border-[#3a342c] transition-transform active:translate-y-0.5 ${
                    active
                      ? 'bg-[#e06d53] text-white shadow-[0_2px_0_#3a342c]'
                      : 'bg-[#e7dcc5] text-[#3a342c] hover:bg-[#ddd0b4]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Physical Controls: D-Pad + A/B Buttons */}
        <div className="flex items-center justify-between px-3 pt-1 pb-2">
          {/* D-Pad */}
          <div className="relative w-24 h-24 flex items-center justify-center select-none">
            <div className="w-7 h-20 bg-[#3a342c] rounded-md shadow-inner" />
            <div className="w-20 h-7 bg-[#3a342c] rounded-md absolute shadow-inner" />
            <button
              type="button"
              aria-label="上一頁"
              onClick={() => cycleTab(-1)}
              className="absolute left-0 w-7 h-7 flex items-center justify-center text-[#f3ebd8] text-xs font-bold active:scale-90"
            >
              ◀
            </button>
            <button
              type="button"
              aria-label="下一頁"
              onClick={() => cycleTab(1)}
              className="absolute right-0 w-7 h-7 flex items-center justify-center text-[#f3ebd8] text-xs font-bold active:scale-90"
            >
              ▶
            </button>
            <div className="w-4 h-4 rounded-full bg-[#2a2520] absolute" />
          </div>

          {/* Center Brand */}
          <div className="text-center select-none">
            <div className="text-[11px] font-black tracking-widest text-[#3a342c]">
              SneakyPaws
            </div>
            <div className="text-[9px] font-bold text-[#6e6456]">鬼祟肉球</div>
          </div>

          {/* B & A Buttons */}
          <div className="flex items-center gap-3 select-none">
            <div className="flex flex-col items-center gap-1 mt-3">
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  onButtonB?.();
                }}
                className="w-11 h-11 rounded-full bg-[#c94a58] border-2 border-[#3a342c] shadow-[0_3px_0_#3a342c] active:translate-y-0.5 active:shadow-none text-white font-black text-sm"
              >
                B
              </button>
              <span className="text-[10px] font-black text-[#3a342c]">返回</span>
            </div>
            <div className="flex flex-col items-center gap-1 -mt-2">
              <button
                type="button"
                onClick={() => {
                  playButtonBeep();
                  onButtonA?.();
                }}
                className="w-11 h-11 rounded-full bg-[#c94a58] border-2 border-[#3a342c] shadow-[0_3px_0_#3a342c] active:translate-y-0.5 active:shadow-none text-white font-black text-sm"
              >
                A
              </button>
              <span className="text-[10px] font-black text-[#3a342c]">確定</span>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Footer with Hidden 5-Tap Admin Trigger */}
      <footer className="mt-2.5 flex flex-col items-center justify-center gap-1.5 text-[11px] font-bold text-[#9c9282]">
        <span
          onClick={handleVersionTap}
          className="select-none cursor-pointer hover:text-[#f3ebd8] transition-colors"
        >
          SneakyPaws {APP_VERSION}
        </span>

        {showAdminMenu && (
          <div className="flex items-center gap-2 bg-[#3a342c] border border-[#9c9282]/40 rounded-lg px-2.5 py-1 text-[10px]">
            <button
              type="button"
              onClick={() => {
                playButtonBeep();
                onOpenAdmin?.();
              }}
              className="px-2 py-0.5 rounded bg-[#e06d53] text-white font-black"
            >
              🔐 切換系統鎖定
            </button>
            <button
              type="button"
              onClick={() => {
                playButtonBeep();
                setShowAdminMenu(false);
                setTapCount(0);
              }}
              className="px-2 py-0.5 rounded bg-[#4b4741] text-[#f3ebd8] font-black"
            >
              收起選單
            </button>
          </div>
        )}
      </footer>
    </div>
  );
};
