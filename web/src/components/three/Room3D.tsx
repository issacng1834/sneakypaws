'use client';

import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { Cat, Playdate, RoomEvent } from '@/lib/types';
import { Cat3D } from './Cat3D';

interface Room3DProps {
  cat: Cat;
  furniture: string[];
  activePlaydate: Playdate | null;
  thiefEvent?: RoomEvent;
  scoopEvent?: RoomEvent;
  isSleeping?: boolean;
  effectiveVisual?: string | null;
  onCatClick: () => void;
  onVisitorClick?: (ev: RoomEvent) => void;
  onScoopPoop: () => void;
  onFeedKibble: () => void;
  onInteractFurniture?: (id: string) => void;
}

const RainParticles: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const drops = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        x: -0.6 + (i % 5) * 0.3,
        y: 1.5 + (i % 3) * 0.4,
      })),
    []
  );
  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.children.forEach((c) => {
      c.position.y -= delta * 2.2;
      if (c.position.y < 0.8) c.position.y = 2.4;
    });
  });
  return (
    <group ref={groupRef} position={[-0.7, 0, -2.02]}>
      {drops.map((d, idx) => (
        <mesh key={idx} position={[d.x, d.y, 0]}>
          <boxGeometry args={[0.02, 0.12, 0.02]} />
          <meshBasicMaterial color="#cceeff" />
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
    <group position={[1.45, 0, -1.4]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.06, 0.5, 8]} />
        <meshStandardMaterial color="#457b9d" />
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
    if (vibrating) {
      ref.current.position.x = -1.55 + Math.sin(state.clock.elapsedTime * 35) * 0.03;
    } else {
      ref.current.position.x = -1.55;
    }
  });
  return (
    <group ref={ref} position={[-1.55, 0.7, -1.45]}>
      <RoundedBox args={[0.68, 1.4, 0.62]} radius={0.05} castShadow receiveShadow>
        <meshStandardMaterial color={vibrating ? '#ffb4a2' : '#e5e5e5'} roughness={0.4} />
      </RoundedBox>
      <mesh position={[0.24, 0.2, 0.32]}>
        <boxGeometry args={[0.04, 0.35, 0.04]} />
        <meshStandardMaterial color="#8d99ae" />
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
  onCatClick,
  onVisitorClick,
  onScoopPoop,
  onFeedKibble,
  onInteractFurniture,
}) => {
  const { period, isRainy } = useMemo(() => {
    const h = new Date().getHours();
    const p: 'day' | 'sunset' | 'night' =
      h >= 6 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'sunset' : 'night';
    return { period: p, isRainy: (h + new Date().getDate()) % 3 === 0 };
  }, []);

  const wallColor = period === 'day' ? '#e6dec8' : period === 'sunset' ? '#e6b89c' : '#4a5568';
  const skyColor = period === 'day' ? '#8ecae6' : period === 'sunset' ? '#f4a261' : '#1b263b';
  const ambientIntensity = period === 'day' ? 0.85 : period === 'sunset' ? 0.65 : 0.42;

  const visitorEv = thiefEvent || scoopEvent;

  return (
    <div className="w-full h-full min-h-[215px] rounded overflow-hidden">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [4.9, 4.5, 4.9], fov: 36 }}
      >
        <color attach="background" args={[period === 'night' ? '#1c2430' : '#b8c796']} />
        <ambientLight intensity={ambientIntensity} />
        <directionalLight
          position={[4, 7, 4]}
          intensity={period === 'night' ? 0.55 : 1.15}
          color={period === 'sunset' ? '#ffd1a3' : '#ffffff'}
          castShadow
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
        />

        {period === 'night' && (
          <pointLight position={[1.5, 1.2, 1.2]} intensity={2.2} distance={4.5} color="#ffdf73" />
        )}

        {/* Isometric Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <boxGeometry args={[4.2, 4.2, 0.16]} />
          <meshStandardMaterial color="#d4a373" roughness={0.85} />
        </mesh>

        {/* Back Wall & Left Wall */}
        <mesh position={[0, 1.15, -2.02]} receiveShadow>
          <boxGeometry args={[4.2, 2.3, 0.12]} />
          <meshStandardMaterial color={wallColor} roughness={0.9} />
        </mesh>
        <mesh position={[-2.02, 1.15, 0]} receiveShadow>
          <boxGeometry args={[0.12, 2.3, 4.2]} />
          <meshStandardMaterial color={wallColor} roughness={0.9} />
        </mesh>

        {/* 3D Window */}
        <group position={[0.1, 1.35, -1.94]}>
          <mesh>
            <boxGeometry args={[1.25, 0.9, 0.05]} />
            <meshStandardMaterial color="#5c4033" />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[1.08, 0.74, 0.04]} />
            <meshBasicMaterial color={skyColor} />
          </mesh>
        </group>
        {isRainy && <RainParticles />}

        {/* Night Bedside Lamp */}
        {period === 'night' && (
          <group position={[1.65, 0, -1.65]}>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.04, 0.08, 0.5, 8]} />
              <meshStandardMaterial color="#3a342c" />
            </mesh>
            <mesh position={[0, 0.55, 0]}>
              <coneGeometry args={[0.2, 0.24, 10]} />
              <meshStandardMaterial color="#ffdf73" emissive="#ffdf73" emissiveIntensity={0.6} />
            </mesh>
          </group>
        )}

        {/* Vibrating Fridge */}
        <VibratingFridge vibrating={Boolean(thiefEvent)} />

        {/* Interactive Food Bowl */}
        <group
          position={[-0.9, 0.08, 1.45]}
          onClick={(e) => {
            e.stopPropagation();
            onFeedKibble();
          }}
        >
          <mesh castShadow>
            <cylinderGeometry args={[0.26, 0.3, 0.14, 14]} />
            <meshStandardMaterial color="#e06d53" />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.04, 12]} />
            <meshStandardMaterial color="#8d5524" />
          </mesh>
        </group>

        {/* Interactive Litter Box + 3D Poops */}
        <group
          position={[1.38, 0.1, 1.38]}
          onClick={(e) => {
            e.stopPropagation();
            onScoopPoop();
          }}
        >
          <RoundedBox args={[0.85, 0.2, 0.68]} radius={0.04} castShadow receiveShadow>
            <meshStandardMaterial color="#90e0ef" />
          </RoundedBox>
          <mesh position={[0, 0.09, 0]}>
            <boxGeometry args={[0.72, 0.04, 0.56]} />
            <meshStandardMaterial color="#e9edc9" />
          </mesh>
          {Array.from({ length: Math.min(4, cat.poop_count) }).map((_, i) => (
            <mesh key={i} position={[-0.2 + i * 0.13, 0.15, (i % 2) * 0.12 - 0.06]} castShadow>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshStandardMaterial color="#6b4226" />
            </mesh>
          ))}
        </group>

        {/* Equipped 3D Furniture */}
        {furniture.includes('cardboard_box') && (
          <group
            position={[-1.4, 0.24, 0.45]}
            onClick={(e) => {
              e.stopPropagation();
              onInteractFurniture?.('cardboard_box');
            }}
          >
            <RoundedBox args={[0.64, 0.48, 0.64]} radius={0.03} castShadow receiveShadow>
              <meshStandardMaterial color="#d9ab73" />
            </RoundedBox>
          </group>
        )}

        {furniture.includes('cat_tree') && (
          <group
            position={[-1.45, 0, -0.45]}
            onClick={(e) => {
              e.stopPropagation();
              onInteractFurniture?.('cat_tree');
            }}
          >
            <mesh position={[0, 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.1, 1.0, 10]} />
              <meshStandardMaterial color="#c2955e" />
            </mesh>
            <RoundedBox args={[0.65, 0.1, 0.65]} radius={0.03} position={[0, 1.0, 0]} castShadow>
              <meshStandardMaterial color="#a47148" />
            </RoundedBox>
          </group>
        )}

        {furniture.includes('lucky_cat') && (
          <mesh position={[1.45, 0.22, -0.6]} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.42, 12]} />
            <meshStandardMaterial color="#f7c833" metalness={0.3} roughness={0.4} />
          </mesh>
        )}

        {furniture.includes('retro_fan') && <SpinningFan />}

        {furniture.includes('neon_sign') && (
          <mesh position={[1.25, 1.65, -1.94]}>
            <boxGeometry args={[0.75, 0.35, 0.06]} />
            <meshStandardMaterial color="#1e1b2e" emissive="#ff4ecd" emissiveIntensity={0.8} />
          </mesh>
        )}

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
          initialPos={[0, 0, 0.2]}
          bounds={[1.15, 1.15]}
          onClick={onCatClick}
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
            bubbleText="寄宿玩耍中"
            initialPos={[0.9, 0, -0.5]}
            bounds={[1.15, 1.15]}
          />
        )}

        {/* Visitor Cat (Thief or Helper) */}
        {visitorEv && (
          <Cat3D
            name={visitorEv.visitor_cat_name}
            breed={visitorEv.visitor_breed}
            stage="adult"
            isShocked={visitorEv.event_type === 'steal_churu'}
            bubbleText={visitorEv.event_type === 'steal_churu' ? '偷食肉泥中!' : '幫手鏟屎!'}
            initialPos={[-0.8, 0, -0.8]}
            bounds={[1.1, 1.1]}
            onClick={() => onVisitorClick?.(visitorEv)}
          />
        )}

        <OrbitControls
          enablePan={false}
          minDistance={4.2}
          maxDistance={9.0}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 2.25}
          minAzimuthAngle={-Math.PI / 3}
          maxAzimuthAngle={Math.PI / 3}
        />
      </Canvas>
    </div>
  );
};
