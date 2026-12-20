'use client';

import React, { useMemo } from 'react';

interface RoomBackgroundSvgProps {
  furniture: string[];
  onInteractFurniture?: (id: string) => void;
}

export const RoomBackgroundSvg: React.FC<RoomBackgroundSvgProps> = ({
  furniture,
  onInteractFurniture,
}) => {
  const { period, isRainy } = useMemo(() => {
    const h = new Date().getHours();
    const p: 'day' | 'sunset' | 'night' =
      h >= 6 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'sunset' : 'night';
    const rainy = (h + new Date().getDate()) % 3 === 0;
    return { period: p, isRainy: rainy };
  }, []);

  const wallBg =
    period === 'day' ? '#c9d6ab' : period === 'sunset' ? '#d4b88c' : '#53624a';
  const floorBg =
    period === 'day' ? '#aebf89' : period === 'sunset' ? '#b89467' : '#3d4a35';
  const skyBg =
    period === 'day' ? '#8ecae6' : period === 'sunset' ? '#f4a261' : '#1d2d44';

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      <svg
        viewBox="0 0 240 140"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        className="w-full h-full"
      >
        {/* Wall & Floor */}
        <rect x="0" y="0" width="240" height="98" fill={wallBg} />
        <rect x="0" y="98" width="240" height="42" fill={floorBg} />
        <line x1="0" y1="98" x2="240" y2="98" stroke="#203018" strokeWidth="1.5" />

        {/* Window */}
        <rect x="16" y="18" width="48" height="36" fill={skyBg} stroke="#203018" strokeWidth="2" />
        <line x1="40" y1="18" x2="40" y2="54" stroke="#203018" strokeWidth="1.5" />
        <line x1="16" y1="36" x2="64" y2="36" stroke="#203018" strokeWidth="1.5" />

        {/* Sun / Moon */}
        {period === 'night' ? (
          <rect x="48" y="22" width="6" height="6" fill="#f7e359" />
        ) : (
          <rect x="22" y="22" width="7" height="7" fill="#ffd166" />
        )}

        {/* Raindrops */}
        {isRainy && (
          <g stroke="#d9f0ff" strokeWidth="1">
            <line x1="25" y1="24" x2="23" y2="30" className="animate-pulse" />
            <line x1="36" y1="38" x2="34" y2="44" className="animate-pulse" />
            <line x1="52" y1="28" x2="50" y2="34" className="animate-pulse" />
          </g>
        )}

        {/* Night warm bedside lamp */}
        {period === 'night' && (
          <g>
            <rect x="210" y="68" width="14" height="10" fill="#ffdf73" stroke="#203018" strokeWidth="1" />
            <rect x="215" y="78" width="4" height="20" fill="#3a342c" />
            <circle cx="217" cy="73" r="18" fill="rgba(255, 223, 115, 0.22)" />
          </g>
        )}

        {/* Neon Sign Furniture */}
        {furniture.includes('neon_sign') && (
          <g>
            <rect x="148" y="16" width="38" height="18" fill="#1e1b2e" stroke="#ff4ecd" strokeWidth="1.5" />
            <text x="155" y="29" fontSize="10" fontWeight="bold" fill="#00f5d4">
              喵夜市
            </text>
          </g>
        )}

        {/* Lucky Cat Furniture */}
        {furniture.includes('lucky_cat') && (
          <g>
            <rect x="184" y="78" width="14" height="18" fill="#ffd166" stroke="#203018" strokeWidth="1" />
            <rect x="187" y="74" width="8" height="5" fill="#ffd166" stroke="#203018" strokeWidth="1" />
            <rect x="188" y="84" width="6" height="4" fill="#e63946" />
          </g>
        )}

        {/* Retro Fan Furniture */}
        {furniture.includes('retro_fan') && (
          <g>
            <circle cx="152" cy="78" r="9" fill="#9cd3e8" stroke="#203018" strokeWidth="1.2" />
            <rect x="150" y="87" width="4" height="11" fill="#457b9d" />
            <rect x="145" y="96" width="14" height="3" fill="#203018" />
          </g>
        )}
      </svg>

      {/* Interactive Clickable Furniture */}
      {furniture.includes('cardboard_box') && (
        <button
          type="button"
          onClick={() => onInteractFurniture?.('cardboard_box')}
          title="點擊紙皮箱"
          className="pointer-events-auto absolute bottom-2 left-2 px-1.5 py-1 rounded bg-[#d9ab73] border-2 border-[#203018] text-[10px] font-black active:scale-95"
        >
          📦 紙皮箱
        </button>
      )}
      {furniture.includes('cat_tree') && (
        <button
          type="button"
          onClick={() => onInteractFurniture?.('cat_tree')}
          title="點擊豪華貓爬架"
          className="pointer-events-auto absolute bottom-10 left-2 px-1.5 py-1 rounded bg-[#c2955e] border-2 border-[#203018] text-[10px] font-black active:scale-95"
        >
          🪵 貓爬架
        </button>
      )}
    </div>
  );
};
