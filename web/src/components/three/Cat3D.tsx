'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { BREED_MAP } from '@/lib/gameData';
import type { AdultForm, BreedId, CatStage } from '@/lib/types';
import { playCatPurr } from '@/utils/soundHelper';
import { HeartParticles3D } from './HeartParticles3D';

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
  isOwnCat?: boolean;
  bubbleText?: string | null;
  initialPos?: [number, number, number];
  bounds?: [number, number];
  otherPositions?: Array<[number, number]>;
  positionRef?: React.MutableRefObject<THREE.Vector3>;
  onPet?: () => void;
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
      return { body: '#7c8d9e', shade: '#5c6c7c', belly: '#b2c0ce', earInner: '#f3b3be', eye: '#e59a1a' };
    case 'ragdoll':
      return { body: '#fbf6ec', shade: '#4d3a30', belly: '#ffffff', earInner: '#f3b8c2', eye: '#3ba6eb' };
    case 'orange_tabby':
      return { body: '#ee8c3a', shade: '#bc5c16', belly: '#fff6e7', earInner: '#f7b2ad', eye: '#4f962b' };
    case 'sphynx':
      return { body: '#f5beb6', shade: '#d9938b', belly: '#fde0db', earInner: '#eb9b95', eye: '#59a66b' };
    case 'munchkin':
      return { body: '#d4a36e', shade: '#a67340', belly: '#fcf0df', earInner: '#f5b8b5', eye: '#478d3e' };
    case 'hk_stray':
    default:
      if (variant === 'calico') {
        return { body: '#fcf8f0', shade: '#e38033', belly: '#ffffff', earInner: '#f4b3b8', eye: '#477d2f' };
      }
      return { body: '#2f343a', shade: '#191b1f', belly: '#f7f7f7', earInner: '#e8a2a6', eye: '#dfa924' };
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
  isOwnCat = false,
  bubbleText = null,
  initialPos = [0, 0, 0],
  bounds = [1.4, 1.4],
  otherPositions = [],
  positionRef,
  onPet,
  onClick,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const legFLRef = useRef<THREE.Group>(null);
  const legFRRef = useRef<THREE.Group>(null);
  const legBLRef = useRef<THREE.Group>(null);
  const legBRRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);

  const posRef = useRef(new THREE.Vector3(initialPos[0], 0, initialPos[2]));
  const targetRef = useRef(new THREE.Vector3(initialPos[0], 0, initialPos[2]));
  const waitTimerRef = useRef(1.2 + Math.random() * 2);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const petTimeoutRef = useRef<number | null>(null);

  const [isPetting, setIsPetting] = useState(false);
  const [heartBurst, setHeartBurst] = useState(0);

  useEffect(() => {
    return () => {
      if (petTimeoutRef.current) window.clearTimeout(petTimeoutRef.current);
      document.body.style.cursor = 'auto';
    };
  }, []);

  const pal = useMemo(() => getCatPalette(breed, variant), [breed, variant]);
  const isGhost = activeEffect === 'ghost';
  const isRainbow = activeEffect === 'rainbow';
  const isGiant = activeEffect === 'giant';
  const isCatnip = activeEffect === 'catnip_high';
  const isCucumber = activeEffect === 'cucumber_shock' || isShocked;

  const stageScale =
    stage === 'kitten' ? 0.74 : stage === 'teen' ? 0.88 : isGiant ? 1.32 : 1.0;
  const isPancake = stage === 'adult' && adultForm === 'pancake';
  const isKing = stage === 'adult' && adultForm === 'king';
  const isMunchkin = breed === 'munchkin';
  const isSphynx = breed === 'sphynx';
  const isBritish = breed === 'british_shorthair';
  const isRagdoll = breed === 'ragdoll';

  const legHeight = isMunchkin ? 0.11 : 0.2;

  const triggerPetting = () => {
    playCatPurr();
    setIsPetting(true);
    setHeartBurst((b) => b + 1);
    if (petTimeoutRef.current) window.clearTimeout(petTimeoutRef.current);
    petTimeoutRef.current = window.setTimeout(() => {
      setIsPetting(false);
    }, 2500);
    onPet?.();
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const start = pointerDownPosRef.current;
    pointerDownPosRef.current = null;
    if (!start) return;
    const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (dist < 6) {
      if (isOwnCat) {
        triggerPetting();
      } else {
        onClick?.();
      }
    }
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const root = rootRef.current;
    const bodyG = bodyGroupRef.current;
    const headG = headGroupRef.current;
    if (!root || !bodyG) return;

    if (stage === 'egg') {
      root.position.set(posRef.current.x, 0.3, posRef.current.z);
      root.rotation.z = Math.sin(t * 3.5) * 0.12;
      if (positionRef) positionRef.current.copy(root.position);
      return;
    }

    let moving = false;
    if (!isSleeping && !isCucumber && !isPetting) {
      const dist = posRef.current.distanceTo(targetRef.current);
      if (dist < 0.08) {
        waitTimerRef.current -= dt;
        if (waitTimerRef.current <= 0) {
          const nx = (Math.random() * 2 - 1) * bounds[0];
          const nz = (Math.random() * 2 - 1) * bounds[1];
          targetRef.current.set(nx, 0, nz);
          waitTimerRef.current = 2.0 + Math.random() * 2.5;
        }
      } else {
        const nearOther = otherPositions.some(
          ([ox, oz]) => Math.hypot(ox - posRef.current.x, oz - posRef.current.z) < 0.58
        );
        if (!nearOther || dist > 0.85) {
          moving = true;
          const dir = targetRef.current.clone().sub(posRef.current).normalize();
          const speed = isMunchkin ? 0.68 : 0.58;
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

    let jumpY = 0;
    if (isCucumber) jumpY = Math.abs(Math.sin(t * 10)) * 0.42;
    if (isCatnip) root.rotation.y += dt * 6;

    root.position.set(posRef.current.x, jumpY, posRef.current.z);
    if (positionRef) positionRef.current.copy(root.position);

    if (isSleeping) {
      bodyG.rotation.z = Math.PI / 2.2;
      bodyG.position.y = 0.18;
    } else {
      bodyG.rotation.z = moving && isMunchkin ? Math.sin(t * 12) * 0.09 : 0;
      bodyG.position.y = moving ? Math.abs(Math.sin(t * 10)) * 0.03 : Math.sin(t * 2.5) * 0.015;
    }

    // Affectionate head tilt during petting
    if (headG) {
      const targetTilt = isPetting ? Math.sin(t * 4) * 0.15 + 0.12 : 0;
      headG.rotation.z += (targetTilt - headG.rotation.z) * Math.min(1, dt * 8);
    }

    // 4-leg swing
    const swing = moving ? Math.sin(t * 11) * 0.48 : 0;
    if (legFLRef.current) legFLRef.current.rotation.x = swing;
    if (legBRRef.current) legBRRef.current.rotation.x = swing;
    if (legFRRef.current) legFRRef.current.rotation.x = -swing;
    if (legBLRef.current) legBLRef.current.rotation.x = -swing;

    // Rapid excited tail wag when petting
    if (tailRef.current) {
      tailRef.current.rotation.z = isPetting
        ? Math.sin(t * 15) * 0.7
        : Math.sin(t * (moving ? 8 : 3)) * 0.28;
    }
  });

  const bodyColor = isRainbow
    ? `hsl(${(Date.now() / 20) % 360}, 75%, 65%)`
    : pal.body;

  return (
    <group
      ref={rootRef}
      scale={[stageScale, stageScale, stageScale]}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* 3D Extruded Pink Heart Particles */}
      <HeartParticles3D burstTrigger={heartBurst} originY={1.3} />

      {/* Mini Frosted Capsule Nameplate (high above head, never blocks face) */}
      <Html position={[0, stage === 'egg' ? 0.95 : 1.65, 0]} center distanceFactor={6}>
        <div className="pointer-events-none select-none flex flex-col items-center gap-0.5 whitespace-nowrap">
          {bubbleText && (
            <div className="px-2 py-0.5 rounded-full bg-white/90 text-stone-800 text-[10px] font-bold shadow-sm backdrop-blur-sm border border-stone-300">
              {bubbleText}
            </div>
          )}
          {isSleeping && (
            <div className="text-[10px] font-black text-amber-200 animate-bounce">Zzz</div>
          )}
          <div className="text-[10px] px-2 py-0.5 rounded-full bg-white/85 text-stone-800 shadow-sm backdrop-blur-sm font-bold">
            {name} · {BREED_MAP[breed]?.shortName}
          </div>
        </div>
      </Html>

      {stage === 'egg' ? (
        <mesh castShadow>
          <sphereGeometry args={[0.28, 24, 24]} />
          <meshStandardMaterial color={pal.belly} roughness={0.85} metalness={0.02} />
        </mesh>
      ) : (
        <group ref={bodyGroupRef}>
          {/* Compact Chibi Torso (1.3:1 head-to-body ratio) */}
          <RoundedBox
            args={[isPancake ? 0.56 : 0.38, isPancake ? 0.22 : 0.3, isPancake ? 0.58 : 0.46]}
            radius={0.13}
            position={[0, legHeight + (isPancake ? 0.11 : 0.15), 0]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              color={bodyColor}
              transparent={isGhost}
              opacity={isGhost ? 0.62 : 1}
              roughness={0.85}
              metalness={0.02}
            />
          </RoundedBox>

          {/* Soft Belly */}
          <mesh position={[0, legHeight + 0.13, 0.08]} scale={[1, 0.85, 1.15]}>
            <sphereGeometry args={[0.16, 18, 18]} />
            <meshStandardMaterial color={pal.belly} roughness={0.88} metalness={0.02} />
          </mesh>

          {/* Ragdoll Fluffy Neck Ruff */}
          {isRagdoll && (
            <mesh position={[0, legHeight + 0.26, 0.18]} castShadow>
              <sphereGeometry args={[0.22, 20, 20]} />
              <meshStandardMaterial color="#ffffff" roughness={0.9} />
            </mesh>
          )}

          {/* Orange Tabby Stripes / Calico Patches */}
          {breed === 'orange_tabby' && (
            <>
              <mesh position={[0, legHeight + 0.3, -0.02]}>
                <boxGeometry args={[0.3, 0.035, 0.07]} />
                <meshStandardMaterial color={pal.shade} roughness={0.85} />
              </mesh>
              <mesh position={[0, legHeight + 0.29, -0.14]}>
                <boxGeometry args={[0.26, 0.035, 0.07]} />
                <meshStandardMaterial color={pal.shade} roughness={0.85} />
              </mesh>
            </>
          )}
          {breed === 'hk_stray' && variant === 'calico' && (
            <mesh position={[0.13, legHeight + 0.2, -0.04]}>
              <sphereGeometry args={[0.12, 14, 14]} />
              <meshStandardMaterial color="#2d3136" roughness={0.85} />
            </mesh>
          )}

          {/* 4 Legs with Pink Paw Pads */}
          {[
            { ref: legFLRef, pos: [-0.12, legHeight / 2, 0.15] as [number, number, number] },
            { ref: legFRRef, pos: [0.12, legHeight / 2, 0.15] as [number, number, number] },
            { ref: legBLRef, pos: [-0.12, legHeight / 2, -0.15] as [number, number, number] },
            { ref: legBRRef, pos: [0.12, legHeight / 2, -0.15] as [number, number, number] },
          ].map((leg, i) => (
            <group key={i} ref={leg.ref} position={leg.pos}>
              <mesh castShadow>
                <cylinderGeometry args={[0.055, 0.05, legHeight, 14]} />
                <meshStandardMaterial color={pal.belly} roughness={0.85} />
              </mesh>
              <mesh position={[0, -legHeight / 2 + 0.01, 0.01]}>
                <sphereGeometry args={[0.035, 10, 10]} />
                <meshStandardMaterial color="#f497b6" roughness={0.8} />
              </mesh>
            </group>
          ))}

          {/* Plump Wagging Tail */}
          <group ref={tailRef} position={[0, legHeight + 0.18, -0.24]}>
            <mesh position={[0, 0.13, -0.07]} rotation={[-0.48, 0, 0]} castShadow>
              <capsuleGeometry args={[0.048, 0.22, 8, 12]} />
              <meshStandardMaterial color={isRagdoll ? pal.shade : bodyColor} roughness={0.85} />
            </mesh>
          </group>

          {/* Chibi Big Head (1.3x body width) */}
          <group ref={headGroupRef} position={[0, legHeight + (isPancake ? 0.34 : 0.44), 0.16]}>
            <mesh scale={[isBritish ? 1.12 : 1.02, 0.92, 0.96]} castShadow>
              <sphereGeometry args={[0.28, 28, 28]} />
              <meshStandardMaterial
                color={bodyColor}
                transparent={isGhost}
                opacity={isGhost ? 0.62 : 1}
                roughness={0.85}
                metalness={0.02}
              />
            </mesh>

            {/* Puffy Chubby Cheeks (發腮臉頰) */}
            <mesh position={[-0.14, -0.06, 0.18]} scale={[1.1, 0.85, 0.85]}>
              <sphereGeometry args={[isBritish ? 0.115 : 0.095, 16, 16]} />
              <meshStandardMaterial color={bodyColor} roughness={0.85} />
            </mesh>
            <mesh position={[0.14, -0.06, 0.18]} scale={[1.1, 0.85, 0.85]}>
              <sphereGeometry args={[isBritish ? 0.115 : 0.095, 16, 16]} />
              <meshStandardMaterial color={bodyColor} roughness={0.85} />
            </mesh>

            {/* Ragdoll Seal-Point Mask */}
            {isRagdoll && (
              <mesh position={[0, -0.01, 0.21]} scale={[1.1, 0.78, 0.45]}>
                <sphereGeometry args={[0.15, 18, 18]} />
                <meshStandardMaterial color={pal.shade} roughness={0.85} />
              </mesh>
            )}

            {/* Ears + Pink Inner Ear */}
            {[-1, 1].map((side) => (
              <group
                key={side}
                position={[side * 0.17, 0.22, 0]}
                rotation={[0, 0, -side * (isSphynx ? 0.38 : 0.18)]}
              >
                <mesh castShadow>
                  <coneGeometry args={[isSphynx ? 0.11 : 0.085, isSphynx ? 0.24 : 0.17, 14]} />
                  <meshStandardMaterial color={isRagdoll ? pal.shade : bodyColor} roughness={0.85} />
                </mesh>
                <mesh position={[0, -0.01, 0.032]}>
                  <coneGeometry args={[isSphynx ? 0.068 : 0.05, isSphynx ? 0.16 : 0.11, 10]} />
                  <meshStandardMaterial color={pal.earInner} roughness={0.85} />
                </mesh>
              </group>
            ))}

            {/* Eyes: Happy Squint (^ ^) when Petting vs Soulful Sparkling Eyes */}
            {isPetting ? (
              <>
                <mesh position={[-0.1, 0.03, 0.25]} rotation={[0, 0, 0.25]}>
                  <torusGeometry args={[0.042, 0.012, 8, 16, Math.PI]} />
                  <meshStandardMaterial color="#203018" />
                </mesh>
                <mesh position={[0.1, 0.03, 0.25]} rotation={[0, 0, -0.25]}>
                  <torusGeometry args={[0.042, 0.012, 8, 16, Math.PI]} />
                  <meshStandardMaterial color="#203018" />
                </mesh>
              </>
            ) : (
              [-1, 1].map((side) => (
                <group key={side} position={[side * 0.1, 0.03, 0.24]}>
                  {/* Iris */}
                  <mesh>
                    <sphereGeometry args={[0.05, 14, 14]} />
                    <meshStandardMaterial color={pal.eye} roughness={0.35} />
                  </mesh>
                  {/* Pupil */}
                  <mesh position={[0, 0, 0.032]}>
                    <sphereGeometry args={[0.03, 12, 12]} />
                    <meshStandardMaterial color="#111111" roughness={0.2} />
                  </mesh>
                  {/* Emissive White Soul Highlight */}
                  <mesh position={[0.015, 0.016, 0.052]}>
                    <sphereGeometry args={[0.013, 8, 8]} />
                    <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1.2} />
                  </mesh>
                </group>
              ))
            )}

            {/* Pink Inverted-Triangle Nose */}
            <mesh position={[0, -0.04, 0.265]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.028, 0.032, 3]} />
              <meshStandardMaterial color="#f27a96" roughness={0.7} />
            </mesh>

            {/* 2 Fine 3D Whiskers per Side */}
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.2, -0.05, 0.21]}>
                <mesh rotation={[0, 0, side * 0.12]}>
                  <boxGeometry args={[0.14, 0.006, 0.006]} />
                  <meshStandardMaterial color="#ffffff" />
                </mesh>
                <mesh position={[0, -0.025, 0]} rotation={[0, 0, -side * 0.1]}>
                  <boxGeometry args={[0.13, 0.006, 0.006]} />
                  <meshStandardMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}

            {/* King / Mini Crown */}
            {(isKing || equippedItem === 'crown_mini') && (
              <mesh position={[0, 0.28, 0]} castShadow>
                <cylinderGeometry args={[0.11, 0.08, 0.1, 6]} />
                <meshStandardMaterial color="#f7c833" metalness={0.4} roughness={0.3} />
              </mesh>
            )}

            {/* Sunglasses / Star Glasses */}
            {(equippedItem === 'sunglasses' || equippedItem === 'star_glasses') && (
              <group position={[0, 0.03, 0.28]}>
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

            {equippedItem === 'fish_headband' && (
              <mesh position={[0, 0.26, 0.04]} rotation={[0, 0, 0.15]}>
                <boxGeometry args={[0.22, 0.07, 0.07]} />
                <meshStandardMaterial color="#5998c5" />
              </mesh>
            )}

            {equippedItem === 'detective_hat' && (
              <group position={[0, 0.25, 0]}>
                <mesh>
                  <cylinderGeometry args={[0.22, 0.22, 0.03, 14]} />
                  <meshStandardMaterial color="#70533b" />
                </mesh>
                <mesh position={[0, 0.07, 0]}>
                  <cylinderGeometry args={[0.14, 0.15, 0.12, 14]} />
                  <meshStandardMaterial color="#8d6a4c" />
                </mesh>
              </group>
            )}

            {equippedItem === 'rwb_scarf' && (
              <mesh position={[0, -0.22, 0.02]}>
                <cylinderGeometry args={[0.18, 0.19, 0.07, 14]} />
                <meshStandardMaterial color="#d93838" />
              </mesh>
            )}
            {equippedItem === 'bowtie' && (
              <mesh position={[0, -0.2, 0.16]}>
                <boxGeometry args={[0.16, 0.07, 0.05]} />
                <meshStandardMaterial color="#d63f3f" />
              </mesh>
            )}
            {equippedItem === 'bell' && (
              <mesh position={[0, -0.2, 0.17]}>
                <sphereGeometry args={[0.045, 12, 12]} />
                <meshStandardMaterial color="#f5c527" metalness={0.5} roughness={0.2} />
              </mesh>
            )}
          </group>
        </group>
      )}
    </group>
  );
};
