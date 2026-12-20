'use client';

import React from 'react';
import type { AdultForm, BreedId, CatExpression, CatStage } from '@/lib/types';

interface PixelCatSvgProps {
  breed: BreedId;
  variant?: string;
  stage?: CatStage;
  adultForm?: AdultForm;
  expression?: CatExpression;
  equippedItem?: string | null;
  activeEffect?: string | null;
  peekingInBox?: boolean;
  size?: number;
  waddle?: boolean;
  className?: string;
}

interface Palette {
  body: string;
  shade: string;
  belly: string;
  earInner: string;
  eye: string;
  outline: string;
}

function getPalette(breed: BreedId, variant: string): Palette {
  switch (breed) {
    case 'british_shorthair':
      return {
        body: '#7f8f9e',
        shade: '#5f6e7d',
        belly: '#a3b1be',
        earInner: '#cfa0a4',
        eye: '#e89d1e',
        outline: '#203018',
      };
    case 'ragdoll':
      return {
        body: '#f7f1e3',
        shade: '#4c3a31', // seal point mask/ears/tail
        belly: '#ffffff',
        earInner: '#d4a5a5',
        eye: '#3ea2e5',
        outline: '#203018',
      };
    case 'orange_tabby':
      return {
        body: '#eb8838',
        shade: '#ba5a16',
        belly: '#fff5e4',
        earInner: '#f2a5a0',
        eye: '#4b8f29',
        outline: '#203018',
      };
    case 'sphynx':
      return {
        body: '#f2b8b0',
        shade: '#d48d85',
        belly: '#fbd5cf',
        earInner: '#e08e88',
        eye: '#59a66b',
        outline: '#203018',
      };
    case 'munchkin':
      return {
        body: '#cfa06b',
        shade: '#a3713f',
        belly: '#faeedb',
        earInner: '#ebb0ad',
        eye: '#458a3c',
        outline: '#203018',
      };
    case 'hk_stray':
    default:
      if (variant === 'calico') {
        return {
          body: '#faf6ee',
          shade: '#e27f32',
          belly: '#ffffff',
          earInner: '#e9a8a8',
          eye: '#457a2d',
          outline: '#203018',
        };
      }
      return {
        body: '#2d3136',
        shade: '#1a1c20',
        belly: '#f5f5f5',
        earInner: '#d89b9b',
        eye: '#d6a422',
        outline: '#161a14',
      };
  }
}

