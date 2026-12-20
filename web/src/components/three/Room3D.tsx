'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { IntimacyActionId } from '@/lib/intimacy';
import type { Cat, Playdate, RoomEvent } from '@/lib/types';
import { Cat3D } from './Cat3D';
import { FurParticles3D, type FurBurstSignal } from './FurParticles3D';
import { getToonGradientMap } from './toonUtils';

export type RoomInteractionMode = 'idle' | 'feather' | 'laser' | 'brush';

interface Room3DProps {
  cat: Cat;
  furniture: string[];
  activePlaydate: Playdate | null;
  thiefEvent?: RoomEvent;
  scoopEvent?: RoomEvent;
  isSleeping?: boolean;
  effectiveVisual?: string | null;
  interactionMode?: RoomInteractionMode;
  feedingTrigger?: number;
  forcedAction?: IntimacyActionId | null;
  intimacyLevel?: number;
  followCat?: boolean;
  onPet?: () => void;
  onVisitorClick?: (ev: RoomEvent) => void;
  onScoopPoop: () => void;
  onFeedKibble: () => void;
  onInteractFurniture?: (id: string) => void;
  onToyCatch?: () => void;
  onBrushStroke?: () => void;
  onBehaviorChange?: (label: string) => void;
}

const CameraRig: React.FC<{
  followCat: boolean;
  controlsEnabled: boolean;
  catPosRef: React.MutableRefObject<THREE.Vector3>;
}> = ({ followCat, controlsEnabled, catPosRef }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const goal = followCat
      ? new THREE.Vector3(catPosRef.current.x * 0.7, 0.45, catPosRef.current.z * 0.7)
      : new THREE.Vector3(0, 0.55, 0);
    ctrl.target.lerp(goal, Math.min(1, delta * 4.2));
    ctrl.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={controlsEnabled}
      enablePan={false}
      minDistance={2.4}
      maxDistance={7.4}
      minPolarAngle={Math.PI / 6}
      maxPolarAngle={Math.PI / 2.18}
      minAzimuthAngle={-Math.PI / 2.6}
      maxAzimuthAngle={Math.PI / 2.6}
    />
  );
};

const SunDustMotes: React.FC<{ visible: boolean }> = ({ visible }) => {
  const groupRef = useRef<THREE.Group>(null);
  const motes = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        x: -0.6 + (i % 4) * 0.45 + Math.sin(i) * 0.1,
        y: 0.35 + (i % 5) * 0.38,
        z: -1.4 + Math.floor(i / 4) * 0.65,
        phase: i * 0.9,
      })),
    []
  );

  useFrame((state) => {
    if (!groupRef.current || !visible) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, i) => {
      const m = motes[i];
      if (!m) return;
      child.position.y = m.y + Math.sin(t * 0.9 + m.phase) * 0.1;
      child.position.x = m.x + Math.cos(t * 0.7 + m.phase) * 0.08;
    });
  });

  if (!visible) return null;
  return (
    <group ref={groupRef}>
      {motes.map((m, i) => (
        <mesh key={i} position={[m.x, m.y, m.z]}>
          <sphereGeometry args={[0.016, 6, 6]} />
          <meshBasicMaterial color="#fff8d6" transparent opacity={0.55} />
        </mesh>
      ))}
    </group>
  );
};

const SheerCurtains: React.FC = () => {
  const leftRef = useRef<THREE.Mesh>(null);
  const rightRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (leftRef.current) leftRef.current.rotation.y = Math.sin(t * 1.1) * 0.04;
    if (rightRef.current) rightRef.current.rotation.y = -Math.sin(t * 1.1 + 0.5) * 0.04;
  });

  return (
    <group position={[0.15, 1.38, -2.08]}>
      <mesh ref={leftRef} position={[-0.98, 0, 0.04]}>
        <boxGeometry args={[0.38, 2.38, 0.04]} />
        <meshStandardMaterial color="#fffdf9" transparent opacity={0.78} roughness={0.95} />
      </mesh>
      <mesh ref={rightRef} position={[0.98, 0, 0.04]}>
        <boxGeometry args={[0.38, 2.38, 0.04]} />
        <meshStandardMaterial color="#fffdf9" transparent opacity={0.78} roughness={0.95} />
      </mesh>
    </group>
  );
};

