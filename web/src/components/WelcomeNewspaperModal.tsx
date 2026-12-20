'use client';

import React from 'react';
import { playButtonBeep } from '@/lib/sound';
import type { NewspaperHeadline } from '@/lib/types';

interface WelcomeNewspaperModalProps {
  headlines: NewspaperHeadline[];
  onCounterAttack?: (targetId: string) => void;
  onClose: () => void;
}

export const WelcomeNewspaperModal: React.FC<WelcomeNewspaperModalProps> = ({
  headlines,
  onCounterAttack,
  onClose,
}) => {
  return (
    <div className="absolute inset-0 z-40 bg-[#f3ebd8] text-[#203018] p-3 flex flex-col justify-between border-4 border-[#203018]">
      <div>
        <div className="border-y-4 border-[#203018] py-1 text-center">
          <div className="text-base font-black tracking-widest">📰 喵星頭條號外</div>
          <div className="text-[9px] font-bold">離線期間街坊八卦日報・港九新界實時速遞</div>
        </div>

        <div className="mt-2.5 flex flex-col gap-2 max-h-[300px] overflow-y-auto">
          {headlines.map((h, i) => (
            <div key={i} className="bg-[#e7dcc5] border-2 border-[#203018] rounded p-2 text-[11px]">
              <div className="font-black text-[#c94a58]">{h.tag}</div>
              <div className="font-bold mt-0.5 leading-snug">{h.text}</div>
              {h.targetId && onCounterAttack && (
                <button
                  type="button"
                  onClick={() => {
                    playButtonBeep();
                    onCounterAttack(h.targetId!);
                  }}
                  className="mt-1.5 px-2 py-0.5 rounded bg-[#203018] text-[#f3ebd8] text-[10px] font-black"
                >
                  ⚡ 即刻去反擊整蠱！
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          playButtonBeep();
          onClose();
        }}
        className="w-full py-2 rounded bg-[#203018] text-[#f3ebd8] text-xs font-black"
      >
        收好報紙・返屋企睇貓！
      </button>
    </div>
  );
};
