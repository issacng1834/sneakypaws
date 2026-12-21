'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { BREED_CATALOG } from '@/lib/catalog';
import type { ActiveStrayVisitor, CatBreed, CatStatus } from '@/lib/types';

export interface CanvasFurnitureNode {
  item_code: string;
  pos_x: number;
  pos_y: number;
  layer_z: number;
}

export interface CanvasCatNode {
  name: string;
  breed: CatBreed;
  accessory_id: string | null;
  status: CatStatus;
  health?: number;
  interacting_furniture_code?: string | null;
}

interface RoomCanvas2DProps {
  cat: CanvasCatNode | null;
  partnerCat?: CanvasCatNode | null;
  placedFurniture: CanvasFurnitureNode[];
  activeStray?: ActiveStrayVisitor | null;
  glowFrame?: boolean;
  decorateMode?: boolean;
  selectedItemCode?: string | null;
  walkMode?: boolean;
  asmrMode?: boolean;
  miniPreview?: boolean;
  onSelectFurniture?: (code: string | null) => void;
  onMoveFurniture?: (code: string, posX: number, posY: number) => void;
  onPatCat?: () => void;
  onCombCat?: () => void;
  onTapStray?: () => void;
}

interface FloatingParticle {
  x: number;
  y: number;
  vy: number;
  alpha: number;
  char: string;
  size: number;
}