const RainParticles: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const drops = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        x: -0.75 + (i % 6) * 0.3,
        y: 0.7 + (i % 4) * 0.45,
      })),
    []
  );
  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.children.forEach((c) => {
      c.position.y -= delta * 2.5;
      if (c.position.y < 0.25) c.position.y = 2.35;
    });
  });
  return (
    <group ref={groupRef} position={[0.15, 0, -2.14]}>
      {drops.map((d, idx) => (
        <mesh key={idx} position={[d.x, d.y, 0]}>
          <boxGeometry args={[0.018, 0.14, 0.018]} />
          <meshBasicMaterial color="#cdeeff" transparent opacity={0.7} />
        </mesh>
      ))}
    </group>
  );
};

const SpinningFan: React.FC = () => {
  const bladeRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (bladeRef.current) bladeRef.current.rotation.z += delta * 8;
  });
  return (
    <group position={[1.75, 0, -1.55]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.06, 0.5, 10]} />
        <meshStandardMaterial color="#457b9d" roughness={0.6} />
      </mesh>
      <group ref={bladeRef} position={[0, 0.52, 0.06]}>
        <mesh>
          <boxGeometry args={[0.38, 0.07, 0.02]} />
          <meshStandardMaterial color="#9cd3e8" />
        </mesh>
        <mesh>
          <boxGeometry args={[0.07, 0.38, 0.02]} />
          <meshStandardMaterial color="#9cd3e8" />
        </mesh>
      </group>
    </group>
  );
};

const VibratingFridge: React.FC<{ vibrating: boolean }> = ({ vibrating }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.position.x = vibrating
      ? -1.85 + Math.sin(state.clock.elapsedTime * 35) * 0.03
      : -1.85;
  });
  return (
    <group ref={ref} position={[-1.85, 0.72, -1.65]}>
      <RoundedBox args={[0.68, 1.44, 0.62]} radius={0.07} castShadow receiveShadow>
        <meshStandardMaterial color={vibrating ? '#ffb4a2' : '#f7f4ec'} roughness={0.45} />
      </RoundedBox>
      <mesh position={[0.24, 0.22, 0.32]}>
        <boxGeometry args={[0.04, 0.35, 0.04]} />
        <meshStandardMaterial color="#a5a5a5" />
      </mesh>
    </group>
  );
};

