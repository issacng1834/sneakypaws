'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { BREED_MAP } from '@/lib/gameData';
import type { AdultForm, BreedId, CatStage } from '@/lib/types';

export interface Cat3DProps {
  name: string;
  breed: BreedId;
  variant?: string;
  stage?: CatStage;
  adultForm?: AdultForm;
  equippedItem?: string | null;
  activeEffect?: string | null;
  isSleeping?: boolean;
  isShocked?: boolean;
  bubbleText?: string | null;
  initialPos?: [number, number, number];
  bounds?: [number, number]; // [halfWidth, halfDepth]
  otherPositions?: Array<[number, number]>;
  onClick?: () => void;
}

interface CatPalette {
  body: string;
  shade: string;
  belly: string;
  earInner: string;
  eye: string;
}

function getCatPalette(breed: BreedId, variant: string): CatPalette {
  switch (breed) {
    case 'british_shorthair':
      return { body: '#7f8f9e', shade: '#5e6e7d', belly: '#a5b3c0', earInner: '#cfa0a4', eye: '#e89d1e' };
    case 'ragdoll':
      return { body: '#f7f1e3', shade: '#4c3a31', belly: '#ffffff', earInner: '#d4a5a5', eye: '#3ea2e5' };
    case 'orange_tabby':
      return { body: '#eb8838', shade: '#ba5a16', belly: '#fff5e4', earInner: '#f2a5a0', eye: '#4b8f29' };
    case 'sphynx':
      return { body: '#f2b8b0', shade: '#d48d85', belly: '#fbd5cf', earInner: '#e08e88', eye: '#59a66b' };
    case 'munchkin':
      return { body: '#cfa06b', shade: '#a3713f', belly: '#faeedb', earInner: '#ebb0ad', eye: '#458a3c' };
    case 'hk_stray':
    default:
      if (variant === 'calico') {
        return { body: '#faf6ee', shade: '#e27f32', belly: '#ffffff', earInner: '#e9a8a8', eye: '#457a2d' };
      }
      return { body: '#2d3136', shade: '#191b1f', belly: '#f5f5f5', earInner: '#d89b9b', eye: '#d6a422' };
  }
}