export const PixelCatSvg: React.FC<PixelCatSvgProps> = ({
  breed,
  variant = 'default',
  stage = 'adult',
  adultForm = 'elegant',
  expression = 'breathing',
  equippedItem = null,
  activeEffect = null,
  peekingInBox = false,
  size = 112,
  waddle = false,
  className = '',
}) => {
  const pal = getPalette(breed, variant);

  const effectStyle: React.CSSProperties =
    activeEffect === 'giant'
      ? { transform: 'scale(1.22)' }
      : activeEffect === 'rainbow'
      ? { filter: 'hue-rotate(120deg) saturate(1.6)' }
      : activeEffect === 'ghost'
      ? { filter: 'invert(1)', opacity: 0.8 }
      : {};

  const effectAnim =
    activeEffect === 'cucumber_shock'
      ? '-translate-y-4 scale-y-110 transition-transform'
      : activeEffect === 'catnip_high'
      ? 'animate-spin'
      : '';

  // Peeking inside cardboard box easter egg
  if (peekingInBox && stage !== 'egg') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" shapeRendering="crispEdges" className={className}>
        <rect x="6" y="14" width="20" height="14" fill="#c2955e" stroke="#203018" strokeWidth="1" />
        <rect x="5" y="12" width="22" height="3" fill="#d9ab73" stroke="#203018" strokeWidth="1" />
        <rect x="11" y="17" width="3" height="2" fill="#f7e359" />
        <rect x="18" y="17" width="3" height="2" fill="#f7e359" />
        <rect x="12" y="17" width="1" height="2" fill="#111" />
        <rect x="19" y="17" width="1" height="2" fill="#111" />
      </svg>
    );
  }

  // 1. Egg Stage
  if (stage === 'egg') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        shapeRendering="crispEdges"
        className={`animate-egg-wobble ${className}`}
      >
        <rect x="11" y="7" width="10" height="2" fill={pal.outline} />
        <rect x="9" y="9" width="2" height="3" fill={pal.outline} />
        <rect x="21" y="9" width="2" height="3" fill={pal.outline} />
        <rect x="8" y="12" width="1" height="9" fill={pal.outline} />
        <rect x="23" y="12" width="1" height="9" fill={pal.outline} />
        <rect x="9" y="21" width="2" height="3" fill={pal.outline} />
        <rect x="21" y="21" width="2" height="3" fill={pal.outline} />
        <rect x="11" y="24" width="10" height="2" fill={pal.outline} />

        {/* Egg body */}
        <rect x="11" y="9" width="10" height="15" fill={pal.belly} />
        <rect x="9" y="12" width="14" height="9" fill={pal.belly} />
        <rect x="10" y="10" width="12" height="13" fill={pal.belly} />

        {/* Breed spots */}
        <rect x="12" y="12" width="3" height="3" fill={pal.body} />
        <rect x="18" y="16" width="3" height="4" fill={pal.shade} />
        <rect x="12" y="19" width="2" height="2" fill={pal.body} />
      </svg>
    );
  }

  const isPancake = stage === 'adult' && adultForm === 'pancake';
  const isKing = stage === 'adult' && adultForm === 'king';
  const isKitten = stage === 'kitten';
  const isShortLegs = breed === 'munchkin';
  const isSphynx = breed === 'sphynx';
  const isRagdoll = breed === 'ragdoll';
  const isBritish = breed === 'british_shorthair';

  const animClass = waddle
    ? 'animate-cat-waddle'
    : expression === 'sleeping'
    ? ''
    : 'animate-cat-breathe';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      style={effectStyle}
      className={`${animClass} ${effectAnim} ${className}`}
    >
      <g transform={isKitten ? 'translate(3, 5) scale(0.82)' : isPancake ? 'translate(0, 3)' : ''}>
        {/* Shadow */}
        <rect x="7" y="27" width="18" height="2" fill="rgba(32,48,24,0.22)" />

        {/* Tail */}
        {!isPancake ? (
          <>
            <rect x="23" y="17" width="3" height="2" fill={pal.outline} />
            <rect x="25" y="13" width="2" height="4" fill={pal.outline} />
            <rect x="23" y="18" width="2" height="2" fill={isRagdoll ? pal.shade : pal.body} />
            <rect x="24" y="14" width="2" height="4" fill={isRagdoll ? pal.shade : pal.body} />
          </>
        ) : (
          <rect x="25" y="22" width="4" height="2" fill={pal.shade} />
        )}

        {/* Body */}
        {isPancake ? (
          <>
            <rect x="5" y="17" width="22" height="9" fill={pal.outline} />
            <rect x="6" y="18" width="20" height="7" fill={pal.body} />
            <rect x="9" y="21" width="14" height="4" fill={pal.belly} />
          </>
        ) : (
          <>
            <rect x="9" y="16" width="14" height="9" fill={pal.outline} />
            <rect x="10" y="17" width="12" height="7" fill={pal.body} />
            <rect x="12" y="18" width="8" height="6" fill={pal.belly} />
            {/* Ragdoll fluffy neck ruff */}
            {isRagdoll && <rect x="10" y="16" width="12" height="3" fill="#ffffff" />}
            {/* Calico extra patch */}
            {breed === 'hk_stray' && variant === 'calico' && (
              <>
                <rect x="10" y="18" width="3" height="4" fill="#2d3136" />
                <rect x="19" y="19" width="3" height="3" fill="#e27f32" />
              </>
            )}
            {/* Orange tabby stripes */}
            {breed === 'orange_tabby' && (
              <>
                <rect x="10" y="19" width="2" height="1" fill={pal.shade} />
                <rect x="20" y="19" width="2" height="1" fill={pal.shade} />
                <rect x="10" y="21" width="2" height="1" fill={pal.shade} />
                <rect x="20" y="21" width="2" height="1" fill={pal.shade} />
              </>
            )}
          </>
        )}

        {/* Legs */}
        {isPancake ? (
          <>
            <rect x="7" y="25" width="3" height="2" fill={pal.belly} />
            <rect x="22" y="25" width="3" height="2" fill={pal.belly} />
          </>
        ) : isShortLegs ? (
          <>
            <rect x="10" y="25" width="3" height="2" fill={pal.outline} />
            <rect x="19" y="25" width="3" height="2" fill={pal.outline} />
            <rect x="10" y="25" width="3" height="1" fill={pal.belly} />
            <rect x="19" y="25" width="3" height="1" fill={pal.belly} />
          </>
        ) : (
          <>
            <rect x="10" y="24" width="3" height="3" fill={pal.outline} />
            <rect x="19" y="24" width="3" height="3" fill={pal.outline} />
            <rect x="10" y="24" width="2" height="2" fill={pal.belly} />
            <rect x="19" y="24" width="2" height="2" fill={pal.belly} />
          </>
        )}

        {/* Ears */}
        {isSphynx ? (
          <>
            {/* Giant wide ears */}
            <rect x="5" y="6" width="5" height="6" fill={pal.outline} />
            <rect x="22" y="6" width="5" height="6" fill={pal.outline} />
            <rect x="6" y="7" width="3" height="4" fill={pal.body} />
            <rect x="23" y="7" width="3" height="4" fill={pal.body} />
            <rect x="7" y="8" width="2" height="3" fill={pal.earInner} />
            <rect x="23" y="8" width="2" height="3" fill={pal.earInner} />
          </>
        ) : (
          <>
            <rect x="8" y="5" width="4" height="5" fill={pal.outline} />
            <rect x="20" y="5" width="4" height="5" fill={pal.outline} />
            <rect x="9" y="6" width="2" height="3" fill={isRagdoll ? pal.shade : pal.body} />
            <rect x="21" y="6" width="2" height="3" fill={isRagdoll ? pal.shade : pal.body} />
            <rect x="9" y="7" width="1" height="2" fill={pal.earInner} />
            <rect x="22" y="7" width="1" height="2" fill={pal.earInner} />
          </>
        )}

        {/* Head */}
        <rect
          x={isBritish ? 7 : 8}
          y={isPancake ? 10 : 8}
          width={isBritish ? 18 : 16}
          height="10"
          fill={pal.outline}
        />
        <rect
          x={isBritish ? 8 : 9}
          y={isPancake ? 11 : 9}
          width={isBritish ? 16 : 14}
          height="8"
          fill={pal.body}
        />

        {/* Breed Head Markings */}
        {isRagdoll && (
          <rect x="11" y="11" width="10" height="5" fill={pal.shade} />
        )}
        {breed === 'orange_tabby' && (
          <>
            <rect x="14" y="9" width="1" height="2" fill={pal.shade} />
            <rect x="17" y="9" width="1" height="2" fill={pal.shade} />
            <rect x="15" y="10" width="2" height="1" fill={pal.shade} />
            <rect x="12" y="14" width="8" height="3" fill={pal.belly} />
          </>
        )}
        {breed === 'hk_stray' && variant === 'default' && (
          /* Tuxedo white muzzle */
          <rect x="12" y="14" width="8" height="3" fill="#f5f5f5" />
        )}
        {breed === 'hk_stray' && variant === 'calico' && (
          <>
            <rect x="9" y="9" width="4" height="3" fill="#e27f32" />
            <rect x="19" y="9" width="4" height="3" fill="#2d3136" />
          </>
        )}
        {isSphynx && (
          /* Wrinkle lines */
          <>
            <rect x="13" y="10" width="6" height="1" fill={pal.shade} />
            <rect x="14" y="12" width="4" height="1" fill={pal.shade} />
          </>
        )}

        {/* Expressions: Eyes & Mouth */}
        {expression === 'happy' ? (
          <>
            {/* ^ ^ eyes */}
            <rect x="11" y="12" width="3" height="1" fill={pal.outline} />
            <rect x="18" y="12" width="3" height="1" fill={pal.outline} />
            <rect x="10" y="14" width="2" height="1" fill="#e57d8a" />
            <rect x="20" y="14" width="2" height="1" fill="#e57d8a" />
            <rect x="15" y="14" width="2" height="1" fill="#e57d8a" />
            <rect x="14" y="15" width="4" height="1" fill={pal.outline} />
          </>
        ) : expression === 'sleeping' ? (
          <>
            <rect x="11" y="13" width="3" height="1" fill={pal.outline} />
            <rect x="18" y="13" width="3" height="1" fill={pal.outline} />
            <rect x="15" y="15" width="2" height="1" fill="#e57d8a" />
          </>
        ) : expression === 'hungry' ? (
          <>
            <rect x="11" y="12" width="2" height="2" fill={pal.eye} />
            <rect x="19" y="12" width="2" height="2" fill={pal.eye} />
            <rect x="12" y="12" width="1" height="1" fill="#111" />
            <rect x="19" y="12" width="1" height="1" fill="#111" />
            {/* Flat sad mouth */}
            <rect x="14" y="15" width="4" height="1" fill={pal.outline} />
            <rect x="13" y="16" width="1" height="1" fill={pal.outline} />
            <rect x="18" y="16" width="1" height="1" fill={pal.outline} />
          </>
        ) : (
          <>
            {/* Breathing normal eyes */}
            <rect x="11" y="12" width="2" height="2" fill={pal.eye} />
            <rect x="19" y="12" width="2" height="2" fill={pal.eye} />
            <rect x="12" y="12" width="1" height="2" fill="#111" />
            <rect x="19" y="12" width="1" height="2" fill="#111" />
            <rect x="15" y="14" width="2" height="1" fill="#e57d8a" />
            <rect x="14" y="15" width="1" height="1" fill={pal.outline} />
            <rect x="17" y="15" width="1" height="1" fill={pal.outline} />
          </>
        )}

        {/* King Crown */}
        {isKing && (
          <>
            <rect x="12" y="5" width="8" height="3" fill="#f7c833" />
            <rect x="12" y="4" width="1" height="1" fill="#f7c833" />
            <rect x="15" y="4" width="2" height="1" fill="#f7c833" />
            <rect x="19" y="4" width="1" height="1" fill="#f7c833" />
            <rect x="15" y="6" width="2" height="1" fill="#d93b3b" />
          </>
        )}

        {/* Equipped Item Overlays */}
        {equippedItem === 'sunglasses' && (
          <>
            <rect x="10" y="11" width="5" height="3" fill="#151515" />
            <rect x="17" y="11" width="5" height="3" fill="#151515" />
            <rect x="15" y="12" width="2" height="1" fill="#151515" />
            <rect x="11" y="12" width="1" height="1" fill="#ffffff" />
            <rect x="18" y="12" width="1" height="1" fill="#ffffff" />
          </>
        )}
        {equippedItem === 'bell' && (
          <rect x="15" y="17" width="2" height="2" fill="#f5c527" />
        )}
        {equippedItem === 'bowtie' && (
          <>
            <rect x="13" y="17" width="2" height="2" fill="#d63f3f" />
            <rect x="17" y="17" width="2" height="2" fill="#d63f3f" />
            <rect x="15" y="17" width="2" height="1" fill="#ff7a7a" />
          </>
        )}
        {equippedItem === 'detective_hat' && (
          <>
            <rect x="10" y="7" width="12" height="2" fill="#70533b" />
            <rect x="12" y="5" width="8" height="2" fill="#8d6a4c" />
          </>
        )}
        {equippedItem === 'magnifier' && (
          <>
            <rect x="4" y="16" width="4" height="4" fill="#9cd3e8" />
            <rect x="3" y="17" width="1" height="2" fill="#3a342c" />
            <rect x="6" y="20" width="2" height="3" fill="#7a5230" />
          </>
        )}
        {equippedItem === 'fish_charm' && (
          <>
            <rect x="4" y="19" width="4" height="2" fill="#5998c5" />
            <rect x="3" y="18" width="1" height="4" fill="#5998c5" />
          </>
        )}
        {equippedItem === 'crown_mini' && (
          <>
            <rect x="12" y="5" width="8" height="3" fill="#f7c833" />
            <rect x="12" y="4" width="1" height="1" fill="#f7c833" />
            <rect x="15" y="4" width="2" height="1" fill="#f7c833" />
            <rect x="19" y="4" width="1" height="1" fill="#f7c833" />
          </>
        )}
        {equippedItem === 'rwb_scarf' && (
          <>
            <rect x="10" y="17" width="4" height="2" fill="#d93838" />
            <rect x="14" y="17" width="4" height="2" fill="#ffffff" />
            <rect x="18" y="17" width="4" height="2" fill="#2962c9" />
          </>
        )}
        {equippedItem === 'fish_headband' && (
          <>
            <rect x="11" y="7" width="10" height="1" fill="#5998c5" />
            <rect x="13" y="5" width="5" height="2" fill="#7ec0ee" />
            <rect x="18" y="4" width="2" height="3" fill="#5998c5" />
          </>
        )}
        {equippedItem === 'star_glasses' && (
          <>
            <rect x="10" y="11" width="4" height="3" fill="#f7c833" />
            <rect x="18" y="11" width="4" height="3" fill="#f7c833" />
            <rect x="14" y="12" width="4" height="1" fill="#203018" />
          </>
        )}
      </g>

      {/* Sleeping Zzz */}
      {expression === 'sleeping' && (
        <text
          x="23"
          y="8"
          fontSize="6"
          fontWeight="bold"
          fill="#203018"
          className="animate-float-zzz"
        >
          Z
        </text>
      )}
    </svg>
  );
};