function drawFurnitureItem(
  ctx: CanvasRenderingContext2D,
  code: string,
  cx: number,
  cy: number,
  scale: number,
  t: number,
  isSelected: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (isSelected) {
    ctx.strokeStyle = '#e87a64';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-58, -58, 116, 116);
    ctx.setLineDash([]);
  }

  switch (code) {
    case 'persian_rug': {
      ctx.fillStyle = '#e8c599';
      ctx.beginPath();
      ctx.ellipse(0, 6, 86, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c89b6b';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#d48c6a';
      ctx.beginPath();
      ctx.ellipse(0, 6, 56, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cloud_bed': {
      ctx.fillStyle = '#fff9f2';
      ctx.strokeStyle = '#d7c4b0';
      ctx.lineWidth = 2.5;
      for (const [ox, oy, r] of [
        [-28, 2, 22],
        [28, 2, 22],
        [-14, -8, 24],
        [14, -8, 24],
        [0, 6, 28],
      ]) {
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#fde2d0';
      ctx.beginPath();
      ctx.ellipse(0, 8, 30, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cat_tree_3tier': {
      ctx.fillStyle = '#a47148';
      ctx.fillRect(-10, -78, 20, 96);
      ctx.fillStyle = '#f3d5b5';
      ctx.beginPath();
      ctx.roundRect(-42, 10, 84, 14, 6);
      ctx.roundRect(-36, -32, 72, 12, 6);
      ctx.roundRect(-28, -82, 56, 12, 6);
      ctx.fill();
      // Little hanging pom-pom
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, -70);
      ctx.lineTo(20 + Math.sin(t * 3) * 4, -52);
      ctx.stroke();
      ctx.fillStyle = '#e87a64';
      ctx.beginPath();
      ctx.arc(20 + Math.sin(t * 3) * 4, -50, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'kotatsu_table': {
      // Blanket
      ctx.fillStyle = '#e07a5f';
      ctx.beginPath();
      ctx.moveTo(-54, 18);
      ctx.lineTo(-42, -14);
      ctx.lineTo(42, -14);
      ctx.lineTo(54, 18);
      ctx.closePath();
      ctx.fill();
      // Pattern dots
      ctx.fillStyle = '#f4f1de';
      for (const dx of [-24, 0, 24]) {
        ctx.beginPath();
        ctx.arc(dx, 2, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Wooden tabletop
      ctx.fillStyle = '#b07d4f';
      ctx.beginPath();
      ctx.roundRect(-46, -24, 92, 14, 5);
      ctx.fill();
      break;
    }
    case 'mandarin_basket': {
      ctx.fillStyle = '#c89b6b';
      ctx.beginPath();
      ctx.ellipse(0, 8, 26, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f77f00';
      for (const [ox, oy] of [
        [-9, 2],
        [9, 2],
        [0, -5],
      ]) {
        ctx.beginPath();
        ctx.arc(ox, oy, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#52b788';
      ctx.fillRect(-1, -17, 3, 5);
      break;
    }
    case 'lucky_maneki': {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.roundRect(-18, -20, 36, 42, 14);
      ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.fillRect(-14, 4, 28, 6);
      // Raised paw waving
      ctx.save();
      ctx.translate(16, -8);
      ctx.rotate(Math.sin(t * 4) * 0.25);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.roundRect(-5, -18, 10, 20, 5);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#3b332d';
      ctx.beginPath();
      ctx.arc(-6, -8, 2.5, 0, Math.PI * 2);
      ctx.arc(6, -8, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sakura_bonsai': {
      ctx.fillStyle = '#5c4738';
      ctx.beginPath();
      ctx.roundRect(-24, 6, 48, 18, 5);
      ctx.fill();
      ctx.strokeStyle = '#6d4c3d';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(-8, -16, 6, -32);
      ctx.stroke();
      ctx.fillStyle = '#ffb3c6';
      for (const [ox, oy, r] of [
        [-14, -30, 16],
        [10, -36, 18],
        [20, -24, 13],
      ]) {
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'milk_tea_table': {
      ctx.fillStyle = '#8d99ae';
      ctx.fillRect(-4, -10, 8, 34);
      ctx.fillStyle = '#f8f9fa';
      ctx.strokeStyle = '#3a86ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-36, -20, 72, 12, 4);
      ctx.fill();
      ctx.stroke();
      // Milk tea cup
      ctx.fillStyle = '#d4a373';
      ctx.fillRect(-10, -34, 16, 14);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-10, -36, 16, 3);
      break;
    }
    case 'hk_booth_sofa': {
      ctx.fillStyle = '#2d6a4f';
      ctx.beginPath();
      ctx.roundRect(-44, -36, 88, 38, 10);
      ctx.fill();
      ctx.fillStyle = '#40916c';
      ctx.beginPath();
      ctx.roundRect(-46, -6, 92, 24, 8);
      ctx.fill();
      break;
    }
    case 'hk_neon_sign': {
      ctx.fillStyle = '#1d1e2c';
      ctx.beginPath();
      ctx.roundRect(-58, -22, 116, 44, 10);
      ctx.fill();
      ctx.strokeStyle = Math.sin(t * 5) > 0 ? '#ff4d6d' : '#ff85a1';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#72efdd';
      ctx.font = 'bold 16px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('喵記冰室', 0, 6);
      break;
    }
    case 'rwb_trunk': {
      ctx.fillStyle = '#1d3557';
      ctx.beginPath();
      ctx.roundRect(-26, -18, 52, 36, 6);
      ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.fillRect(-26, -4, 52, 8);
      ctx.fillStyle = '#f1faee';
      ctx.fillRect(-26, 4, 52, 6);
      break;
    }
    case 'fishing_bucket': {
      ctx.fillStyle = '#b07d4f';
      ctx.beginPath();
      ctx.roundRect(-20, -16, 40, 34, 6);
      ctx.fill();
      ctx.fillStyle = '#8d99ae';
      ctx.beginPath();
      ctx.ellipse(-6, -18, 5, 10, -0.3, 0, Math.PI * 2);
      ctx.ellipse(6, -18, 5, 10, 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ramen_counter': {
      ctx.fillStyle = '#8b5e3c';
      ctx.beginPath();
      ctx.roundRect(-56, -18, 112, 36, 6);
      ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.fillRect(-56, -46, 112, 16);
      ctx.fillStyle = '#fff3b0';
      ctx.font = 'bold 12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('深夜貓拉麵', 0, -34);
      // Ramen bowl
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-16, -20, 11, 0, Math.PI);
      ctx.fill();
      break;
    }
    case 'lantern_string': {
      ctx.strokeStyle = '#3b332d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-46, -16);
      ctx.quadraticCurveTo(0, -4, 46, -16);
      ctx.stroke();
      for (const lx of [-28, 0, 28]) {
        ctx.fillStyle = '#e63946';
        ctx.beginPath();
        ctx.ellipse(lx, 0, 10, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(lx - 5, -14, 10, 3);
      }
      break;
    }
    case 'giant_cat_wheel': {
      ctx.strokeStyle = '#b07d4f';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, -14, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f3d5b5';
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const a = t * 1.4 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 38, -14 + Math.sin(a) * 38);
        ctx.lineTo(Math.cos(a + Math.PI) * 38, -14 + Math.sin(a + Math.PI) * 38);
        ctx.stroke();
      }
      ctx.fillStyle = '#8b5e3c';
      ctx.fillRect(-34, 24, 68, 10);
      break;
    }
    case 'mini_dumbbell_rack': {
      ctx.fillStyle = '#495057';
      ctx.fillRect(-24, -18, 6, 36);
      ctx.fillRect(18, -18, 6, 36);
      ctx.fillStyle = '#4cc9f0';
      ctx.fillRect(-28, -12, 56, 6);
      ctx.fillRect(-28, 4, 56, 6);
      break;
    }
    case 'champion_trophy_cabinet': {
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.roundRect(-28, -48, 56, 72, 6);
      ctx.fill();
      ctx.fillStyle = '#e0fbfc';
      ctx.fillRect(-22, -40, 44, 52);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(-8, -22, 7, 0, Math.PI * 2);
      ctx.arc(8, -22, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'couple_heart_hammock': {
      ctx.strokeStyle = '#ff758f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-48, -20);
      ctx.quadraticCurveTo(0, 28, 48, -20);
      ctx.stroke();
      ctx.fillStyle = '#ffb3c6';
      ctx.beginPath();
      ctx.ellipse(0, 4, 40, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'twin_star_bed': {
      ctx.fillStyle = '#bde0fe';
      ctx.beginPath();
      ctx.ellipse(-20, 4, 28, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffc8dd';
      ctx.beginPath();
      ctx.ellipse(20, 4, 28, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.roundRect(-22, -22, 44, 44, 10);
      ctx.fill();
    }
  }

  ctx.restore();
}

function draw2DCat(
  ctx: CanvasRenderingContext2D,
  cat: CanvasCatNode,
  cx: number,
  cy: number,
  scale: number,
  t: number,
  isRunning = false,
  isPartner = false
) {
  const breed = BREED_CATALOG[cat.breed] || BREED_CATALOG.british_shorthair;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const bob = isRunning ? Math.abs(Math.sin(t * 9)) * -7 : Math.sin(t * 2.5 + (isPartner ? 1.5 : 0)) * 3;
  const sleeping = cat.status === 'sleeping';

  // Vitality Aura (health >= 80)
  if ((cat.health ?? 80) >= 80) {
    const auraAlpha = 0.25 + Math.sin(t * 3) * 0.1;
    ctx.fillStyle = `rgba(255, 209, 102, ${auraAlpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 12, 54, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft shadow
  ctx.fillStyle = 'rgba(59, 51, 45, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 32, 38, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bob);

  // Tail
  ctx.strokeStyle = breed.bodyColor;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(24, 14);
  const tailWag = Math.sin(t * (isRunning ? 10 : 3)) * 12;
  ctx.quadraticCurveTo(46, 4 + tailWag * 0.5, 48, -14 + tailWag);
  ctx.stroke();

  // Body
  ctx.fillStyle = breed.bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, 10, 32, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tuxedo / Bicolor / Calico patches
  if (breed.pattern === 'tuxedo' || breed.pattern === 'bicolor') {
    ctx.fillStyle = breed.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(0, 15, 16, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (breed.pattern === 'calico') {
    ctx.fillStyle = '#e76f51';
    ctx.beginPath();
    ctx.arc(-14, 6, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b332d';
    ctx.beginPath();
    ctx.arc(14, 12, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head
  ctx.fillStyle = breed.bodyColor;
  ctx.beginPath();
  ctx.arc(0, -18, 28, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  for (const dir of [-1, 1]) {
    ctx.fillStyle = breed.pattern === 'bicolor' ? breed.secondaryColor : breed.bodyColor;
    ctx.beginPath();
    ctx.moveTo(dir * 24, -26);
    ctx.lineTo(dir * 20, -49);
    ctx.lineTo(dir * 5, -39);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = breed.earInner;
    ctx.beginPath();
    ctx.moveTo(dir * 21, -29);
    ctx.lineTo(dir * 18, -44);
    ctx.lineTo(dir * 8, -37);
    ctx.closePath();
    ctx.fill();
  }

  // Face markings
  if (breed.pattern === 'tabby') {
    ctx.strokeStyle = '#c96a2b';
    ctx.lineWidth = 2.5;
    for (const ox of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.moveTo(ox, -40);
      ctx.lineTo(ox, -33);
      ctx.stroke();
    }
  }

  // Eyes
  if (sleeping) {
    ctx.strokeStyle = '#3b332d';
    ctx.lineWidth = 2.5;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(dir * 10, -18, 5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }
  } else {
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#3b332d';
      ctx.beginPath();
      ctx.arc(dir * 10, -19, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(dir * 10 - 1.5, -20.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Blush cheeks
  ctx.fillStyle = 'rgba(255, 133, 161, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-16, -12, 5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(16, -12, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose & Mouth
  ctx.fillStyle = '#ff85a1';
  ctx.beginPath();
  ctx.arc(0, -13, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Accessories
  if (cat.accessory_id === 'red_collar' || cat.accessory_id === 'lucky_bell') {
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(0, 8, 18, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 7, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (cat.accessory_id === 'strawberry_beanie') {
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(0, -37, 15, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#52b788';
    ctx.beginPath();
    ctx.arc(0, -52, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (cat.accessory_id === 'beret_hat') {
    ctx.fillStyle = '#b07d4f';
    ctx.beginPath();
    ctx.ellipse(-3, -42, 18, 8, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (cat.accessory_id === 'sport_headband' || isRunning) {
    ctx.fillStyle = '#3a86ff';
    ctx.fillRect(-25, -34, 50, 7);
  } else if (cat.accessory_id === 'retro_sunglasses') {
    ctx.fillStyle = '#1d1e2c';
    ctx.fillRect(-19, -24, 15, 9);
    ctx.fillRect(4, -24, 15, 9);
    ctx.fillRect(-4, -21, 8, 2);
  } else if (cat.accessory_id === 'sakura_scarf') {
    ctx.fillStyle = '#ffb3c6';
    ctx.beginPath();
    ctx.roundRect(-18, -2, 36, 10, 5);
    ctx.fill();
  } else if (cat.accessory_id === 'fortune_cape') {
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(-22, 2);
    ctx.lineTo(22, 2);
    ctx.lineTo(30, 26);
    ctx.lineTo(-30, 26);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export const RoomCanvas2D = forwardRef<HTMLCanvasElement, RoomCanvas2DProps>(function RoomCanvas2D(
  {
    cat,
    partnerCat,
    placedFurniture,
    activeStray,
    glowFrame = false,
    decorateMode = false,
    selectedItemCode = null,
    walkMode = false,
    asmrMode = false,
    miniPreview = false,
    onSelectFurniture,
    onMoveFurniture,
    onPatCat,
    onCombCat,
    onTapStray,
  },
  ref
) {
  const internalRef = useRef<HTMLCanvasElement | null>(null);
  useImperativeHandle(ref, () => internalRef.current as HTMLCanvasElement);

  const particlesRef = useRef<FloatingParticle[]>([]);
  const draggingItemRef = useRef<string | null>(null);
  const pointerDownCatRef = useRef(false);
  const combDistanceRef = useRef(0);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  const propsRef = useRef({
    cat,
    partnerCat,
    placedFurniture,
    activeStray,
    glowFrame,
    decorateMode,
    selectedItemCode,
    walkMode,
    asmrMode,
    miniPreview,
  });
  propsRef.current = {
    cat,
    partnerCat,
    placedFurniture,
    activeStray,
    glowFrame,
    decorateMode,
    selectedItemCode,
    walkMode,
    asmrMode,
    miniPreview,
  };

  useEffect(() => {
    const canvas = internalRef.current;
    if (!canvas) return;
    let rafId = 0;

    const render = (now: number) => {
      const t = now / 1000;
      const p = propsRef.current;
      const dpr = p.miniPreview ? 1 : Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(180, Math.round(rect.width));
      const height = Math.max(140, Math.round(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Hong Kong local hour
      const hkHour = new Date(Date.now() + 8 * 3600 * 1000).getUTCHours();
      const isNight = hkHour >= 19 || hkHour < 6;
      const isSunset = hkHour >= 17 && hkHour < 19;
      const isMorning = hkHour >= 6 && hkHour < 10;

      if (p.walkMode) {
        // Android Pocket Walk Mode: Horizontal scrolling HK Victoria Harbour Promenade
        const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.65);
        if (isNight) {
          skyGrad.addColorStop(0, '#0f172a');
          skyGrad.addColorStop(1, '#1e293b');
        } else if (isSunset) {
          skyGrad.addColorStop(0, '#ff7b54');
          skyGrad.addColorStop(1, '#ffb26b');
        } else {
          skyGrad.addColorStop(0, '#72c6ef');
          skyGrad.addColorStop(1, '#d9f2ff');
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, height);

        // Harbour water
        ctx.fillStyle = isNight ? '#1b3a5c' : '#4ea8de';
        ctx.fillRect(0, height * 0.56, width, height * 0.16);

        // Scrolling HK skyline silhouettes
        const scrollX = (t * 60) % 240;
        ctx.fillStyle = isNight ? '#243447' : '#8ecae6';
        for (let bx = -scrollX; bx < width + 240; bx += 120) {
          ctx.fillRect(bx + 10, height * 0.28, 42, height * 0.28);
          ctx.fillRect(bx + 62, height * 0.22, 48, height * 0.34);
        }

        // Promenade pavement
        ctx.fillStyle = '#e6ccb2';
        ctx.fillRect(0, height * 0.72, width, height * 0.28);
        ctx.strokeStyle = '#b08968';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, height * 0.72);
        ctx.lineTo(width, height * 0.72);
        ctx.stroke();

        // Running cat
        if (p.cat) {
          draw2DCat(ctx, p.cat, width * 0.5, height * 0.68, p.miniPreview ? 0.6 : 1.2, t, true);
        }
      } else {
        // Cozy 2D Room Wall + Floor
        ctx.fillStyle = isNight ? '#2d2a3e' : isSunset ? '#fde4cf' : '#fbf3e4';
        ctx.fillRect(0, 0, width, height * 0.62);

        // Warm wooden floor
        const floorGrad = ctx.createLinearGradient(0, height * 0.62, 0, height);
        floorGrad.addColorStop(0, '#e6c29f');
        floorGrad.addColorStop(1, '#cfa178');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, height * 0.62, width, height * 0.38);

        // Subtle floor planks
        ctx.strokeStyle = 'rgba(139, 94, 60, 0.16)';
        ctx.lineWidth = 1.5;
        for (let fy = height * 0.68; fy < height; fy += 34) {
          ctx.beginPath();
          ctx.moveTo(0, fy);
          ctx.lineTo(width, fy);
          ctx.stroke();
        }

        // Window showing HK real-time sky & gentle rain in ASMR/night
        const winW = p.miniPreview ? width * 0.34 : Math.min(220, width * 0.36);
        const winH = p.miniPreview ? height * 0.28 : Math.min(180, height * 0.26);
        const winX = width * 0.5 - winW * 0.5;
        const winY = height * 0.14;

        const winGrad = ctx.createLinearGradient(0, winY, 0, winY + winH);
        if (isNight) {
          winGrad.addColorStop(0, '#141e30');
          winGrad.addColorStop(1, '#243b55');
        } else if (isSunset) {
          winGrad.addColorStop(0, '#ff6b6b');
          winGrad.addColorStop(1, '#ffd93d');
        } else if (isMorning) {
          winGrad.addColorStop(0, '#a0c4ff');
          winGrad.addColorStop(1, '#ffd6a5');
        } else {
          winGrad.addColorStop(0, '#72c6ef');
          winGrad.addColorStop(1, '#caf0f8');
        }

        ctx.fillStyle = winGrad;
        ctx.beginPath();
        ctx.roundRect(winX, winY, winW, winH, 16);
        ctx.fill();

        // Raindrops / Stars inside window
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(winX, winY, winW, winH, 16);
        ctx.clip();
        if (isNight) {
          ctx.fillStyle = '#fff3b0';
          for (let i = 0; i < 12; i++) {
            const sx = winX + ((i * 53) % winW);
            const sy = winY + ((i * 37) % (winH * 0.65));
            ctx.beginPath();
            ctx.arc(sx, sy, 1.5 + (i % 2), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (p.asmrMode || isNight) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = 1.4;
          for (let i = 0; i < 14; i++) {
            const rx = winX + ((i * 31 + t * 18) % winW);
            const ry = winY + ((i * 47 + t * 120) % winH);
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 4, ry + 12);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Window frame
        ctx.strokeStyle = '#d4a373';
        ctx.lineWidth = p.miniPreview ? 3 : 6;
        ctx.beginPath();
        ctx.roundRect(winX, winY, winW, winH, 16);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(winX + winW * 0.5, winY);
        ctx.lineTo(winX + winW * 0.5, winY + winH);
        ctx.stroke();

        // Placed Furniture sorted by layer_z
        const sorted = [...p.placedFurniture].sort((a, b) => a.layer_z - b.layer_z);
        const fScale = p.miniPreview ? 0.52 : Math.min(1.05, width / 420);

        for (const item of sorted) {
          const ix = (item.pos_x / 100) * width;
          const iy = (item.pos_y / 100) * height;
          drawFurnitureItem(
            ctx,
            item.item_code,
            ix,
            iy,
            fScale,
            t,
            p.decorateMode && p.selectedItemCode === item.item_code
          );
        }

        // Main Cat
        const catScale = p.miniPreview ? 0.58 : Math.min(1.18, width / 380);
        if (p.cat) {
          let catX = width * 0.5;
          let catY = height * 0.72;

          if (p.cat.status === 'interacting' && p.cat.interacting_furniture_code) {
            const target = sorted.find((f) => f.item_code === p.cat?.interacting_furniture_code);
            if (target) {
              catX = (target.pos_x / 100) * width;
              catY = (target.pos_y / 100) * height - 12;
            }
          } else if (p.partnerCat) {
            catX = width * 0.42;
            catY = height * 0.72;
          }

          if (p.cat.status !== 'outing') {
            draw2DCat(ctx, p.cat, catX, catY, catScale, t, false, false);
          }

          // Partner Cat in Shared Nest
          if (p.partnerCat) {
            draw2DCat(ctx, p.partnerCat, width * 0.58, height * 0.72, catScale * 0.95, t, false, true);
          }
        }

        // Active Stray Visitor
        if (p.activeStray && !p.miniPreview) {
          const strayBreed: CatBreed =
            p.activeStray.stray_code === 'stray_milktea'
              ? 'orange_tabby'
              : p.activeStray.stray_code === 'stray_salaryman'
              ? 'tuxedo'
              : 'calico';
          draw2DCat(
            ctx,
            {
              name: p.activeStray.nameZh,
              breed: strayBreed,
              accessory_id: 'retro_sunglasses',
              status: 'idle',
              health: 95,
            },
            width * 0.22,
            height * 0.75,
            catScale * 0.85,
            t,
            false,
            true
          );
        }

        // Glow Frame for Top 10 Contest Winners
        if (p.glowFrame) {
          ctx.strokeStyle = `rgba(255, 209, 102, ${0.5 + Math.sin(t * 3) * 0.25})`;
          ctx.lineWidth = p.miniPreview ? 5 : 10;
          ctx.strokeRect(4, 4, width - 8, height - 8);
        }
      }

      // Floating particles (hearts, sparkles)
      const nextParticles: FloatingParticle[] = [];
      for (const pt of particlesRef.current) {
        pt.y += pt.vy;
        pt.alpha -= 0.018;
        if (pt.alpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = pt.alpha;
          ctx.font = `${pt.size}px system-ui`;
          ctx.fillText(pt.char, pt.x, pt.y);
          ctx.restore();
          nextParticles.push(pt);
        }
      }
      particlesRef.current = nextParticles;

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const spawnBurst = (x: number, y: number, char: string) => {
    for (let i = 0; i < 4; i++) {
      particlesRef.current.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 20,
        vy: -1.1 - Math.random() * 1.1,
        alpha: 1,
        char,
        size: 18 + Math.round(Math.random() * 8),
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (miniPreview || walkMode) return;
    const canvas = internalRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    lastPointerRef.current = { x: px, y: py };

    if (decorateMode) {
      // Find topmost furniture near pointer
      const sortedDesc = [...placedFurniture].sort((a, b) => b.layer_z - a.layer_z);
      const hit = sortedDesc.find((item) => {
        const ix = (item.pos_x / 100) * rect.width;
        const iy = (item.pos_y / 100) * rect.height;
        return Math.hypot(px - ix, py - iy) < 56;
      });
      if (hit) {
        draggingItemRef.current = hit.item_code;
        onSelectFurniture?.(hit.item_code);
      } else {
        onSelectFurniture?.(null);
      }
      return;
    }

    // Check stray visitor tap
    if (activeStray && Math.hypot(px - rect.width * 0.22, py - rect.height * 0.75) < 54) {
      spawnBurst(px, py, '🎁');
      onTapStray?.();
      return;
    }

    // Check cat area
    const catCx = partnerCat ? rect.width * 0.42 : rect.width * 0.5;
    const catCy = rect.height * 0.72;
    if (Math.hypot(px - catCx, py - catCy) < 76) {
      pointerDownCatRef.current = true;
      combDistanceRef.current = 0;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (miniPreview || walkMode) return;
    const canvas = internalRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    if (decorateMode && draggingItemRef.current) {
      const nextX = Math.max(8, Math.min(92, (px / rect.width) * 100));
      const nextY = Math.max(18, Math.min(90, (py / rect.height) * 100));
      onMoveFurniture?.(draggingItemRef.current, Math.round(nextX * 10) / 10, Math.round(nextY * 10) / 10);
      return;
    }

    if (pointerDownCatRef.current && lastPointerRef.current) {
      const dist = Math.hypot(px - lastPointerRef.current.x, py - lastPointerRef.current.y);
      combDistanceRef.current += dist;
      lastPointerRef.current = { x: px, y: py };
      if (combDistanceRef.current > 75) {
        combDistanceRef.current = 0;
        pointerDownCatRef.current = false;
        spawnBurst(px, py, '✨');
        onCombCat?.();
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingItemRef.current) {
      draggingItemRef.current = null;
      return;
    }
    if (pointerDownCatRef.current) {
      pointerDownCatRef.current = false;
      const canvas = internalRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        spawnBurst(e.clientX - rect.left, e.clientY - rect.top, '💖');
      }
      onPatCat?.();
    }
  };

  return (
    <canvas
      ref={internalRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        draggingItemRef.current = null;
        pointerDownCatRef.current = false;
      }}
      className={`w-full h-full block touch-none ${decorateMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
    />
  );
});