export const Cat3D: React.FC<Cat3DProps> = ({
  name,
  breed,
  variant = 'default',
  stage = 'adult',
  adultForm = 'elegant',
  equippedItem = null,
  activeEffect = null,
  isSleeping = false,
  isShocked = false,
  bubbleText = null,
  initialPos = [0, 0, 0],
  bounds = [1.5, 1.5],
  otherPositions = [],
  onClick,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const legFLRef = useRef<THREE.Mesh>(null);
  const legFRRef = useRef<THREE.Mesh>(null);
  const legBLRef = useRef<THREE.Mesh>(null);
  const legBRRef = useRef<THREE.Mesh>(null);
  const tailRef = useRef<THREE.Group>(null);

  const posRef = useRef(new THREE.Vector3(initialPos[0], 0, initialPos[2]));
  const targetRef = useRef(new THREE.Vector3(initialPos[0], 0, initialPos[2]));
  const waitTimerRef = useRef(1.2 + Math.random() * 2);

  const pal = useMemo(() => getCatPalette(breed, variant), [breed, variant]);
  const isGhost = activeEffect === 'ghost';
  const isRainbow = activeEffect === 'rainbow';
  const isGiant = activeEffect === 'giant';
  const isCatnip = activeEffect === 'catnip_high';
  const isCucumber = activeEffect === 'cucumber_shock' || isShocked;

  const stageScale =
    stage === 'kitten' ? 0.72 : stage === 'teen' ? 0.88 : isGiant ? 1.32 : 1.0;
  const isPancake = stage === 'adult' && adultForm === 'pancake';
  const isKing = stage === 'adult' && adultForm === 'king';
  const isMunchkin = breed === 'munchkin';
  const isSphynx = breed === 'sphynx';
  const isBritish = breed === 'british_shorthair';
  const isRagdoll = breed === 'ragdoll';

  const legHeight = isMunchkin ? 0.12 : 0.24;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const root = rootRef.current;
    const bodyG = bodyGroupRef.current;
    if (!root || !bodyG) return;

    // Egg stage: gentle wobble in place
    if (stage === 'egg') {
      root.position.set(posRef.current.x, 0.28, posRef.current.z);
      root.rotation.z = Math.sin(t * 3.5) * 0.12;
      return;
    }

    // Autonomous roaming AI
    let moving = false;
    if (!isSleeping && !isCucumber) {
      const dist = posRef.current.distanceTo(targetRef.current);
      if (dist < 0.08) {
        waitTimerRef.current -= dt;
        if (waitTimerRef.current <= 0) {
          // Pick a new random point within safe floor bounds
          const nx = (Math.random() * 2 - 1) * bounds[0];
          const nz = (Math.random() * 2 - 1) * bounds[1];
          targetRef.current.set(nx, 0, nz);
          waitTimerRef.current = 2.0 + Math.random() * 2.8;
        }
      } else {
        // Pause briefly if very close to another cat
        const nearOther = otherPositions.some(
          ([ox, oz]) => Math.hypot(ox - posRef.current.x, oz - posRef.current.z) < 0.55
        );
        if (!nearOther || dist > 0.8) {
          moving = true;
          const dir = targetRef.current.clone().sub(posRef.current).normalize();
          const speed = isMunchkin ? 0.72 : 0.62;
          posRef.current.addScaledVector(dir, speed * dt);

          const desiredYaw = Math.atan2(dir.x, dir.z);
          const diff = Math.atan2(
            Math.sin(desiredYaw - root.rotation.y),
            Math.cos(desiredYaw - root.rotation.y)
          );
          root.rotation.y += diff * Math.min(1, dt * 6);
        }
      }
    }

    // Vertical shock bounce or catnip spin
    let jumpY = 0;
    if (isCucumber) {
      jumpY = Math.abs(Math.sin(t * 10)) * 0.42;
    }
    if (isCatnip) {
      root.rotation.y += dt * 6;
    }

    root.position.set(posRef.current.x, jumpY, posRef.current.z);

    // Breathing / Sleeping / Walking animations
    if (isSleeping) {
      bodyG.rotation.z = Math.PI / 2.2;
      bodyG.position.y = 0.2;
    } else {
      bodyG.rotation.z = moving && isMunchkin ? Math.sin(t * 12) * 0.09 : 0;
      bodyG.position.y = moving ? Math.abs(Math.sin(t * 10)) * 0.03 : Math.sin(t * 2.5) * 0.015;
    }

    // 4-leg swing
    const swing = moving ? Math.sin(t * 11) * 0.45 : 0;
    if (legFLRef.current) legFLRef.current.rotation.x = swing;
    if (legBRRef.current) legBRRef.current.rotation.x = swing;
    if (legFRRef.current) legFRRef.current.rotation.x = -swing;
    if (legBLRef.current) legBLRef.current.rotation.x = -swing;

    // Tail wag
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * (moving ? 8 : 3)) * 0.28;
    }
  });

  const bodyColor = isRainbow
    ? `hsl(${(Date.now() / 20) % 360}, 75%, 65%)`
    : pal.body;

  return (
    <group
      ref={rootRef}
      scale={[stageScale, stageScale, stageScale]}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
    >
      {/* Floating Nameplate & Status Bubble */}
      <Html position={[0, stage === 'egg' ? 0.72 : 1.15, 0]} center distanceFactor={6}>
        <div className="pointer-events-none select-none flex flex-col items-center gap-0.5 whitespace-nowrap">
          {bubbleText && (
            <div className="px-2 py-0.5 rounded-full bg-[#fffdf5] border border-[#203018] text-[#203018] text-[10px] font-black shadow">
              {bubbleText}
            </div>
          )}
          {isSleeping && (
            <div className="text-[11px] font-black text-amber-200 animate-bounce">Zzz...</div>
          )}
          <div className="px-1.5 py-0.5 rounded bg-[#203018]/85 text-[#f3ebd8] text-[9px] font-black">
            {name}・{BREED_MAP[breed]?.shortName}
          </div>
        </div>
      </Html>

      {stage === 'egg' ? (
        <mesh castShadow>
          <sphereGeometry args={[0.28, 16, 16]} />
          <meshStandardMaterial color={pal.belly} roughness={0.6} />
        </mesh>
      ) : (
        <group ref={bodyGroupRef}>
          {/* Torso */}
          <RoundedBox
            args={[isPancake ? 0.68 : 0.46, isPancake ? 0.26 : 0.36, isPancake ? 0.72 : 0.62]}
            radius={0.12}
            position={[0, legHeight + (isPancake ? 0.13 : 0.18), 0]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              color={bodyColor}
              transparent={isGhost}
              opacity={isGhost ? 0.6 : 1}
              roughness={0.75}
            />
          </RoundedBox>

          {/* Belly patch */}
          <RoundedBox
            args={[0.3, 0.22, 0.42]}
            radius={0.08}
            position={[0, legHeight + 0.14, 0.08]}
          >
            <meshStandardMaterial color={pal.belly} roughness={0.8} />
          </RoundedBox>

          {/* Ragdoll fluffy neck ruff */}
          {isRagdoll && (
            <mesh position={[0, legHeight + 0.28, 0.22]} castShadow>
              <sphereGeometry args={[0.24, 14, 14]} />
              <meshStandardMaterial color="#ffffff" roughness={0.9} />
            </mesh>
          )}

          {/* Orange tabby stripes or Calico patch */}
          {breed === 'orange_tabby' && (
            <mesh position={[0, legHeight + 0.36, -0.04]}>
              <boxGeometry args={[0.36, 0.04, 0.1]} />
              <meshStandardMaterial color={pal.shade} />
            </mesh>
          )}
          {breed === 'hk_stray' && variant === 'calico' && (
            <mesh position={[0.16, legHeight + 0.24, -0.05]}>
              <sphereGeometry args={[0.14, 10, 10]} />
              <meshStandardMaterial color="#2d3136" />
            </mesh>
          )}

          {/* 4 Legs */}
          <mesh ref={legFLRef} position={[-0.14, legHeight / 2, 0.18]} castShadow>
            <cylinderGeometry args={[0.06, 0.055, legHeight, 10]} />
            <meshStandardMaterial color={pal.belly} />
          </mesh>
          <mesh ref={legFRRef} position={[0.14, legHeight / 2, 0.18]} castShadow>
            <cylinderGeometry args={[0.06, 0.055, legHeight, 10]} />
            <meshStandardMaterial color={pal.belly} />
          </mesh>
          <mesh ref={legBLRef} position={[-0.14, legHeight / 2, -0.18]} castShadow>
            <cylinderGeometry args={[0.06, 0.055, legHeight, 10]} />
            <meshStandardMaterial color={pal.belly} />
          </mesh>
          <mesh ref={legBRRef} position={[0.14, legHeight / 2, -0.18]} castShadow>
            <cylinderGeometry args={[0.06, 0.055, legHeight, 10]} />
            <meshStandardMaterial color={pal.belly} />
          </mesh>

          {/* Tail */}
          <group ref={tailRef} position={[0, legHeight + 0.22, -0.32]}>
            <mesh position={[0, 0.14, -0.08]} rotation={[-0.45, 0, 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.05, 0.34, 10]} />
              <meshStandardMaterial color={isRagdoll ? pal.shade : bodyColor} />
            </mesh>
          </group>

          {/* Head */}
          <group position={[0, legHeight + (isPancake ? 0.34 : 0.44), 0.26]}>
            <RoundedBox
              args={[isBritish ? 0.54 : 0.46, 0.4, 0.42]}
              radius={0.14}
              castShadow
            >
              <meshStandardMaterial
                color={bodyColor}
                transparent={isGhost}
                opacity={isGhost ? 0.6 : 1}
                roughness={0.75}
              />
            </RoundedBox>

            {/* Ragdoll seal-point face mask */}
            {isRagdoll && (
              <RoundedBox args={[0.3, 0.2, 0.08]} radius={0.05} position={[0, -0.02, 0.19]}>
                <meshStandardMaterial color={pal.shade} />
              </RoundedBox>
            )}

            {/* Ears */}
            <mesh
              position={[-0.16, 0.24, 0]}
              rotation={[0, 0, isSphynx ? 0.32 : 0.14]}
              castShadow
            >
              <coneGeometry args={[isSphynx ? 0.11 : 0.085, isSphynx ? 0.24 : 0.16, 4]} />
              <meshStandardMaterial color={isRagdoll ? pal.shade : bodyColor} />
            </mesh>
            <mesh
              position={[0.16, 0.24, 0]}
              rotation={[0, 0, isSphynx ? -0.32 : -0.14]}
              castShadow
            >
              <coneGeometry args={[isSphynx ? 0.11 : 0.085, isSphynx ? 0.24 : 0.16, 4]} />
              <meshStandardMaterial color={isRagdoll ? pal.shade : bodyColor} />
            </mesh>

            {/* Eyes */}
            <mesh position={[-0.1, 0.03, 0.21]}>
              <sphereGeometry args={[0.045, 10, 10]} />
              <meshStandardMaterial color={pal.eye} />
            </mesh>
            <mesh position={[0.1, 0.03, 0.21]}>
              <sphereGeometry args={[0.045, 10, 10]} />
              <meshStandardMaterial color={pal.eye} />
            </mesh>
            <mesh position={[-0.1, 0.03, 0.245]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshStandardMaterial color="#111111" />
            </mesh>
            <mesh position={[0.1, 0.03, 0.245]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshStandardMaterial color="#111111" />
            </mesh>

            {/* Pink Nose */}
            <mesh position={[0, -0.04, 0.22]}>
              <sphereGeometry args={[0.03, 8, 8]} />
              <meshStandardMaterial color="#e57d8a" />
            </mesh>

            {/* King Crown or Mini Crown */}
            {(isKing || equippedItem === 'crown_mini') && (
              <mesh position={[0, 0.26, 0]} castShadow>
                <cylinderGeometry args={[0.11, 0.08, 0.1, 6]} />
                <meshStandardMaterial color="#f7c833" metalness={0.4} roughness={0.3} />
              </mesh>
            )}

            {/* Sunglasses / Star Glasses */}
            {(equippedItem === 'sunglasses' || equippedItem === 'star_glasses') && (
              <group position={[0, 0.03, 0.24]}>
                <mesh position={[-0.1, 0, 0]}>
                  <boxGeometry args={[0.13, 0.08, 0.03]} />
                  <meshStandardMaterial color={equippedItem === 'star_glasses' ? '#f7c833' : '#141414'} />
                </mesh>
                <mesh position={[0.1, 0, 0]}>
                  <boxGeometry args={[0.13, 0.08, 0.03]} />
                  <meshStandardMaterial color={equippedItem === 'star_glasses' ? '#f7c833' : '#141414'} />
                </mesh>
                <mesh position={[0, 0.01, 0]}>
                  <boxGeometry args={[0.08, 0.02, 0.02]} />
                  <meshStandardMaterial color="#141414" />
                </mesh>
              </group>
            )}

            {/* Fish Headband */}
            {equippedItem === 'fish_headband' && (
              <mesh position={[0, 0.23, 0.04]} rotation={[0, 0, 0.15]}>
                <boxGeometry args={[0.22, 0.07, 0.07]} />
                <meshStandardMaterial color="#5998c5" />
              </mesh>
            )}

            {/* Detective Hat */}
            {equippedItem === 'detective_hat' && (
              <group position={[0, 0.22, 0]}>
                <mesh>
                  <cylinderGeometry args={[0.22, 0.22, 0.03, 12]} />
                  <meshStandardMaterial color="#70533b" />
                </mesh>
                <mesh position={[0, 0.07, 0]}>
                  <cylinderGeometry args={[0.14, 0.15, 0.12, 12]} />
                  <meshStandardMaterial color="#8d6a4c" />
                </mesh>
              </group>
            )}

            {/* RWB Scarf / Bowtie / Bell */}
            {equippedItem === 'rwb_scarf' && (
              <mesh position={[0, -0.19, 0.02]}>
                <cylinderGeometry args={[0.19, 0.2, 0.07, 12]} />
                <meshStandardMaterial color="#d93838" />
              </mesh>
            )}
            {equippedItem === 'bowtie' && (
              <mesh position={[0, -0.18, 0.16]}>
                <boxGeometry args={[0.16, 0.07, 0.05]} />
                <meshStandardMaterial color="#d63f3f" />
              </mesh>
            )}
            {equippedItem === 'bell' && (
              <mesh position={[0, -0.18, 0.17]}>
                <sphereGeometry args={[0.045, 10, 10]} />
                <meshStandardMaterial color="#f5c527" metalness={0.5} roughness={0.2} />
              </mesh>
            )}
          </group>
        </group>
      )}
    </group>
  );
};
