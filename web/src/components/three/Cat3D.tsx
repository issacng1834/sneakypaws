'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { BREED_MAP } from '@/lib/gameData';
import type { IntimacyActionId } from '@/lib/intimacy';
import type { AdultForm, BreedId, CatStage } from '@/lib/types';
import { playCatPurr } from '@/utils/soundHelper';
import { HeartParticles3D } from './HeartParticles3D';
import {
  createOrganicCatTorsoGeometry,
  getAnimeEyeTexture,
  getToonGradientMap,
} from './toonUtils';

export type CatBehaviorState =
  | 'walk'
  | 'trot'
  | 'sit'
  | 'loaf'
  | 'groom_face'
  | 'stretch'
  | 'sleep_curl'
  | 'sleep_side'
  | 'hunt_crouch'
  | 'pounce'
  | 'eat'
  | 'pet_purr'
  | 'brush_bliss'
  | 'intimacy_knead'
  | 'intimacy_belly'
  | 'intimacy_spin';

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
  interactionMode?: 'idle' | 'feather' | 'laser' | 'brush';
  toyTargetRef?: React.MutableRefObject<THREE.Vector3 | null>;
  toyActive?: boolean;
  foodBowlPos?: [number, number, number];
  feedingTrigger?: number;
  forcedAction?: IntimacyActionId | null;
  intimacyLevel?: number;
  friendPosRef?: React.MutableRefObject<THREE.Vector3>;
  socialMode?: 'none' | 'sofa_rest' | 'chase_leader' | 'chase_follower' | 'nuzzle';
  sofaSeatPos?: [number, number, number];
  onPet?: () => void;
  onClick?: () => void;
  onToyCatch?: () => void;
  onBrushStroke?: (worldPoint: THREE.Vector3) => void;
  onBehaviorChange?: (label: string) => void;
}

interface CatPalette {
  body: string;
  shade: string;
  belly: string;
  earInner: string;
  eye: string;
  rim: string;
}

const BEHAVIOR_LABELS: Record<CatBehaviorState, string> = {
  walk: '散步巡邏中',
  trot: '輕快小跑中',
  sit: '優雅端坐搖尾',
  loaf: '變成貓咪麵包 🍞',
  groom_face: '舉爪抹臉洗漱中',
  stretch: '弓背伸懶腰～',
  sleep_curl: '捲成毛球熟睡中 💤',
  sleep_side: '側躺呼呼大睡 💤',
  hunt_crouch: '鎖定獵物！搖屁股蓄力中',
  pounce: '飛撲抓捕！🐾',
  eat: '埋頭大口食飯中 🥣',
  pet_purr: '呼嚕呼嚕好舒服～',
  brush_bliss: '梳毛梳到眯眯眼 ✨',
  intimacy_knead: '幸福踩奶中 🐾',
  intimacy_belly: '翻肚求摸摸 💖',
  intimacy_spin: '開心轉圈圈撒嬌 ✨',
};

function getCatPalette(breed: BreedId, variant: string): CatPalette {
  switch (breed) {
    case 'british_shorthair':
      return {
        body: '#7f91a3',
        shade: '#586878',
        belly: '#bcc9d6',
        earInner: '#f4b6c2',
        eye: '#e89b1e',
        rim: '#d9ecff',
      };
    case 'ragdoll':
      return {
        body: '#fcf7ee',
        shade: '#4c382e',
        belly: '#ffffff',
        earInner: '#f4bbc5',
        eye: '#42a9ee',
        rim: '#fffaf0',
      };
    case 'orange_tabby':
      return {
        body: '#ef9242',
        shade: '#be5f1a',
        belly: '#fff5e4',
        earInner: '#f7b4af',
        eye: '#569c31',
        rim: '#ffe7c7',
      };
    case 'sphynx':
      return {
        body: '#f5c0b8',
        shade: '#d69088',
        belly: '#fde2dd',
        earInner: '#eb9d97',
        eye: '#5ca86e',
        rim: '#fff0ed',
      };
    case 'munchkin':
      return {
        body: '#d8a673',
        shade: '#a5713d',
        belly: '#fdf1df',
        earInner: '#f5b8b5',
        eye: '#4c9442',
        rim: '#ffeed8',
      };
    case 'hk_stray':
    default:
      if (variant === 'calico') {
        return {
          body: '#fcf8f0',
          shade: '#e27f32',
          belly: '#ffffff',
          earInner: '#f4b4b9',
          eye: '#4b8333',
          rim: '#fff6e8',
        };
      }
      return {
        body: '#2d3238',
        shade: '#181b1f',
        belly: '#f8f8f8',
        earInner: '#e9a3a8',
        eye: '#e3ac26',
        rim: '#cde3ff',
      };
  }
}

const TAIL_RADIAL_SEGMENTS = 8;
const TAIL_TUBULAR_SEGMENTS = 18;

/**
 * Build a pre-allocated tapered tube geometry for real-time CatmullRomCurve3 tail updates.
 */
function createTailTubeGeometry(): THREE.BufferGeometry {
  const dummyPts = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(0, i * 0.08, -i * 0.06));
  const curve = new THREE.CatmullRomCurve3(dummyPts);
  const geom = new THREE.TubeGeometry(curve, TAIL_TUBULAR_SEGMENTS, 0.04, TAIL_RADIAL_SEGMENTS, false);
  return geom;
}