const FeatherWand3D: React.FC<{
  targetRef: React.MutableRefObject<THREE.Vector3 | null>;
  active: boolean;
}> = ({ targetRef, active }) => {
  const groupRef = useRef<THREE.Group>(null);
  const featherRef = useRef<THREE.Group>(null);
  const gradientMap = useMemo(() => getToonGradientMap(), []);

  useFrame((state) => {
    if (!groupRef.current) return;
    groupRef.current.visible = active && Boolean(targetRef.current);
    if (!active || !targetRef.current) return;

    const p = targetRef.current;
    groupRef.current.position.lerp(new THREE.Vector3(p.x, Math.max(0.18, p.y), p.z), 0.35);
    if (featherRef.current) {
      featherRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 11) * 0.32;
      featherRef.current.rotation.x = Math.cos(state.clock.elapsedTime * 8) * 0.22;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {/* Wand Stick */}
      <mesh position={[0.28, 0.52, 0.28]} rotation={[0.55, 0, -0.5]}>
        <cylinderGeometry args={[0.015, 0.02, 0.9, 8]} />
        <meshToonMaterial color="#c99663" gradientMap={gradientMap} />
      </mesh>
      {/* Elastic String */}
      <mesh position={[0.02, 0.22, 0.02]}>
        <cylinderGeometry args={[0.004, 0.004, 0.44, 6]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {/* Bell + Colorful Feathers */}
      <group ref={featherRef} position={[0, 0, 0]}>
        <mesh>
          <sphereGeometry args={[0.032, 10, 10]} />
          <meshToonMaterial color="#ffd166" gradientMap={gradientMap} />
        </mesh>
        <mesh position={[-0.04, -0.05, 0]} rotation={[0, 0, 0.4]} scale={[0.45, 1.4, 0.2]}>
          <sphereGeometry args={[0.06, 10, 10]} />
          <meshToonMaterial color="#ff6b9d" gradientMap={gradientMap} />
        </mesh>
        <mesh position={[0.04, -0.06, 0.02]} rotation={[0.2, 0, -0.35]} scale={[0.45, 1.4, 0.2]}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshToonMaterial color="#64dfdf" gradientMap={gradientMap} />
        </mesh>
        <mesh position={[0, -0.07, -0.03]} rotation={[-0.25, 0, 0.1]} scale={[0.4, 1.3, 0.2]}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshToonMaterial color="#ffe66d" gradientMap={gradientMap} />
        </mesh>
      </group>
    </group>
  );
};

const LaserDot3D: React.FC<{
  targetRef: React.MutableRefObject<THREE.Vector3 | null>;
  active: boolean;
}> = ({ targetRef, active }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.visible = active && Boolean(targetRef.current);
    if (!active || !targetRef.current) return;
    ref.current.position.set(targetRef.current.x, 0.018, targetRef.current.z);
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 18) * 0.18;
    ref.current.scale.set(pulse, 1, pulse);
  });

  return (
    <group ref={ref} visible={false}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.045, 16]} />
        <meshBasicMaterial color="#ff2a55" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
        <circleGeometry args={[0.11, 16]} />
        <meshBasicMaterial color="#ff5e7e" transparent opacity={0.38} />
      </mesh>
    </group>
  );
};

