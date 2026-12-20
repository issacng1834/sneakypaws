'use client';

import React, { useEffect, useRef, useState } from 'react';
import { BREED_MAP } from '@/lib/gameData';
import { playButtonBeep, playSuccess } from '@/lib/sound';
import type { Cat, Player } from '@/lib/types';

export type PosterTemplate = 'wanted' | 'meowgram' | 'flex';

interface ShareCardGeneratorProps {
  player: Player;
  cat: Cat;
  initialTemplate?: PosterTemplate;
  customText?: string;
  onClose: () => void;
}

export const ShareCardGenerator: React.FC<ShareCardGeneratorProps> = ({
  player,
  cat,
  initialTemplate = 'meowgram',
  customText,
  onClose,
}) => {
  const [template, setTemplate] = useState<PosterTemplate>(initialTemplate);
  const [ratio, setRatio] = useState<'9:16' | '1:1'>('9:16');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const breedName = BREED_MAP[cat.breed]?.shortName || cat.breed;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = 540;
    const h = ratio === '9:16' ? 960 : 540;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = template === 'wanted' ? '#f3ebd8' : template === 'flex' ? '#203018' : '#c7d3a8';
    ctx.fillRect(0, 0, w, h);

    // Border
    ctx.strokeStyle = template === 'flex' ? '#f7c833' : '#203018';
    ctx.lineWidth = 12;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Header banner
    ctx.fillStyle = template === 'wanted' ? '#c94a58' : template === 'flex' ? '#e06d53' : '#203018';
    ctx.fillRect(36, 40, w - 72, 68);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    const title =
      template === 'wanted'
        ? '🚨 貓屋通緝令 WANTED 🚨'
        : template === 'flex'
        ? '✨ 人品爆發炫耀卡 ✨'
        : '🐾 主子寸嘴金句卡';
    ctx.fillText(title, w / 2, 85);

    // Pixel Cat Silhouette Badge
    const centerY = ratio === '9:16' ? 320 : 215;
    ctx.fillStyle = template === 'flex' ? '#445a34' : '#d9e4be';
    ctx.fillRect(w / 2 - 95, centerY - 95, 190, 190);
    ctx.strokeStyle = '#203018';
    ctx.lineWidth = 6;
    ctx.strokeRect(w / 2 - 95, centerY - 95, 190, 190);

    // Simple crisp pixel cat face inside Canvas
    ctx.fillStyle = cat.breed === 'orange_tabby' ? '#eb8838' : cat.breed === 'ragdoll' ? '#f7f1e3' : '#7f8f9e';
    ctx.fillRect(w / 2 - 55, centerY - 40, 110, 80);
    ctx.fillRect(w / 2 - 55, centerY - 68, 28, 28);
    ctx.fillRect(w / 2 + 27, centerY - 68, 28, 28);
    ctx.fillStyle = '#203018';
    ctx.fillRect(w / 2 - 30, centerY - 12, 14, 14);
    ctx.fillRect(w / 2 + 16, centerY - 12, 14, 14);
    ctx.fillStyle = '#e57d8a';
    ctx.fillRect(w / 2 - 8, centerY + 8, 16, 10);

    // Main Headline Text
    ctx.fillStyle = template === 'flex' ? '#f7c833' : '#203018';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`${cat.name}（${breedName}・${cat.mbti || 'INTJ'}）`, w / 2, centerY + 135);

    const bodyLine =
      customText ||
      (template === 'wanted'
        ? '罪狀：半夜潛入雪櫃偷食肉泥！'
        : template === 'flex'
        ? '人品大爆發！街角扭蛋＋煉金歐氣滿滿！'
        : '「奴才，今日嘅肉泥幾時上碟？」');

    ctx.fillStyle = template === 'flex' ? '#ffffff' : '#203018';
    ctx.font = 'bold 22px sans-serif';
    // Wrap text simply
    const maxChars = 18;
    const line1 = bodyLine.slice(0, maxChars);
    const line2 = bodyLine.slice(maxChars, maxChars * 2);
    ctx.fillText(line1, w / 2, centerY + 185);
    if (line2) ctx.fillText(line2, w / 2, centerY + 218);

    // Footer with Academy ID & URL
    ctx.fillStyle = template === 'flex' ? '#c7d3a8' : '#445a34';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`學園編號：#${player.academy_id}（來我房間串門！）`, w / 2, h - 85);
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('https://sneakypaws.vercel.app', w / 2, h - 50);
  }, [template, ratio, cat, player.academy_id, breedName, customText]);

  const handleShareOrDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    playSuccess();

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `SneakyPaws-${player.academy_id}.png`, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
        try {
          await nav.share({
            title: 'SneakyPaws 鬼祟肉球',
            text: `嚟我喵星屋企 (#${player.academy_id}) 串門啦！`,
            files: [file],
          });
          setStatusMsg('✅ 已開啟手機原生分享！');
          return;
        } catch {
          // fallback to download
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SneakyPaws-${template}-${player.academy_id}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusMsg('📥 已下載 PNG 海報！');
    }, 'image/png');
  };

  return (
    <div className="absolute inset-0 z-40 bg-[#c7d3a8] p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1">
        <span className="text-xs font-black">🖼️ 港式曬命海報生成器</span>
        <button type="button" onClick={onClose} className="px-2 py-0.5 rounded bg-[#203018] text-white text-[10px] font-black">
          關閉
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 text-[10px] font-black">
        {[
          { id: 'wanted', label: '🚨 通緝令' },
          { id: 'meowgram', label: '💬 金句卡' },
          { id: 'flex', label: '✨ 炫耀卡' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              playButtonBeep();
              setTemplate(t.id as PosterTemplate);
            }}
            className={`py-1 rounded border border-[#203018] ${
              template === t.id ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex gap-1 text-[10px] font-black">
        <button
          type="button"
          onClick={() => setRatio('9:16')}
          className={`flex-1 py-0.5 rounded border border-[#203018] ${ratio === '9:16' ? 'bg-[#e06d53] text-white' : 'bg-[#d9e4be]'}`}
        >
          9:16 (IG Story / Threads)
        </button>
        <button
          type="button"
          onClick={() => setRatio('1:1')}
          className={`flex-1 py-0.5 rounded border border-[#203018] ${ratio === '1:1' ? 'bg-[#e06d53] text-white' : 'bg-[#d9e4be]'}`}
        >
          1:1 (正方海報)
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center bg-[#445a34]/20 rounded border border-[#203018] overflow-hidden p-1">
        <canvas ref={canvasRef} className="max-h-full max-w-full object-contain rounded shadow" />
      </div>

      {statusMsg && <div className="text-[10px] font-black text-center text-[#203018]">{statusMsg}</div>}

      <button
        type="button"
        onClick={handleShareOrDownload}
        className="w-full py-2 rounded bg-[#203018] text-[#c7d3a8] text-xs font-black"
      >
        📤 一鍵分享／下載 PNG 海報
      </button>
    </div>
  );
};