function updateTailTubeGeometry(
  geom: THREE.BufferGeometry,
  points: THREE.Vector3[],
  baseRadius: number,
  tipRadius: number
) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(TAIL_TUBULAR_SEGMENTS, false);
  const posAttr = geom.attributes.position as THREE.BufferAttribute;
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  let idx = 0;
  for (let i = 0; i <= TAIL_TUBULAR_SEGMENTS; i++) {
    const u = i / TAIL_TUBULAR_SEGMENTS;
    curve.getPointAt(u, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    const radius = THREE.MathUtils.lerp(baseRadius, tipRadius, Math.pow(u, 0.85));

    for (let j = 0; j <= TAIL_RADIAL_SEGMENTS; j++) {
      const v = (j / TAIL_RADIAL_SEGMENTS) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      vertex.x = P.x + radius * (cos * N.x + sin * B.x);
      vertex.y = P.y + radius * (cos * N.y + sin * B.y);
      vertex.z = P.z + radius * (cos * N.z + sin * B.z);
      posAttr.setXYZ(idx, vertex.x, vertex.y, vertex.z);
      idx++;
    }
  }
  posAttr.needsUpdate = true;
  geom.computeVertexNormals();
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
  interactionMode = 'idle',
  toyTargetRef,
  toyActive = false,
  foodBowlPos = [-0.9, 0, 1.38],
  feedingTrigger = 0,
  forcedAction = null,
  intimacyLevel = 1,
  friendPosRef,
  socialMode = 'none',
  sofaSeatPos,
  onPet,
  onClick,
  onToyCatch,
  onBrushStroke,
  onBehaviorChange,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const earLRef = useRef<THREE.Group>(null);
  const earRRef = useRef<THREE.Group>(null);
  const eyeLRef = useRef<THREE.Group>(null);
  const eyeRRef = useRef<THREE.Group>(null);
  const pupilLRef = useRef<THREE.Mesh>(null);
  const pupilRRef = useRef<THREE.Mesh>(null);
  const squintRef = useRef<THREE.Group>(null);

  const hipFLRef = useRef<THREE.Group>(null);
  const kneeFLRef = useRef<THREE.Group>(null);
  const hipFRRef = useRef<THREE.Group>(null);
  const kneeFRRef = useRef<THREE.Group>(null);
  const hipBLRef = useRef<THREE.Group>(null);
  const kneeBLRef = useRef<THREE.Group>(null);
  const hipBRRef = useRef<THREE.Group>(null);
  const kneeBRRef = useRef<THREE.Group>(null);

  const posRef = useRef(new THREE.Vector3(initialPos[0], 0, initialPos[2]));
  const targetRef = useRef(new THREE.Vector3(initialPos[0], 0, initialPos[2]));
  const behaviorRef = useRef<CatBehaviorState>('sit');
  const behaviorTimerRef = useRef(2.8 + Math.random() * 2.5);
  const lastReportedBehaviorRef = useRef<string>('');

  const blinkTimerRef = useRef(2.0 + Math.random() * 3.0);
  const blinkProgressRef = useRef(0);
  const earTwitchLRef = useRef(0);
  const earTwitchRRef = useRef(0);
  const nextEarTimerRef = useRef(1.5 + Math.random() * 3.0);
  const huntChargeRef = useRef(0);
  const pouncePhaseRef = useRef(0);
  const pounceStartRef = useRef(new THREE.Vector3());
  const pounceTargetRef = useRef(new THREE.Vector3());
  const eatTimerRef = useRef(0);
  const lastFeedTriggerRef = useRef(feedingTrigger);
  const forcedTimerRef = useRef(0);
  const lastForcedActionRef = useRef<IntimacyActionId | null>(null);

  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const isBrushingRef = useRef(false);
  const lastBrushSoundRef = useRef(0);
  const lastBrushParticleRef = useRef(0);
  const petTimeoutRef = useRef<number | null>(null);

  const [isPetting, setIsPetting] = useState(false);
  const [heartBurst, setHeartBurst] = useState(0);

  const gradientMap = useMemo(() => getToonGradientMap(), []);
  const pal = useMemo(() => getCatPalette(breed, variant), [breed, variant]);
  const eyeTexture = useMemo(() => getAnimeEyeTexture(pal.eye), [pal.eye]);
  const torsoGeometry = useMemo(() => createOrganicCatTorsoGeometry(), []);
  const tailGeometry = useMemo(() => createTailTubeGeometry(), []);
  const tailPoints = useMemo(
    () => Array.from({ length: 6 }, () => new THREE.Vector3()),
    []
  );

  useEffect(() => {
    return () => {
      if (petTimeoutRef.current) window.clearTimeout(petTimeoutRef.current);
      document.body.style.cursor = 'auto';
    };
  }, []);

  useEffect(() => {
    if (feedingTrigger > lastFeedTriggerRef.current) {
      lastFeedTriggerRef.current = feedingTrigger;
      eatTimerRef.current = 4.6;
      behaviorRef.current = 'eat';
    }
  }, [feedingTrigger]);

  useEffect(() => {
    if (forcedAction && forcedAction !== lastForcedActionRef.current) {
      lastForcedActionRef.current = forcedAction;
      forcedTimerRef.current = 3.8;
      behaviorRef.current = forcedAction;
      setHeartBurst((b) => b + 1);
      playCatPurr();
    } else if (!forcedAction) {
      lastForcedActionRef.current = null;
    }
  }, [forcedAction]);

  const isGhost = activeEffect === 'ghost';
  const isRainbow = activeEffect === 'rainbow';
  const isGiant = activeEffect === 'giant';
  const isCatnip = activeEffect === 'catnip_high';
  const isCucumber = activeEffect === 'cucumber_shock' || isShocked;

  const stageScale =
    stage === 'kitten' ? 0.74 : stage === 'teen' ? 0.88 : isGiant ? 1.3 : 1.0;
  const isPancake = stage === 'adult' && adultForm === 'pancake';
  const isKing = stage === 'adult' && adultForm === 'king';
  const isMunchkin = breed === 'munchkin';
  const isSphynx = breed === 'sphynx';
  const isBritish = breed === 'british_shorthair';
  const isRagdoll = breed === 'ragdoll';
  const isTuxedo = breed === 'hk_stray' && variant !== 'calico';
  const isCalico = breed === 'hk_stray' && variant === 'calico';

  const upperLen = isMunchkin ? 0.065 : 0.115;
  const lowerLen = isMunchkin ? 0.055 : 0.105;
  const standingHipY = upperLen + lowerLen + 0.015;

  const triggerPetting = () => {
    playCatPurr();
    setIsPetting(true);
    setHeartBurst((b) => b + 1);
    if (petTimeoutRef.current) window.clearTimeout(petTimeoutRef.current);
    petTimeoutRef.current = window.setTimeout(() => {
      setIsPetting(false);
    }, 2400);
    onPet?.();
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    if (interactionMode === 'brush' && isOwnCat) {
      isBrushingRef.current = true;
      const now = Date.now();
      if (now - lastBrushSoundRef.current > 2400) {
        lastBrushSoundRef.current = now;
        playCatPurr();
      }
      onBrushStroke?.(e.point.clone());
    }
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (interactionMode === 'brush' && isBrushingRef.current && isOwnCat) {
      e.stopPropagation();
      const now = Date.now();
      if (now - lastBrushParticleRef.current > 95) {
        lastBrushParticleRef.current = now;
        onBrushStroke?.(e.point.clone());
      }
      if (now - lastBrushSoundRef.current > 2400) {
        lastBrushSoundRef.current = now;
        playCatPurr();
      }
    }
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    isBrushingRef.current = false;
    const start = pointerDownPosRef.current;
    pointerDownPosRef.current = null;
    if (!start) return;
    if (interactionMode === 'brush') return;
    const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (dist < 7) {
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
    const torsoG = torsoRef.current;
    const headG = headGroupRef.current;
    if (!root || !bodyG) return;

    if (stage === 'egg') {
      root.position.set(posRef.current.x, 0.3, posRef.current.z);
      root.rotation.z = Math.sin(t * 3.5) * 0.12;
      if (positionRef) positionRef.current.copy(root.position);
      return;
    }

    let curState: CatBehaviorState = behaviorRef.current;
    const hasToy = Boolean(isOwnCat && toyActive && toyTargetRef?.current);

    if (isSleeping) {
      curState = 'sleep_curl';
    } else if (isBrushingRef.current || (interactionMode === 'brush' && isPetting)) {
      curState = 'brush_bliss';
    } else if (forcedTimerRef.current > 0 && forcedAction) {
      forcedTimerRef.current -= dt;
      curState = forcedAction;
    } else if (eatTimerRef.current > 0) {
      eatTimerRef.current -= dt;
      curState = 'eat';
    } else if (hasToy && toyTargetRef?.current) {
      const toyPos = toyTargetRef.current;
      const dx = toyPos.x - posRef.current.x;
      const dz = toyPos.z - posRef.current.z;
      const flatDist = Math.hypot(dx, dz);

      if (curState === 'pounce') {
        pouncePhaseRef.current += dt * 2.7;
        if (pouncePhaseRef.current >= 1) {
          pouncePhaseRef.current = 0;
          curState = 'sit';
          behaviorRef.current = 'sit';
          huntChargeRef.current = 0;
          setHeartBurst((b) => b + 1);
          onToyCatch?.();
        }
      } else if (flatDist < 0.72 && toyPos.y < 0.85) {
        if (curState !== 'hunt_crouch') {
          curState = 'hunt_crouch';
          huntChargeRef.current = 0;
        }
        huntChargeRef.current += dt;
        if (huntChargeRef.current >= 0.78) {
          curState = 'pounce';
          pouncePhaseRef.current = 0;
          pounceStartRef.current.copy(posRef.current);
          pounceTargetRef.current.set(
            THREE.MathUtils.clamp(toyPos.x, -bounds[0], bounds[0]),
            0,
            THREE.MathUtils.clamp(toyPos.z, -bounds[1], bounds[1])
          );
        }
      } else {
        curState = flatDist > 1.25 ? 'trot' : 'hunt_crouch';
        if (curState === 'hunt_crouch') {
          huntChargeRef.current += dt * 0.5;
          if (huntChargeRef.current > 0.65) {
            curState = 'trot';
          }
        }
      }
      behaviorRef.current = curState;
    } else if (isPetting) {
      curState = 'pet_purr';
    } else if (socialMode === 'sofa_rest' && sofaSeatPos) {
      targetRef.current.set(sofaSeatPos[0], 0, sofaSeatPos[2]);
      const dist = Math.hypot(
        sofaSeatPos[0] - posRef.current.x,
        sofaSeatPos[2] - posRef.current.z
      );
      curState = dist > 0.14 ? 'trot' : 'loaf';
      behaviorRef.current = curState;
    } else if (socialMode === 'chase_follower' && friendPosRef) {
      const fx = friendPosRef.current.x;
      const fz = friendPosRef.current.z;
      const dist = Math.hypot(fx - posRef.current.x, fz - posRef.current.z);
      targetRef.current.set(
        THREE.MathUtils.clamp(fx - 0.35, -bounds[0], bounds[0]),
        0,
        THREE.MathUtils.clamp(fz - 0.35, -bounds[1], bounds[1])
      );
      curState = dist > 0.55 ? 'trot' : 'sit';
      behaviorRef.current = curState;
    } else if (socialMode === 'nuzzle' && friendPosRef) {
      const fx = friendPosRef.current.x;
      const fz = friendPosRef.current.z;
      const dist = Math.hypot(fx - posRef.current.x, fz - posRef.current.z);
      if (dist > 0.55) {
        targetRef.current.set(fx, 0, fz);
        curState = 'walk';
      } else {
        curState = 'sit';
      }
      behaviorRef.current = curState;
    } else {
      behaviorTimerRef.current -= dt;
      if (behaviorTimerRef.current <= 0) {
        const prev = behaviorRef.current;
        if (prev === 'walk' || prev === 'trot') {
          const r = Math.random();
          if (r < 0.3) curState = 'sit';
          else if (r < 0.55) curState = 'loaf';
          else if (r < 0.72) curState = 'groom_face';
          else if (r < 0.85) curState = 'stretch';
          else curState = 'sleep_curl';
          behaviorTimerRef.current = 3.2 + Math.random() * 3.5;
        } else if (prev === 'stretch') {
          curState = 'walk';
          targetRef.current.set(
            (Math.random() * 2 - 1) * bounds[0],
            0,
            (Math.random() * 2 - 1) * bounds[1]
          );
          behaviorTimerRef.current = 3.5 + Math.random() * 2.5;
        } else {
          const r = Math.random();
          if (r < 0.52 || socialMode === 'chase_leader') {
            curState = socialMode === 'chase_leader' || Math.random() < 0.25 ? 'trot' : 'walk';
            targetRef.current.set(
              (Math.random() * 2 - 1) * bounds[0],
              0,
              (Math.random() * 2 - 1) * bounds[1]
            );
            behaviorTimerRef.current = 3.5 + Math.random() * 3.0;
          } else if (r < 0.72) {
            curState = 'loaf';
            behaviorTimerRef.current = 4.0 + Math.random() * 3.5;
          } else if (r < 0.86) {
            curState = 'groom_face';
            behaviorTimerRef.current = 3.2 + Math.random() * 2.0;
          } else {
            curState = Math.random() < 0.5 ? 'sleep_side' : 'sleep_curl';
            behaviorTimerRef.current = 4.5 + Math.random() * 3.0;
          }
        }
        behaviorRef.current = curState;
      }
    }

    if (isOwnCat && onBehaviorChange) {
      const label = BEHAVIOR_LABELS[curState];
      if (label !== lastReportedBehaviorRef.current) {
        lastReportedBehaviorRef.current = label;
        onBehaviorChange(label);
      }
    }

    let moving = false;
    let moveSpeed = 0;

    if (curState === 'eat') {
      const bowlApproachX = foodBowlPos[0] + 0.34;
      const bowlApproachZ = foodBowlPos[2] - 0.16;
      const dx = bowlApproachX - posRef.current.x;
      const dz = bowlApproachZ - posRef.current.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.08) {
        moving = true;
        moveSpeed = 0.95;
        posRef.current.x += (dx / dist) * moveSpeed * dt;
        posRef.current.z += (dz / dist) * moveSpeed * dt;
        const desiredYaw = Math.atan2(dx, dz);
        const diff = Math.atan2(Math.sin(desiredYaw - root.rotation.y), Math.cos(desiredYaw - root.rotation.y));
        root.rotation.y += diff * Math.min(1, dt * 7);
      } else {
        const lookDx = foodBowlPos[0] - posRef.current.x;
        const lookDz = foodBowlPos[2] - posRef.current.z;
        const desiredYaw = Math.atan2(lookDx, lookDz);
        const diff = Math.atan2(Math.sin(desiredYaw - root.rotation.y), Math.cos(desiredYaw - root.rotation.y));
        root.rotation.y += diff * Math.min(1, dt * 8);
      }
    } else if (curState === 'pounce') {
      const u = Math.min(1, pouncePhaseRef.current);
      posRef.current.lerpVectors(pounceStartRef.current, pounceTargetRef.current, u);
      const jumpArc = Math.sin(u * Math.PI) * 0.44;
      root.position.set(posRef.current.x, jumpArc, posRef.current.z);
    } else if (curState === 'trot' && hasToy && toyTargetRef?.current) {
      const dx = toyTargetRef.current.x - posRef.current.x;
      const dz = toyTargetRef.current.z - posRef.current.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.12) {
        moving = true;
        moveSpeed = isMunchkin ? 1.15 : 1.3;
        posRef.current.x = THREE.MathUtils.clamp(
          posRef.current.x + (dx / dist) * moveSpeed * dt,
          -bounds[0],
          bounds[0]
        );
        posRef.current.z = THREE.MathUtils.clamp(
          posRef.current.z + (dz / dist) * moveSpeed * dt,
          -bounds[1],
          bounds[1]
        );
        const desiredYaw = Math.atan2(dx, dz);
        const diff = Math.atan2(Math.sin(desiredYaw - root.rotation.y), Math.cos(desiredYaw - root.rotation.y));
        root.rotation.y += diff * Math.min(1, dt * 10);
      }
    } else if ((curState === 'walk' || curState === 'trot') && !isCucumber) {
      const dx = targetRef.current.x - posRef.current.x;
      const dz = targetRef.current.z - posRef.current.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.08) {
        const nearOther =
          socialMode === 'none' &&
          otherPositions.some(
            ([ox, oz]) => Math.hypot(ox - posRef.current.x, oz - posRef.current.z) < 0.55
          );
        if (!nearOther || dist > 0.85) {
          moving = true;
          moveSpeed = curState === 'trot' ? 1.15 : isMunchkin ? 0.62 : 0.58;
          posRef.current.x += (dx / dist) * moveSpeed * dt;
          posRef.current.z += (dz / dist) * moveSpeed * dt;
          const desiredYaw = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(desiredYaw - root.rotation.y), Math.cos(desiredYaw - root.rotation.y));
          root.rotation.y += diff * Math.min(1, dt * 6);
        }
      } else if (socialMode !== 'sofa_rest') {
        behaviorRef.current = 'sit';
        curState = 'sit';
      }
    } else if (curState === 'hunt_crouch' && toyTargetRef?.current) {
      const dx = toyTargetRef.current.x - posRef.current.x;
      const dz = toyTargetRef.current.z - posRef.current.z;
      const desiredYaw = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(desiredYaw - root.rotation.y), Math.cos(desiredYaw - root.rotation.y));
      root.rotation.y += diff * Math.min(1, dt * 11);
    } else if (curState === 'intimacy_spin') {
      root.rotation.y += dt * 7.2;
    }

    let rootY = 0;
    if (curState === 'pounce') {
      rootY = root.position.y;
    } else if (isCucumber) {
      rootY = Math.abs(Math.sin(t * 11)) * 0.44;
    } else if (socialMode === 'sofa_rest' && sofaSeatPos && !moving) {
      rootY = sofaSeatPos[1];
    }
    if (isCatnip) {
      root.rotation.y += dt * 6;
    }
    root.position.set(posRef.current.x, rootY, posRef.current.z);
    if (positionRef) positionRef.current.copy(root.position);

    const lerpRate = Math.min(1, dt * 9);
    let targetBodyY = standingHipY;
    let targetBodyPitch = 0;
    let targetBodyRoll = 0;
    let targetHeadY = 0.14;
    let targetHeadZ = 0.24;
    let targetHeadPitch = 0;
    let targetHeadRoll = 0;
    let targetHeadYaw = 0;

    let hipFL = 0;
    let kneeFL = 0;
    let hipFR = 0;
    let kneeFR = 0;
    let hipBL = 0;
    let kneeBL = 0;
    let hipBR = 0;
    let kneeBR = 0;

    if (moving) {
      const freq = curState === 'trot' ? 14 : 9.5;
      const amp = curState === 'trot' ? 0.6 : 0.44;
      const s = Math.sin(t * freq);
      targetBodyY = standingHipY + Math.abs(s) * 0.025;
      targetBodyRoll = isMunchkin ? s * 0.08 : s * 0.025;
      hipFL = s * amp;
      hipBR = s * amp;
      hipFR = -s * amp;
      hipBL = -s * amp;
      kneeFL = Math.max(0, -s) * 0.42;
      kneeFR = Math.max(0, s) * 0.42;
      kneeBL = Math.max(0, s) * 0.36;
      kneeBR = Math.max(0, -s) * 0.36;
    } else if (curState === 'sit' || curState === 'groom_face') {
      targetBodyY = standingHipY - 0.035;
      targetBodyPitch = -0.34;
      targetHeadY = 0.19;
      targetHeadZ = 0.21;
      targetHeadPitch = 0.32;
      hipFL = 0.32;
      hipFR = 0.32;
      hipBL = -1.15;
      kneeBL = 1.35;
      hipBR = -1.15;
      kneeBR = 1.35;
      if (curState === 'groom_face') {
        hipFR = -1.25 + Math.sin(t * 7.5) * 0.18;
        kneeFR = -0.85;
        targetHeadRoll = -0.18 + Math.sin(t * 7.5) * 0.08;
        targetHeadPitch = 0.44;
      }
    } else if (curState === 'loaf') {
      targetBodyY = 0.095;
      targetHeadY = 0.12;
      targetHeadZ = 0.24;
      hipFL = -1.25;
      kneeFL = 1.35;
      hipFR = -1.25;
      kneeFR = 1.35;
      hipBL = -1.3;
      kneeBL = 1.4;
      hipBR = -1.3;
      kneeBR = 1.4;
    } else if (curState === 'stretch') {
      targetBodyY = standingHipY - 0.02;
      targetBodyPitch = 0.36;
      targetHeadY = 0.06;
      targetHeadZ = 0.27;
      targetHeadPitch = -0.32;
      hipFL = -0.75;
      hipFR = -0.75;
      hipBL = 0.25;
      hipBR = 0.25;
    } else if (curState === 'sleep_curl') {
      targetBodyY = 0.09;
      targetHeadY = 0.07;
      targetHeadZ = 0.18;
      targetHeadYaw = 0.55;
      targetHeadPitch = 0.24;
      hipFL = -1.3;
      kneeFL = 1.4;
      hipFR = -1.3;
      kneeFR = 1.4;
      hipBL = -1.3;
      kneeBL = 1.4;
      hipBR = -1.3;
      kneeBR = 1.4;
    } else if (curState === 'sleep_side') {
      targetBodyY = 0.11;
      targetBodyRoll = Math.PI / 2.25;
      targetHeadPitch = 0.1;
      hipFL = -0.3;
      hipFR = -0.5;
      hipBL = 0.35;
      hipBR = 0.15;
    } else if (curState === 'hunt_crouch') {
      targetBodyY = standingHipY * 0.62;
      targetBodyPitch = 0.12;
      targetBodyRoll = Math.sin(t * 17) * 0.09;
      targetHeadY = 0.1;
      targetHeadZ = 0.27;
      targetHeadPitch = -0.14;
      hipFL = -0.55;
      kneeFL = 0.7;
      hipFR = -0.55;
      kneeFR = 0.7;
      hipBL = -0.85;
      kneeBL = 1.1;
      hipBR = -0.85;
      kneeBR = 1.1;
    } else if (curState === 'pounce') {
      targetBodyY = standingHipY + 0.04;
      targetBodyPitch = -0.32;
      hipFL = -0.9;
      hipFR = -0.9;
      hipBL = 0.75;
      hipBR = 0.75;
    } else if (curState === 'eat') {
      targetBodyY = standingHipY - 0.03;
      targetBodyPitch = 0.22;
      targetHeadPitch = 0.42 + Math.sin(t * 9.5) * 0.11;
      targetHeadY = 0.04;
      targetHeadZ = 0.28;
    } else if (curState === 'pet_purr' || curState === 'brush_bliss') {
      targetBodyY = standingHipY + Math.sin(t * 3.5) * 0.012;
      targetHeadRoll = Math.sin(t * 3.5) * 0.14 + 0.12;
      targetHeadPitch = -0.12;
    } else if (curState === 'intimacy_knead') {
      targetBodyY = standingHipY - 0.02;
      const knead = Math.sin(t * 8);
      hipFL = -0.65 + knead * 0.28;
      hipFR = -0.65 - knead * 0.28;
      targetHeadRoll = knead * 0.08;
    } else if (curState === 'intimacy_belly') {
      targetBodyY = 0.14;
      targetBodyRoll = Math.PI * 0.92;
      const wave = Math.sin(t * 5.5);
      hipFL = -0.6 + wave * 0.22;
      hipFR = -0.6 - wave * 0.22;
      hipBL = -0.4;
      hipBR = -0.4;
      targetHeadRoll = Math.sin(t * 3) * 0.2;
    } else if (curState === 'intimacy_spin') {
      targetBodyY = standingHipY + Math.abs(Math.sin(t * 10)) * 0.04;
      hipFL = Math.sin(t * 14) * 0.35;
      hipFR = -Math.sin(t * 14) * 0.35;
    }

    if (hasToy && toyTargetRef?.current && (curState === 'hunt_crouch' || curState === 'sit')) {
      const localToy = toyTargetRef.current.clone().sub(root.position);
      localToy.applyAxisAngle(new THREE.Vector3(0, 1, 0), -root.rotation.y);
      targetHeadYaw = THREE.MathUtils.clamp(Math.atan2(localToy.x, Math.max(0.2, localToy.z)), -0.7, 0.7);
      targetHeadPitch = THREE.MathUtils.clamp(-localToy.y * 0.55, -0.55, 0.35);
    } else if (curState === 'sit' || curState === 'loaf') {
      const camLocal = state.camera.position.clone().sub(root.position);
      camLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), -root.rotation.y);
      targetHeadYaw = THREE.MathUtils.clamp(Math.atan2(camLocal.x, Math.max(0.5, camLocal.z)) * 0.4, -0.45, 0.45);
    }

    bodyG.position.y = THREE.MathUtils.lerp(bodyG.position.y, targetBodyY, lerpRate);
    bodyG.rotation.x = THREE.MathUtils.lerp(bodyG.rotation.x, targetBodyPitch, lerpRate);
    bodyG.rotation.z = THREE.MathUtils.lerp(bodyG.rotation.z, targetBodyRoll, lerpRate);

    if (torsoG) {
      const breathe = 1 + Math.sin(t * (curState.startsWith('sleep') ? 2.0 : 3.2)) * 0.022;
      torsoG.scale.set(
        isPancake ? 1.28 : 1.0,
        (isPancake ? 0.76 : 1.0) * breathe,
        1.0
      );
    }

    if (headG) {
      headG.position.y = THREE.MathUtils.lerp(headG.position.y, targetHeadY, lerpRate);
      headG.position.z = THREE.MathUtils.lerp(headG.position.z, targetHeadZ, lerpRate);
      headG.rotation.x = THREE.MathUtils.lerp(headG.rotation.x, targetHeadPitch, lerpRate);
      headG.rotation.y = THREE.MathUtils.lerp(headG.rotation.y, targetHeadYaw, lerpRate);
      headG.rotation.z = THREE.MathUtils.lerp(headG.rotation.z, targetHeadRoll, lerpRate);
    }

    if (hipFLRef.current) hipFLRef.current.rotation.x = THREE.MathUtils.lerp(hipFLRef.current.rotation.x, hipFL, lerpRate);
    if (kneeFLRef.current) kneeFLRef.current.rotation.x = THREE.MathUtils.lerp(kneeFLRef.current.rotation.x, kneeFL, lerpRate);
    if (hipFRRef.current) hipFRRef.current.rotation.x = THREE.MathUtils.lerp(hipFRRef.current.rotation.x, hipFR, lerpRate);
    if (kneeFRRef.current) kneeFRRef.current.rotation.x = THREE.MathUtils.lerp(kneeFRRef.current.rotation.x, kneeFR, lerpRate);
    if (hipBLRef.current) hipBLRef.current.rotation.x = THREE.MathUtils.lerp(hipBLRef.current.rotation.x, hipBL, lerpRate);
    if (kneeBLRef.current) kneeBLRef.current.rotation.x = THREE.MathUtils.lerp(kneeBLRef.current.rotation.x, kneeBL, lerpRate);
    if (hipBRRef.current) hipBRRef.current.rotation.x = THREE.MathUtils.lerp(hipBRRef.current.rotation.x, hipBR, lerpRate);
    if (kneeBRRef.current) kneeBRRef.current.rotation.x = THREE.MathUtils.lerp(kneeBRRef.current.rotation.x, kneeBR, lerpRate);

    nextEarTimerRef.current -= dt;
    if (nextEarTimerRef.current <= 0) {
      nextEarTimerRef.current = 1.6 + Math.random() * 2.8;
      if (Math.random() < 0.5) earTwitchLRef.current = 0.25;
      else earTwitchRRef.current = 0.25;
    }
    earTwitchLRef.current = Math.max(0, earTwitchLRef.current - dt * 1.4);
    earTwitchRRef.current = Math.max(0, earTwitchRRef.current - dt * 1.4);

    const earBaseAngle = isSphynx ? 0.36 : 0.16;
    const earAlertForward = curState === 'hunt_crouch' || curState === 'pounce' ? 0.18 : 0;
    const earRelaxBack = curState === 'pet_purr' || curState === 'brush_bliss' ? -0.22 : 0;
    if (earLRef.current) {
      earLRef.current.rotation.z = earBaseAngle + Math.sin(earTwitchLRef.current * 26) * 0.18;
      earLRef.current.rotation.x = earAlertForward + earRelaxBack;
    }
    if (earRRef.current) {
      earRRef.current.rotation.z = -earBaseAngle - Math.sin(earTwitchRRef.current * 26) * 0.18;
      earRRef.current.rotation.x = earAlertForward + earRelaxBack;
    }

    const showHappyEyes =
      curState === 'pet_purr' ||
      curState === 'brush_bliss' ||
      curState === 'sleep_curl' ||
      curState === 'sleep_side' ||
      curState === 'intimacy_knead';

    blinkTimerRef.current -= dt;
    if (blinkTimerRef.current <= 0) {
      blinkProgressRef.current = 1;
      blinkTimerRef.current = 2.4 + Math.random() * 3.4;
    }
    if (blinkProgressRef.current > 0) {
      blinkProgressRef.current = Math.max(0, blinkProgressRef.current - dt * 6.5);
    }
    const blinkScaleY = showHappyEyes
      ? 0.05
      : blinkProgressRef.current > 0
      ? Math.max(0.08, Math.abs(Math.cos(blinkProgressRef.current * Math.PI)))
      : 1;

    if (eyeLRef.current && eyeRRef.current) {
      eyeLRef.current.visible = !showHappyEyes;
      eyeRRef.current.visible = !showHappyEyes;
      eyeLRef.current.scale.y = blinkScaleY;
      eyeRRef.current.scale.y = blinkScaleY;
    }
    if (squintRef.current) {
      squintRef.current.visible = showHappyEyes;
    }

    const pupilScale =
      curState === 'hunt_crouch' || curState === 'pounce' || isCatnip ? 1.42 : 1.0;
    if (pupilLRef.current && pupilRRef.current) {
      const s = THREE.MathUtils.lerp(pupilLRef.current.scale.x, pupilScale, Math.min(1, dt * 10));
      pupilLRef.current.scale.set(s, s, 1);
      pupilRRef.current.scale.set(s, s, 1);
    }

    const tailFreq =
      curState === 'pet_purr' || curState === 'brush_bliss'
        ? 11
        : curState === 'hunt_crouch'
        ? 14
        : moving
        ? 7
        : 2.4;
    const tailAmp =
      curState === 'hunt_crouch'
        ? 0.14
        : curState === 'sleep_curl' || curState === 'loaf'
        ? 0.06
        : 0.16;
    const tailLift = curState === 'sleep_curl' || curState === 'loaf' ? 0.04 : 0.28;
    const tailCurlDir = curState === 'sleep_curl' ? 0.22 : 0;

    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      const sway = Math.sin(t * tailFreq - u * 2.2) * tailAmp * u;
      const archY = Math.sin(u * Math.PI * 0.85) * tailLift + u * (tailLift * 0.45);
      tailPoints[i].set(
        sway + u * tailCurlDir,
        0.04 + archY,
        -0.25 - u * (curState === 'sleep_curl' ? 0.22 : 0.42)
      );
    }
    updateTailTubeGeometry(
      tailGeometry,
      tailPoints,
      isRagdoll ? 0.056 : isSphynx ? 0.026 : 0.042,
      isRagdoll ? 0.028 : isSphynx ? 0.011 : 0.018
    );
  });

  const bodyColor = isRainbow
    ? `hsl(${(Date.now() / 20) % 360}, 75%, 68%)`
    : pal.body;

  return (
    <group
      ref={rootRef}
      scale={[stageScale, stageScale, stageScale]}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        isBrushingRef.current = false;
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = interactionMode === 'brush' ? 'grab' : 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <HeartParticles3D burstTrigger={heartBurst} originY={1.25} />
      {intimacyLevel >= 5 && stage !== 'egg' && (
        <mesh position={[0, 0.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.22, 0.012, 8, 24]} />
          <meshBasicMaterial color="#ffd166" transparent opacity={0.8} />
        </mesh>
      )}

      <Html position={[0, stage === 'egg' ? 0.85 : 1.05, 0]} center distanceFactor={6}>
        <div className="pointer-events-none select-none flex flex-col items-center gap-0.5 whitespace-nowrap">
          {bubbleText && (
            <div className="px-2.5 py-0.5 rounded-full bg-white/90 text-stone-800 text-[10px] font-bold shadow-sm backdrop-blur-md border border-white/60">
              {bubbleText}
            </div>
          )}
          {isSleeping && (
            <div className="text-[11px] font-black text-amber-200 animate-bounce drop-shadow">
              Zzz
            </div>
          )}
          {!isOwnCat && (
            <div className="text-[10px] px-2 py-0.5 rounded-full bg-white/85 text-stone-800 shadow-sm backdrop-blur-md font-bold">
              {name} · {BREED_MAP[breed]?.shortName}
            </div>
          )}
        </div>
      </Html>

      {stage === 'egg' ? (
        <mesh castShadow>
          <sphereGeometry args={[0.28, 24, 24]} />
          <meshToonMaterial color={pal.belly} gradientMap={gradientMap} />
        </mesh>
      ) : (
        <group ref={bodyGroupRef}>
          {/* Organic LatheGeometry Torso */}
          <group ref={torsoRef}>
            <mesh geometry={torsoGeometry} castShadow receiveShadow>
              <meshToonMaterial
                color={bodyColor}
                gradientMap={gradientMap}
                transparent={isGhost}
                opacity={isGhost ? 0.62 : 1}
              />
            </mesh>

            {/* Soft Rim-Light Outline Shell */}
            <mesh geometry={torsoGeometry} scale={[1.028, 1.028, 1.022]}>
              <meshBasicMaterial
                color={pal.rim}
                side={THREE.BackSide}
                transparent
                opacity={0.32}
              />
            </mesh>

            {/* Soft Cream Chest / Belly Patch */}
            <mesh position={[0, -0.055, 0.12]} scale={[0.78, 0.68, 1.05]}>
              <sphereGeometry args={[0.165, 18, 18]} />
              <meshToonMaterial color={pal.belly} gradientMap={gradientMap} />
            </mesh>

            {isRagdoll && (
              <mesh position={[0, 0.06, 0.22]} scale={[1.08, 0.92, 0.85]} castShadow>
                <sphereGeometry args={[0.19, 18, 18]} />
                <meshToonMaterial color="#ffffff" gradientMap={gradientMap} />
              </mesh>
            )}

            {isSphynx && (
              <>
                <mesh position={[0, 0.04, 0.2]} rotation={[0.3, 0, 0]}>
                  <torusGeometry args={[0.11, 0.014, 8, 20]} />
                  <meshToonMaterial color={pal.shade} gradientMap={gradientMap} />
                </mesh>
                <mesh position={[0, 0.02, 0.14]} rotation={[0.25, 0, 0]}>
                  <torusGeometry args={[0.135, 0.013, 8, 20]} />
                  <meshToonMaterial color={pal.shade} gradientMap={gradientMap} />
                </mesh>
              </>
            )}

            {breed === 'orange_tabby' && (
              <>
                <mesh position={[0, 0.145, 0.04]} rotation={[0.1, 0, 0]} scale={[1.15, 0.2, 0.26]}>
                  <sphereGeometry args={[0.13, 12, 12]} />
                  <meshToonMaterial color={pal.shade} gradientMap={gradientMap} />
                </mesh>
                <mesh position={[0, 0.15, -0.07]} scale={[1.2, 0.2, 0.26]}>
                  <sphereGeometry args={[0.13, 12, 12]} />
                  <meshToonMaterial color={pal.shade} gradientMap={gradientMap} />
                </mesh>
                <mesh position={[0, 0.125, -0.17]} rotation={[-0.15, 0, 0]} scale={[1.05, 0.2, 0.24]}>
                  <sphereGeometry args={[0.12, 12, 12]} />
                  <meshToonMaterial color={pal.shade} gradientMap={gradientMap} />
                </mesh>
              </>
            )}

            {isCalico && (
              <>
                <mesh position={[0.1, 0.09, -0.04]} scale={[0.9, 0.75, 1.1]}>
                  <sphereGeometry args={[0.11, 14, 14]} />
                  <meshToonMaterial color="#2b2f36" gradientMap={gradientMap} />
                </mesh>
                <mesh position={[-0.09, 0.07, -0.15]} scale={[0.85, 0.8, 0.9]}>
                  <sphereGeometry args={[0.1, 14, 14]} />
                  <meshToonMaterial color={pal.shade} gradientMap={gradientMap} />
                </mesh>
              </>
            )}
          </group>

          {/* Real-Time S-Wave CatmullRomCurve3 Tail */}
          <mesh geometry={tailGeometry} castShadow>
            <meshToonMaterial
              color={isRagdoll || isCalico ? pal.shade : bodyColor}
              gradientMap={gradientMap}
              transparent={isGhost}
              opacity={isGhost ? 0.62 : 1}
            />
          </mesh>

          {/* 4 Articulated Legs (Upper Thigh + Lower Shin + Pink Paw Pads) */}
          {[
            { hipRef: hipFLRef, kneeRef: kneeFLRef, pos: [-0.11, -0.02, 0.16] as [number, number, number], isFront: true },
            { hipRef: hipFRRef, kneeRef: kneeFRRef, pos: [0.11, -0.02, 0.16] as [number, number, number], isFront: true },
            { hipRef: hipBLRef, kneeRef: kneeBLRef, pos: [-0.115, -0.02, -0.16] as [number, number, number], isFront: false },
            { hipRef: hipBRRef, kneeRef: kneeBRRef, pos: [0.115, -0.02, -0.16] as [number, number, number], isFront: false },
          ].map((leg, i) => (
            <group key={i} ref={leg.hipRef} position={leg.pos}>
              <mesh position={[0, -upperLen * 0.5, 0]} castShadow>
                <capsuleGeometry args={[leg.isFront ? 0.05 : 0.06, upperLen * 0.7, 6, 12]} />
                <meshToonMaterial color={bodyColor} gradientMap={gradientMap} />
              </mesh>
              <group ref={leg.kneeRef} position={[0, -upperLen, 0]}>
                <mesh position={[0, -lowerLen * 0.5, 0]} castShadow>
                  <capsuleGeometry args={[0.042, lowerLen * 0.65, 6, 12]} />
                  <meshToonMaterial
                    color={isTuxedo || isRagdoll || breed === 'orange_tabby' ? pal.belly : bodyColor}
                    gradientMap={gradientMap}
                  />
                </mesh>
                <group position={[0, -lowerLen, 0.018]}>
                  <mesh scale={[1, 0.68, 1.25]} castShadow>
                    <sphereGeometry args={[0.048, 12, 12]} />
                    <meshToonMaterial
                      color={isTuxedo || isRagdoll || breed === 'orange_tabby' ? pal.belly : bodyColor}
                      gradientMap={gradientMap}
                    />
                  </mesh>
                  <mesh position={[0, -0.025, 0]} scale={[1, 0.45, 1]}>
                    <sphereGeometry args={[0.026, 8, 8]} />
                    <meshToonMaterial color="#f598b5" gradientMap={gradientMap} />
                  </mesh>
                  {[-0.018, 0, 0.018].map((tx, ti) => (
                    <mesh key={ti} position={[tx, -0.024, 0.022]} scale={[0.9, 0.45, 0.9]}>
                      <sphereGeometry args={[0.01, 6, 6]} />
                      <meshToonMaterial color="#f598b5" gradientMap={gradientMap} />
                    </mesh>
                  ))}
                </group>
              </group>
            </group>
          ))}

          {/* Expressive Anime Head */}
          <group ref={headGroupRef} position={[0, 0.14, 0.24]}>
            <mesh scale={[isBritish ? 1.13 : 1.03, 0.93, 0.96]} castShadow>
              <sphereGeometry args={[0.245, 28, 28]} />
              <meshToonMaterial
                color={bodyColor}
                gradientMap={gradientMap}
                transparent={isGhost}
                opacity={isGhost ? 0.62 : 1}
              />
            </mesh>

            <mesh scale={[(isBritish ? 1.13 : 1.03) * 1.03, 0.955, 0.985]}>
              <sphereGeometry args={[0.245, 24, 24]} />
              <meshBasicMaterial color={pal.rim} side={THREE.BackSide} transparent opacity={0.3} />
            </mesh>

            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[side * 0.125, -0.055, 0.14]}
                scale={[1.12, 0.86, 0.88]}
              >
                <sphereGeometry args={[isBritish ? 0.105 : 0.088, 16, 16]} />
                <meshToonMaterial
                  color={isTuxedo || isRagdoll ? pal.belly : bodyColor}
                  gradientMap={gradientMap}
                />
              </mesh>
            ))}

            {isRagdoll && (
              <mesh position={[0, 0.01, 0.18]} scale={[1.12, 0.82, 0.45]}>
                <sphereGeometry args={[0.135, 18, 18]} />
                <meshToonMaterial color={pal.shade} gradientMap={gradientMap} />
              </mesh>
            )}

            {isTuxedo && (
              <mesh position={[0, -0.06, 0.185]} scale={[1.05, 0.72, 0.55]}>
                <sphereGeometry args={[0.1, 14, 14]} />
                <meshToonMaterial color="#ffffff" gradientMap={gradientMap} />
              </mesh>
            )}

            {isCalico && (
              <>
                <mesh position={[-0.1, 0.13, 0.1]} scale={[0.9, 0.75, 0.85]}>
                  <sphereGeometry args={[0.095, 12, 12]} />
                  <meshToonMaterial color={pal.shade} gradientMap={gradientMap} />
                </mesh>
                <mesh position={[0.11, 0.12, 0.08]} scale={[0.85, 0.75, 0.85]}>
                  <sphereGeometry args={[0.085, 12, 12]} />
                  <meshToonMaterial color="#2b2f36" gradientMap={gradientMap} />
                </mesh>
              </>
            )}

            {[
              { side: -1, ref: earLRef },
              { side: 1, ref: earRRef },
            ].map(({ side, ref }) => (
              <group
                key={side}
                ref={ref}
                position={[side * 0.155, 0.195, -0.01]}
                rotation={[0, 0, -side * (isSphynx ? 0.36 : 0.16)]}
              >
                <mesh castShadow>
                  <coneGeometry
                    args={[
                      isSphynx ? 0.1 : isBritish ? 0.072 : 0.08,
                      isSphynx ? 0.22 : isBritish ? 0.13 : 0.16,
                      16,
                    ]}
                  />
                  <meshToonMaterial
                    color={isRagdoll ? pal.shade : bodyColor}
                    gradientMap={gradientMap}
                  />
                </mesh>
                <mesh position={[0, -0.01, 0.028]}>
                  <coneGeometry
                    args={[
                      isSphynx ? 0.064 : 0.046,
                      isSphynx ? 0.15 : isBritish ? 0.085 : 0.105,
                      12,
                    ]}
                  />
                  <meshToonMaterial color={pal.earInner} gradientMap={gradientMap} />
                </mesh>
              </group>
            ))}

            {[
              { side: -1, ref: eyeLRef, pupilRef: pupilLRef },
              { side: 1, ref: eyeRRef, pupilRef: pupilRRef },
            ].map(({ side, ref, pupilRef }) => (
              <group
                key={side}
                ref={ref}
                position={[side * 0.095, 0.028, 0.205]}
                rotation={[0, side * 0.18, 0]}
              >
                <mesh>
                  <circleGeometry args={[0.052, 24]} />
                  <meshBasicMaterial map={eyeTexture} />
                </mesh>
                <mesh ref={pupilRef} position={[0, 0, 0.004]}>
                  <circleGeometry args={[0.025, 18]} />
                  <meshBasicMaterial color="#141115" />
                </mesh>
                <mesh position={[0.017, 0.019, 0.008]}>
                  <circleGeometry args={[0.013, 12]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[-0.014, -0.015, 0.008]}>
                  <circleGeometry args={[0.0065, 10]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}

            <group ref={squintRef} visible={false}>
              <mesh position={[-0.095, 0.025, 0.215]} rotation={[0, -0.15, 0.18]}>
                <torusGeometry args={[0.036, 0.009, 8, 16, Math.PI]} />
                <meshBasicMaterial color="#2b211c" />
              </mesh>
              <mesh position={[0.095, 0.025, 0.215]} rotation={[0, 0.15, -0.18]}>
                <torusGeometry args={[0.036, 0.009, 8, 16, Math.PI]} />
                <meshBasicMaterial color="#2b211c" />
              </mesh>
            </group>

            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.135, -0.022, 0.19]} rotation={[0, side * 0.35, 0]}>
                <circleGeometry args={[0.026, 12]} />
                <meshBasicMaterial color="#ff9eb5" transparent opacity={0.45} />
              </mesh>
            ))}

            <mesh position={[0, -0.032, 0.232]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.023, 0.024, 3]} />
              <meshToonMaterial color="#f27a96" gradientMap={gradientMap} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[side * 0.017, -0.056, 0.228]}
                rotation={[Math.PI, 0, side * 0.15]}
              >
                <torusGeometry args={[0.015, 0.0045, 6, 12, Math.PI]} />
                <meshBasicMaterial color="#4a332d" />
              </mesh>
            ))}

            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.18, -0.042, 0.175]}>
                <mesh position={[0, 0.015, 0]} rotation={[0, 0, side * 0.14]}>
                  <boxGeometry args={[0.125, 0.0045, 0.0045]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh rotation={[0, 0, 0]}>
                  <boxGeometry args={[0.135, 0.0045, 0.0045]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[0, -0.016, 0]} rotation={[0, 0, -side * 0.12]}>
                  <boxGeometry args={[0.12, 0.0045, 0.0045]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}

            {(isKing || equippedItem === 'crown_mini') && (
              <mesh position={[0, 0.25, 0]} castShadow>
                <cylinderGeometry args={[0.095, 0.072, 0.088, 6]} />
                <meshToonMaterial color="#f7c833" gradientMap={gradientMap} />
              </mesh>
            )}

            {(equippedItem === 'sunglasses' || equippedItem === 'star_glasses') && (
              <group position={[0, 0.028, 0.245]}>
                <mesh position={[-0.09, 0, 0]}>
                  <boxGeometry args={[0.11, 0.068, 0.025]} />
                  <meshToonMaterial
                    color={equippedItem === 'star_glasses' ? '#f7c833' : '#1b1b1e'}
                    gradientMap={gradientMap}
                  />
                </mesh>
                <mesh position={[0.09, 0, 0]}>
                  <boxGeometry args={[0.11, 0.068, 0.025]} />
                  <meshToonMaterial
                    color={equippedItem === 'star_glasses' ? '#f7c833' : '#1b1b1e'}
                    gradientMap={gradientMap}
                  />
                </mesh>
                <mesh position={[0, 0.008, 0]}>
                  <boxGeometry args={[0.07, 0.018, 0.018]} />
                  <meshBasicMaterial color="#1b1b1e" />
                </mesh>
              </group>
            )}

            {equippedItem === 'fish_headband' && (
              <mesh position={[0, 0.23, 0.03]} rotation={[0, 0, 0.14]}>
                <boxGeometry args={[0.2, 0.06, 0.06]} />
                <meshToonMaterial color="#5998c5" gradientMap={gradientMap} />
              </mesh>
            )}

            {equippedItem === 'detective_hat' && (
              <group position={[0, 0.22, 0]}>
                <mesh>
                  <cylinderGeometry args={[0.19, 0.19, 0.026, 16]} />
                  <meshToonMaterial color="#70533b" gradientMap={gradientMap} />
                </mesh>
                <mesh position={[0, 0.062, 0]}>
                  <cylinderGeometry args={[0.12, 0.13, 0.1, 16]} />
                  <meshToonMaterial color="#8d6a4c" gradientMap={gradientMap} />
                </mesh>
              </group>
            )}

            {equippedItem === 'rwb_scarf' && (
              <mesh position={[0, -0.19, 0.01]}>
                <cylinderGeometry args={[0.16, 0.17, 0.06, 16]} />
                <meshToonMaterial color="#d93838" gradientMap={gradientMap} />
              </mesh>
            )}
            {equippedItem === 'bowtie' && (
              <mesh position={[0, -0.17, 0.14]}>
                <boxGeometry args={[0.14, 0.06, 0.04]} />
                <meshToonMaterial color="#d63f3f" gradientMap={gradientMap} />
              </mesh>
            )}
            {equippedItem === 'bell' && (
              <mesh position={[0, -0.17, 0.15]}>
                <sphereGeometry args={[0.038, 12, 12]} />
                <meshToonMaterial color="#f5c527" gradientMap={gradientMap} />
              </mesh>
            )}
          </group>
        </group>
      )}
    </group>
  );
};