export const Room3D: React.FC<Room3DProps> = ({
  cat,
  furniture,
  activePlaydate,
  thiefEvent,
  scoopEvent,
  isSleeping = false,
  effectiveVisual = null,
  interactionMode = 'idle',
  feedingTrigger = 0,
  forcedAction = null,
  intimacyLevel = 1,
  followCat = true,
  onPet,
  onVisitorClick,
  onScoopPoop,
  onFeedKibble,
  onInteractFurniture,
  onToyCatch,
  onBrushStroke,
  onBehaviorChange,
}) => {
  const catPosRef = useRef(new THREE.Vector3(0, 0, 0.25));
  const friendPosRef = useRef(new THREE.Vector3(0.9, 0, -0.5));
  const toyTargetRef = useRef<THREE.Vector3 | null>(null);
  const [toyActive, setToyActive] = useState(false);
  const [furBurst, setFurBurst] = useState<FurBurstSignal | null>(null);
  const [playdateSocial, setPlaydateSocial] = useState<'nuzzle' | 'sofa_rest' | 'chase'>('nuzzle');

  // Cycle dual-cat interactions naturally when a friend cat is visiting
  useEffect(() => {
    if (!activePlaydate) return;
    const modes: Array<'nuzzle' | 'sofa_rest' | 'chase'> = ['nuzzle', 'sofa_rest', 'chase'];
    let idx = 0;
    const timer = window.setInterval(() => {
      idx = (idx + 1) % modes.length;
      setPlaydateSocial(modes[idx]);
    }, 14_000);
    return () => window.clearInterval(timer);
  }, [activePlaydate]);

  useEffect(() => {
    if (interactionMode !== 'feather' && interactionMode !== 'laser') {
      toyTargetRef.current = null;
      setToyActive(false);
    }
  }, [interactionMode]);

  const { period, isRainy } = useMemo(() => {
    const h = new Date().getHours();
    const p: 'day' | 'sunset' | 'night' =
      h >= 6 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'sunset' : 'night';
    return { period: p, isRainy: (h + new Date().getDate()) % 3 === 0 };
  }, []);

  const bgFogColor =
    period === 'day' ? '#e7f0dc' : period === 'sunset' ? '#f0cbb0' : '#1b2436';
  const wallUpper = period === 'day' ? '#faf5ea' : period === 'sunset' ? '#f2cfb2' : '#354154';
  const wallLower = period === 'day' ? '#e6dac4' : period === 'sunset' ? '#d4ac8a' : '#263040';
  const skyColor = period === 'day' ? '#9fd8f0' : period === 'sunset' ? '#f7b277' : '#172238';

  const visitorEv = thiefEvent || scoopEvent;
  const gradientMap = useMemo(() => getToonGradientMap(), []);

  const updateToyFromPointer = (e: ThreeEvent<PointerEvent>, activate: boolean) => {
    if (interactionMode !== 'feather' && interactionMode !== 'laser') return;
    e.stopPropagation();
    const x = THREE.MathUtils.clamp(e.point.x, -1.85, 1.85);
    const z = THREE.MathUtils.clamp(e.point.z, -1.65, 1.85);
    const y = interactionMode === 'feather' ? 0.28 + Math.abs(Math.sin(Date.now() * 0.004)) * 0.16 : 0.02;
    if (!toyTargetRef.current) {
      toyTargetRef.current = new THREE.Vector3(x, y, z);
    } else {
      toyTargetRef.current.set(x, y, z);
    }
    if (activate) setToyActive(true);
  };

  const furColor =
    cat.breed === 'orange_tabby'
      ? '#f3a45d'
      : cat.breed === 'british_shorthair'
      ? '#8da0b3'
      : cat.breed === 'ragdoll'
      ? '#fcf6eb'
      : cat.breed === 'hk_stray' && cat.variant !== 'calico'
      ? '#3a4047'
      : '#edd2b4';

  return (
    <div className="relative w-full h-full select-none">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [2.7, 2.25, 3.35], fov: 38 }}
      >
        <color attach="background" args={[bgFogColor]} />
        <fog attach="fog" args={[bgFogColor, 7.5, 15]} />

        {/* Japanese Anime Warm Sunlight + Crisp Rim Light */}
        <hemisphereLight args={['#fffaf0', '#b5c2a3', period === 'night' ? 0.45 : 0.92]} />
        <directionalLight
          position={[3.8, 6.8, 4.2]}
          intensity={period === 'night' ? 0.42 : 1.15}
          color={period === 'sunset' ? '#ffc999' : '#fffdf5'}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight position={[-4.2, 3.2, -3.5]} intensity={0.62} color="#d6eeff" />

        {period === 'night' && (
          <pointLight position={[1.8, 1.3, -1.4]} intensity={2.4} distance={5.5} color="#ffe082" />
        )}

        {/* Surrounding Horizon Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.09, 0]} receiveShadow>
          <circleGeometry args={[12, 32]} />
          <meshStandardMaterial color={bgFogColor} roughness={1} />
        </mesh>

        {/* Warm Light-Oak Plank Floor */}
        <RoundedBox args={[4.8, 0.16, 4.8]} radius={0.05} position={[0, -0.08, 0]} receiveShadow>
          <meshStandardMaterial color="#e2b98b" roughness={0.82} />
        </RoundedBox>
        {[-1.6, -0.8, 0, 0.8, 1.6].map((z, i) => (
          <mesh key={i} position={[0, 0.002, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[4.7, 0.018]} />
            <meshBasicMaterial color="#c99c6b" />
          </mesh>
        ))}

        {/* Interactive Toy Pointer Plane */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.01, 0]}
          onPointerDown={(e) => updateToyFromPointer(e, true)}
          onPointerMove={(e) => {
            if (toyActive || interactionMode === 'laser') {
              updateToyFromPointer(e, true);
            }
          }}
          onPointerUp={() => {
            if (interactionMode === 'feather') {
              setToyActive(false);
            }
          }}
        >
          <planeGeometry args={[4.6, 4.6]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>

        {/* Soft Woven Cream Area Rug */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.1, 0.004, 0.25]} receiveShadow>
          <circleGeometry args={[1.25, 36]} />
          <meshToonMaterial color="#faf3e3" gradientMap={gradientMap} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.1, 0.005, 0.25]}>
          <ringGeometry args={[1.1, 1.18, 36]} />
          <meshBasicMaterial color="#e7d6ba" />
        </mesh>

        {/* Two-Tone Walls + Floor-to-Ceiling Window Opening */}
        <group position={[0, 0, -2.25]}>
          <mesh position={[-1.65, 1.35, 0]} receiveShadow>
            <boxGeometry args={[1.5, 2.7, 0.14]} />
            <meshStandardMaterial color={wallUpper} roughness={0.9} />
          </mesh>
          <mesh position={[1.75, 1.35, 0]} receiveShadow>
            <boxGeometry args={[1.3, 2.7, 0.14]} />
            <meshStandardMaterial color={wallUpper} roughness={0.9} />
          </mesh>
          <mesh position={[0.15, 2.55, 0]}>
            <boxGeometry args={[2.1, 0.3, 0.14]} />
            <meshStandardMaterial color={wallUpper} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.06, 0.08]}>
            <boxGeometry args={[4.8, 0.12, 0.04]} />
            <meshStandardMaterial color="#ffffff" roughness={0.8} />
          </mesh>
        </group>

        <group position={[-2.34, 0, 0]}>
          <mesh position={[0, 1.65, 0]} receiveShadow>
            <boxGeometry args={[0.14, 1.9, 4.8]} />
            <meshStandardMaterial color={wallUpper} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.35, 0]} receiveShadow>
            <boxGeometry args={[0.14, 0.7, 4.8]} />
            <meshStandardMaterial color={wallLower} roughness={0.9} />
          </mesh>
          <mesh position={[0.08, 0.06, 0]}>
            <boxGeometry args={[0.04, 0.12, 4.8]} />
            <meshStandardMaterial color="#ffffff" roughness={0.8} />
          </mesh>
        </group>

        {/* Floor-to-Ceiling Glass Window + Volumetric Sunlight Shafts */}
        <group position={[0.15, 1.25, -2.2]}>
          {/* Window Frame */}
          <mesh position={[0, 0, -0.04]}>
            <boxGeometry args={[2.15, 2.4, 0.05]} />
            <meshStandardMaterial color="#8c684e" roughness={0.75} />
          </mesh>
          {/* Sky Pane */}
          <mesh position={[0, 0, -0.01]}>
            <planeGeometry args={[2.0, 2.25]} />
            <meshBasicMaterial color={skyColor} />
          </mesh>
          {/* Center Mullion */}
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.05, 2.25, 0.04]} />
            <meshStandardMaterial color="#8c684e" />
          </mesh>
          {/* Volumetric Sunbeams */}
          {period !== 'night' && (
            <>
              <mesh position={[-0.45, -0.52, 0.85]} rotation={[-0.68, 0, 0]}>
                <planeGeometry args={[0.9, 2.2]} />
                <meshBasicMaterial
                  color={period === 'sunset' ? '#ffd09b' : '#fff9dc'}
                  transparent
                  opacity={0.14}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <mesh position={[0.5, -0.52, 0.85]} rotation={[-0.68, 0, 0]}>
                <planeGeometry args={[0.9, 2.2]} />
                <meshBasicMaterial
                  color={period === 'sunset' ? '#ffd09b' : '#fff9dc'}
                  transparent
                  opacity={0.12}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </>
          )}
        </group>
        <SheerCurtains />
        <SunDustMotes visible={period !== 'night'} />
        {isRainy && <RainParticles />}

        {/* Cozy Plush Fabric Sofa (2 seats for playdates!) */}
        <group position={[0.15, 0, -1.48]}>
          {/* Seat Cushion */}
          <RoundedBox args={[1.65, 0.24, 0.72]} radius={0.08} position={[0, 0.22, 0]} castShadow receiveShadow>
            <meshToonMaterial color="#f5e6d3" gradientMap={gradientMap} />
          </RoundedBox>
          {/* Backrest */}
          <RoundedBox args={[1.65, 0.44, 0.2]} radius={0.08} position={[0, 0.46, -0.27]} castShadow>
            <meshToonMaterial color="#edd8be" gradientMap={gradientMap} />
          </RoundedBox>
          {/* Armrests */}
          <RoundedBox args={[0.18, 0.36, 0.72]} radius={0.07} position={[-0.78, 0.34, 0]} castShadow>
            <meshToonMaterial color="#edd8be" gradientMap={gradientMap} />
          </RoundedBox>
          <RoundedBox args={[0.18, 0.36, 0.72]} radius={0.07} position={[0.78, 0.34, 0]} castShadow>
            <meshToonMaterial color="#edd8be" gradientMap={gradientMap} />
          </RoundedBox>
          {/* Wooden Sofa Legs */}
          {[
            [-0.72, 0.06, 0.26],
            [0.72, 0.06, 0.26],
            [-0.72, 0.06, -0.26],
            [0.72, 0.06, -0.26],
          ].map(([lx, ly, lz], idx) => (
            <mesh key={idx} position={[lx, ly, lz]} castShadow>
              <cylinderGeometry args={[0.035, 0.025, 0.12, 8]} />
              <meshStandardMaterial color="#8c5e3c" />
            </mesh>
          ))}
          {/* Accent Throw Pillows */}
          <RoundedBox
            args={[0.24, 0.22, 0.1]}
            radius={0.04}
            position={[-0.56, 0.44, -0.1]}
            rotation={[0.2, 0.25, 0.1]}
          >
            <meshToonMaterial color="#f29f8d" gradientMap={gradientMap} />
          </RoundedBox>
          <RoundedBox
            args={[0.22, 0.2, 0.1]}
            radius={0.04}
            position={[0.56, 0.43, -0.1]}
            rotation={[0.2, -0.2, -0.12]}
          >
            <meshToonMaterial color="#a8d5ba" gradientMap={gradientMap} />
          </RoundedBox>
        </group>

        {/* Potted Houseplant by the Window */}
        <group position={[-1.25, 0, -1.78]}>
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.12, 0.32, 14]} />
            <meshToonMaterial color="#e89973" gradientMap={gradientMap} />
          </mesh>
          {[
            [0, 0.42, 0, 0.2, -0.1],
            [-0.12, 0.38, 0.08, 0.4, 0.35],
            [0.13, 0.39, -0.05, -0.35, -0.3],
            [0.04, 0.46, 0.1, 0.25, 0.1],
          ].map(([x, y, z, rx, rz], idx) => (
            <mesh key={idx} position={[x, y, z]} rotation={[rx, 0, rz]} scale={[0.9, 1.4, 0.25]} castShadow>
              <sphereGeometry args={[0.11, 10, 10]} />
              <meshToonMaterial color={idx % 2 === 0 ? '#5b8e55' : '#73a96b'} gradientMap={gradientMap} />
            </mesh>
          ))}
        </group>

        {/* Built-in Sisal Cat Scratching Tree (Upgraded when cat_tree equipped) */}
        <group
          position={[-1.72, 0, -0.42]}
          onClick={(e) => {
            e.stopPropagation();
            onInteractFurniture?.('cat_tree');
          }}
        >
          <RoundedBox args={[0.64, 0.08, 0.64]} radius={0.03} position={[0, 0.04, 0]} castShadow>
            <meshToonMaterial color="#ebd8c3" gradientMap={gradientMap} />
          </RoundedBox>
          <mesh position={[0, 0.46, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.085, 0.84, 12]} />
            <meshToonMaterial color="#c99c63" gradientMap={gradientMap} />
          </mesh>
          <RoundedBox args={[0.56, 0.08, 0.56]} radius={0.03} position={[0, 0.9, 0]} castShadow>
            <meshToonMaterial color="#f6ede2" gradientMap={gradientMap} />
          </RoundedBox>
          {/* Dangling Pom-Pom */}
          <mesh position={[0.2, 0.72, 0.2]}>
            <sphereGeometry args={[0.05, 10, 10]} />
            <meshToonMaterial color="#f29f8d" gradientMap={gradientMap} />
          </mesh>
          {furniture.includes('cat_tree') && (
            <>
              <mesh position={[0.14, 1.18, 0]} castShadow>
                <cylinderGeometry args={[0.065, 0.065, 0.52, 10]} />
                <meshToonMaterial color="#c99c63" gradientMap={gradientMap} />
              </mesh>
              <RoundedBox args={[0.46, 0.08, 0.46]} radius={0.03} position={[0.14, 1.45, 0]} castShadow>
                <meshToonMaterial color="#fff8ef" gradientMap={gradientMap} />
              </RoundedBox>
            </>
          )}
        </group>

        {/* Night Bedside Lamp */}
        {period === 'night' && (
          <group position={[1.95, 0, -1.75]}>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.04, 0.08, 0.5, 10]} />
              <meshStandardMaterial color="#4a4036" />
            </mesh>
            <mesh position={[0, 0.55, 0]}>
              <coneGeometry args={[0.2, 0.24, 12]} />
              <meshStandardMaterial color="#ffdf73" emissive="#ffdf73" emissiveIntensity={0.65} />
            </mesh>
          </group>
        )}

        <VibratingFridge vibrating={Boolean(thiefEvent)} />

        {/* Cute Fish-Shaped Food Bowl */}
        <group
          position={[-0.95, 0.07, 1.55]}
          onClick={(e) => {
            e.stopPropagation();
            onFeedKibble();
          }}
        >
          <mesh castShadow>
            <cylinderGeometry args={[0.25, 0.29, 0.13, 18]} />
            <meshToonMaterial color="#f07b5e" gradientMap={gradientMap} />
          </mesh>
          <mesh position={[0.26, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.11, 0.14, 3]} />
            <meshToonMaterial color="#f07b5e" gradientMap={gradientMap} />
          </mesh>
          <mesh position={[0, 0.055, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.04, 14]} />
            <meshToonMaterial color="#8d5524" gradientMap={gradientMap} />
          </mesh>
        </group>

        {/* Litter Box + 3D Poops */}
        <group
          position={[1.55, 0.09, 1.55]}
          onClick={(e) => {
            e.stopPropagation();
            onScoopPoop();
          }}
        >
          <RoundedBox args={[0.85, 0.18, 0.68]} radius={0.05} castShadow receiveShadow>
            <meshToonMaterial color="#90e0ef" gradientMap={gradientMap} />
          </RoundedBox>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[0.72, 0.04, 0.56]} />
            <meshToonMaterial color="#e9edc9" gradientMap={gradientMap} />
          </mesh>
          {Array.from({ length: Math.min(4, cat.poop_count) }).map((_, i) => (
            <mesh key={i} position={[-0.2 + i * 0.13, 0.14, (i % 2) * 0.12 - 0.06]} castShadow>
              <sphereGeometry args={[0.06, 10, 10]} />
              <meshToonMaterial color="#6b4226" gradientMap={gradientMap} />
            </mesh>
          ))}
        </group>

        {/* Cardboard Box */}
        {furniture.includes('cardboard_box') && (
          <group
            position={[-1.65, 0.24, 0.65]}
            onClick={(e) => {
              e.stopPropagation();
              onInteractFurniture?.('cardboard_box');
            }}
          >
            <RoundedBox args={[0.64, 0.48, 0.64]} radius={0.03} castShadow receiveShadow>
              <meshToonMaterial color="#d9ab73" gradientMap={gradientMap} />
            </RoundedBox>
            <mesh position={[0, 0.245, 0]}>
              <boxGeometry args={[0.64, 0.015, 0.12]} />
              <meshStandardMaterial color="#e9d8a6" roughness={0.4} />
            </mesh>
          </group>
        )}

        {furniture.includes('lucky_cat') && (
          <mesh position={[1.75, 0.22, -0.65]} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.42, 14]} />
            <meshToonMaterial color="#f7c833" gradientMap={gradientMap} />
          </mesh>
        )}

        {furniture.includes('retro_fan') && <SpinningFan />}

        {furniture.includes('neon_sign') && (
          <mesh position={[1.65, 1.75, -2.14]}>
            <boxGeometry args={[0.75, 0.35, 0.06]} />
            <meshStandardMaterial color="#1e1b2e" emissive="#ff4ecd" emissiveIntensity={0.85} />
          </mesh>
        )}

        <ContactShadows position={[0, 0.005, 0]} opacity={0.28} scale={7} blur={2.2} far={2.5} />

        {/* Interactive 3D Toys & Fur Brush Particles */}
        <FeatherWand3D targetRef={toyTargetRef} active={interactionMode === 'feather' && toyActive} />
        <LaserDot3D targetRef={toyTargetRef} active={interactionMode === 'laser' && toyActive} />
        <FurParticles3D spawnSignal={furBurst} furColor={furColor} />

        {/* Own Cat */}
        <Cat3D
          name={cat.name}
          breed={cat.breed}
          variant={cat.variant}
          stage={cat.stage}
          adultForm={cat.adult_form}
          equippedItem={cat.equipped_item}
          activeEffect={effectiveVisual}
          isSleeping={isSleeping}
          isOwnCat
          positionRef={catPosRef}
          initialPos={[0, 0, 0.25]}
          bounds={[1.45, 1.45]}
          interactionMode={interactionMode}
          toyTargetRef={toyTargetRef}
          toyActive={toyActive}
          foodBowlPos={[-0.95, 0, 1.55]}
          feedingTrigger={feedingTrigger}
          forcedAction={forcedAction}
          intimacyLevel={intimacyLevel}
          friendPosRef={activePlaydate ? friendPosRef : undefined}
          socialMode={
            activePlaydate
              ? playdateSocial === 'sofa_rest'
                ? 'sofa_rest'
                : playdateSocial === 'chase'
                ? 'chase_leader'
                : 'nuzzle'
              : 'none'
          }
          sofaSeatPos={[-0.18, 0.34, -1.45]}
          onPet={onPet}
          onToyCatch={onToyCatch}
          onBrushStroke={(pt) => {
            setFurBurst((prev) => ({ seq: (prev?.seq ?? 0) + 1, point: [pt.x, pt.y, pt.z] }));
            onBrushStroke?.();
          }}
          onBehaviorChange={onBehaviorChange}
        />

        {/* Co-op Playdate Friend Cat */}
        {activePlaydate && (
          <Cat3D
            name={activePlaydate.guest_cat_name}
            breed={activePlaydate.guest_breed}
            variant={activePlaydate.guest_variant}
            stage={activePlaydate.guest_stage}
            adultForm={activePlaydate.guest_adult_form}
            equippedItem={activePlaydate.guest_equipped_item}
            bubbleText={
              playdateSocial === 'sofa_rest'
                ? '一齊喺梳化休息 🛋️'
                : playdateSocial === 'chase'
                ? '追逐玩耍中！'
                : '寄宿串門中 💖'
            }
            positionRef={friendPosRef}
            friendPosRef={catPosRef}
            socialMode={
              playdateSocial === 'sofa_rest'
                ? 'sofa_rest'
                : playdateSocial === 'chase'
                ? 'chase_follower'
                : 'nuzzle'
            }
            sofaSeatPos={[0.45, 0.34, -1.45]}
            initialPos={[0.9, 0, -0.5]}
            bounds={[1.4, 1.4]}
          />
        )}

        {/* Visitor Cat */}
        {visitorEv && (
          <Cat3D
            name={visitorEv.visitor_cat_name}
            breed={visitorEv.visitor_breed}
            stage="adult"
            isShocked={visitorEv.event_type === 'steal_churu'}
            bubbleText={visitorEv.event_type === 'steal_churu' ? '偷食肉泥中!' : '幫手鏟屎!'}
            initialPos={[-0.85, 0, -0.8]}
            bounds={[1.2, 1.2]}
            onClick={() => onVisitorClick?.(visitorEv)}
          />
        )}

        <CameraRig
          followCat={followCat}
          controlsEnabled={interactionMode === 'idle'}
          catPosRef={catPosRef}
        />
      </Canvas>
    </div>
  );
};
