import type { ComicDiary, DiarySticker } from '@/lib/types';

function downloadOrShareBlob(blob: Blob, filename: string, title: string, text: string) {
  const file = new File([blob], filename, { type: 'image/png' });
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
    return navigator.share({ title, text, files: [file] }).catch(() => {
      triggerDownload(blob, filename);
    });
  }
  triggerDownload(blob, filename);
  return Promise.resolve();
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportRoomSharePng(
  roomCanvas: HTMLCanvasElement | null,
  catName: string,
  inviteCode: string
): Promise<void> {
  if (!roomCanvas) return;

  const out = document.createElement('canvas');
  out.width = 1080;
  out.height = 1350;
  const ctx = out.getContext('2d');
  if (!ctx) return;

  // Warm cream card background
  const grad = ctx.createLinearGradient(0, 0, 0, 1350);
  grad.addColorStop(0, '#fff7ec');
  grad.addColorStop(1, '#f4e3cf');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  // Header
  ctx.fillStyle = '#3b332d';
  ctx.font = 'bold 46px system-ui, -apple-system, sans-serif';
  ctx.fillText('🐾 SneakyPaws 鬼祟肉球', 64, 92);

  ctx.fillStyle = '#8b6f5c';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${catName} 嘅治癒小窩・快啲輸入邀請碼嚟探我！`, 64, 140);

  // Draw Room Canvas Snapshot inside rounded frame
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(56, 176, 968, 920, 42);
  ctx.clip();
  ctx.drawImage(roomCanvas, 56, 176, 968, 920);
  ctx.restore();

  ctx.strokeStyle = '#e6d3be';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(56, 176, 968, 920, 42);
  ctx.stroke();

  // Footer Invite Code Banner
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(56, 1132, 968, 154, 32);
  ctx.fill();

  ctx.fillStyle = '#3b332d';
  ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
  ctx.fillText('專屬房間邀請碼（點讚可領雙向魚乾）', 96, 1192);

  ctx.fillStyle = '#e87a64';
  ctx.font = 'bold 54px monospace';
  ctx.fillText(`#${inviteCode}`, 96, 1256);

  ctx.fillStyle = '#7c6d62';
  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('sneakypaws.vercel.app', 710, 1250);

  await new Promise<void>((resolve) => {
    out.toBlob((blob) => {
      if (blob) {
        void downloadOrShareBlob(
          blob,
          `SneakyPaws-${inviteCode}.png`,
          'SneakyPaws 鬼祟肉球',
          `嚟我嘅 SneakyPaws 貓咪小窩探險啦！邀請碼：#${inviteCode}`
        ).then(resolve);
      } else {
        resolve();
      }
    }, 'image/png');
  });
}

export async function exportComicDiary9x16Png(
  diary: ComicDiary,
  catName: string,
  inviteCode: string
): Promise<void> {
  const out = document.createElement('canvas');
  out.width = 1080;
  out.height = 1920;
  const ctx = out.getContext('2d');
  if (!ctx) return;

  // 9:16 Pastel comic background
  const bg = ctx.createLinearGradient(0, 0, 0, 1920);
  bg.addColorStop(0, '#fff4e4');
  bg.addColorStop(0.55, '#ffe8d8');
  bg.addColorStop(1, '#f7d9c4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);

  // Comic Header
  ctx.fillStyle = '#3b332d';
  ctx.font = 'bold 54px system-ui, -apple-system, sans-serif';
  ctx.fillText('📖 主子生活漫畫日記', 72, 130);

  ctx.fillStyle = '#9c7b65';
  ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
  const dateStr = new Date(diary.created_at).toLocaleDateString('zh-HK');
  ctx.fillText(`${catName}・${dateStr}`, 72, 184);

  // Comic Panel Frame
  ctx.fillStyle = '#fffdf9';
  ctx.beginPath();
  ctx.roundRect(64, 240, 952, 1060, 48);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#3b332d';
  ctx.stroke();

  // Illustration inside panel
  ctx.fillStyle = '#fdf0d5';
  ctx.beginPath();
  ctx.roundRect(98, 274, 884, 620, 32);
  ctx.fill();

  // Cute comic cat silhouette
  ctx.fillStyle = '#f4a261';
  ctx.beginPath();
  ctx.arc(540, 620, 150, 0, Math.PI * 2);
  ctx.fill();
  // Ears
  ctx.beginPath();
  ctx.moveTo(410, 520);
  ctx.lineTo(445, 415);
  ctx.lineTo(500, 490);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(670, 520);
  ctx.lineTo(635, 415);
  ctx.lineTo(580, 490);
  ctx.fill();
  // Eyes & smile
  ctx.fillStyle = '#3b332d';
  ctx.beginPath();
  ctx.arc(485, 600, 16, 0, Math.PI * 2);
  ctx.arc(595, 600, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 48px system-ui';
  ctx.fillText('ω', 522, 650);

  // Stickers placed by user
  let stickers: DiarySticker[] = [];
  try {
    stickers = JSON.parse(diary.stickers_json || '[]') as DiarySticker[];
  } catch {
    stickers = [];
  }
  ctx.font = '78px system-ui';
  for (const s of stickers) {
    const sx = 98 + (s.x / 100) * 820;
    const sy = 290 + (s.y / 100) * 560;
    ctx.fillText(s.emoji, sx, sy);
  }

  // Speech bubble text (wrapped)
  ctx.fillStyle = '#3b332d';
  ctx.font = 'bold 40px system-ui, -apple-system, sans-serif';
  const chars = diary.caption_zh.split('');
  let line = '';
  let y = 975;
  for (const ch of chars) {
    if (ctx.measureText(line + ch).width > 820) {
      ctx.fillText(line, 118, y);
      line = ch;
      y += 58;
    } else {
      line += ch;
    }
  }
  if (line) ctx.fillText(line, 118, y);

  // Footer Brand & Invite Code
  ctx.fillStyle = '#3b332d';
  ctx.beginPath();
  ctx.roundRect(64, 1520, 952, 260, 40);
  ctx.fill();

  ctx.fillStyle = '#fff5e6';
  ctx.font = 'bold 46px system-ui, -apple-system, sans-serif';
  ctx.fillText('🐾 SneakyPaws 鬼祟肉球', 110, 1605);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 44px monospace';
  ctx.fillText(`邀請碼 #${inviteCode}`, 110, 1685);

  ctx.fillStyle = '#d8cabd';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('一齊嚟雲端養貓佈置盲盒小窩！', 110, 1742);

  await new Promise<void>((resolve) => {
    out.toBlob((blob) => {
      if (blob) {
        void downloadOrShareBlob(
          blob,
          `SneakyPaws-Diary-${diary.id}.png`,
          'SneakyPaws 漫畫日記',
          `${catName} 嘅漫畫日記！邀請碼：#${inviteCode}`
        ).then(resolve);
      } else {
        resolve();
      }
    }, 'image/png');
  });
}
