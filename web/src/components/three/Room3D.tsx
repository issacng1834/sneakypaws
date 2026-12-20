'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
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
  onPet?: () => void;
  onVisitorClick?: (ev: RoomEvent) => void;
  onScoopPoop: () => void;
  onFeedKibble: () => void;
  onInteractFurniture?: (id: string) => void;
}

const CameraRig: React.FC<{
  followCat: boolean;
  catPosRef: React.MutableRefObject<THREE.Vector3>;
}> = ({ followCat, catPosRef }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const goal = followCat
      ? new THREE.Vector3(catPosRef.current.x, 0.45, catPosRef.current.z)
      : new THREE.Vector3(0, 0.4, 0);
    ctrl.target.lerp(goal, Math.min(1, delta * 4.5));
    ctrl.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={2.2}
      maxDistance={6.8}
      minPolarAngle={Math.PI / 6}
      maxPolarAngle={Math.PI / 2.2}
      minAzimuthAngle={-Math.PI / 3}
      maxAzimuthAngle={Math.PI / 3}
    />
  );
};

const RainParticles: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const drops = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        x: -0.5 + (i % 5) * 0.25,
        y: 1.4 + (i % 3) * 0.35,
      })),
    []
  );
  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.children.forEach((c) => {
      c.position.y -= delta * 2.2;
      if (c.position.y < 0.85) c.position.y = 2.1;
    });
  });
  return (
    <group ref={groupRef} position={[0.1, 0, -2.02]}>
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
      ? -1.55 + Math.sin(state.clock.elapsedTime * 35) * 0.03
      : -1.55;
  });
  return (
    <group ref={ref} position={[-1.55, 0.7, -1.45]}>
      <RoundedBox args={[0.68, 1.4, 0.62]} radius={0.06} castShadow receiveShadow>
        <meshStandardMaterial color={vibrating ? '#ffb4a2' : '#f1f0ea'} roughness={0.5} />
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
  onPet,
  onVisitorClick,
  onScoopPoop,
  onFeedKibble,
  onInteractFurniture,
}) => {
  const [followCat, setFollowCat] = useState(true);
  const catPosRef = useRef(new THREE.Vector3(0, 0, 0.2));

  const { period, isRainy } = useMemo(() => {
    const h = new Date().getHours();
    const p: 'day' | 'sunset' | 'night' =
      h >= 6 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'sunset' : 'night';
    return { period: p, isRainy: (h + new Date().getDate()) % 3 === 0 };
  }, []);

  const bgFogColor =
    period === 'day' ? '#dfe8cc' : period === 'sunset' ? '#e8c4a2' : '#1d2533';
  const wallUpper = period === 'day' ? '#f5efe0' : period === 'sunset' ? '#ecc7a8' : '#3d4859';
  const wallLower = period === 'day' ? '#d9cbb3' : period === 'sunset' ? '#c99f7d' : '#2c3545';
  const skyColor = period === 'day' ? '#8ecae6' : period === 'sunset' ? '#f4a261' : '#1b263b';

  const visitorEv = thiefEvent || scoopEvent;

  return (
    <div className="relative w-full h-full">
      {/* Follow / Overview Camera Toggle */}
      <button
        type="button"
        onClick={() => setFollowCat((f) => !f)}
        className="absolute bottom-1.5 left-1.5 z-20 px-2 py-0.5 rounded-full bg-white/85 text-stone-800 text-[10px] font-black shadow-sm backdrop-blur-sm border border-stone-300"
      >
        {followCat ? '🎯 跟隨主子' : '🗺️ 全景'}
      </button>

      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [2.6, 2.3, 2.9], fov: 38 }}
      >
        <color attach="background" args={[bgFogColor]} />
        <fog attach="fog" args={[bgFogColor, 6.5, 13.5]} />

        {/* Warm Animal Crossing Lighting */}
        <hemisphereLight args={['#fff8e7', '#a3b18a', period === 'night' ? 0.45 : 0.85]} />
        <directionalLight
          position={[4, 7, 4]}
          intensity={period === 'night' ? 0.45 : 1.05}
          color={period === 'sunset' ? '#ffd1a3' : '#fffaf0'}
          castShadow
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
        />
        {/* Rim Light */}
        <directionalLight position={[-4, 3, -3]} intensity={0.45} color="#cde7ff" />

        {period === 'night' && (
          <pointLight position={[1.5, 1.2, -1.2]} intensity={2.4} distance={5} color="#ffdf73" />
        )}

        {/* Expanded Soft Surrounding Ground */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.09, 0]} receiveShadow>
          <circleGeometry args={[11, 32]} />
          <meshStandardMaterial color={bgFogColor} roughness={1} />
        </mesh>

        {/* Warm Plank Wood Floor */}
        <RoundedBox args={[4.2, 0.16, 4.2]} radius={0.05} position={[0, -0.08, 0]} receiveShadow>
          <meshStandardMaterial color="#d8a878" roughness={0.85} />
        </RoundedBox>
        {[-1.4, -0.7, 0, 0.7, 1.4].map((z, i) => (
          <mesh key={i} position={[0, 0.002, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[4.1, 0.02]} />
            <meshBasicMaterial color="#b88656" />
          </mesh>
        ))}

        {/* Two-Tone Walls + Baseboard Trim */}
        <group position={[0, 0, -2.04]}>
          <mesh position={[0, 1.45, 0]} receiveShadow>
            <boxGeometry args={[4.2, 1.7, 0.12]} />
            <meshStandardMaterial color={wallUpper} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.35, 0]} receiveShadow>
            <boxGeometry args={[4.2, 0.7, 0.12]} />
            <meshStandardMaterial color={wallLower} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.06, 0.07]}>
            <boxGeometry args={[4.2, 0.12, 0.04]} />
            <meshStandardMaterial color="#ffffff" roughness={0.8} />
          </mesh>
        </group>

        <group position={[-2.04, 0, 0]}>
          <mesh position={[0, 1.45, 0]} receiveShadow>
            <boxGeometry args={[0.12, 1.7, 4.2]} />
            <meshStandardMaterial color={wallUpper} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.35, 0]} receiveShadow>
            <boxGeometry args={[0.12, 0.7, 4.2]} />
            <meshStandardMaterial color={wallLower} roughness={0.9} />
          </mesh>
          <mesh position={[0.07, 0.06, 0]}>
            <boxGeometry args={[0.04, 0.12, 4.2]} />
            <meshStandardMaterial color="#ffffff" roughness={0.8} />
          </mesh>
        </group>

        {/* Framed Window + Soft Light Shaft */}
        <group position={[0.1, 1.38, -1.96]}>
          <mesh>
            <boxGeometry args={[1.25, 0.9, 0.05]} />
            <meshStandardMaterial color="#6e4f3a" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[1.08, 0.74, 0.04]} />
            <meshBasicMaterial color={skyColor} />
          </mesh>
          {period === 'day' && (
            <mesh position={[0, -0.55, 0.65]} rotation={[-0.6, 0, 0]}>
              <planeGeometry args={[1.05, 1.5]} />
              <meshBasicMaterial color="#fff8d6" transparent opacity={0.14} side={THREE.DoubleSide} />
            </mesh>
          )}
        </group>
        {isRainy && <RainParticles />}

        {/* Night Bedside Lamp */}
        {period === 'night' && (
          <group position={[1.65, 0, -1.65]}>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.04, 0.08, 0.5, 10]} />
              <meshStandardMaterial color="#3a342c" />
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
          position={[-0.9, 0.07, 1.38]}
          onClick={(e) => {
            e.stopPropagation();
            onFeedKibble();
          }}
        >
          <mesh castShadow>
            <cylinderGeometry args={[0.25, 0.29, 0.13, 18]} />
            <meshStandardMaterial color="#f07b5e" roughness={0.6} />
          </mesh>
          <mesh position={[0.26, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.11, 0.14, 3]} />
            <meshStandardMaterial color="#f07b5e" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.055, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.04, 14]} />
            <meshStandardMaterial color="#8d5524" roughness={0.9} />
          </mesh>
        </group>

        {/* Litter Box + 3D Poops */}
        <group
          position={[1.38, 0.09, 1.38]}
          onClick={(e) => {
            e.stopPropagation();
            onScoopPoop();
          }}
        >
          <RoundedBox args={[0.85, 0.18, 0.68]} radius={0.05} castShadow receiveShadow>
            <meshStandardMaterial color="#90e0ef" roughness={0.6} />
          </RoundedBox>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[0.72, 0.04, 0.56]} />
            <meshStandardMaterial color="#e9edc9" roughness={0.95} />
          </mesh>
          {Array.from({ length: Math.min(4, cat.poop_count) }).map((_, i) => (
            <mesh key={i} position={[-0.2 + i * 0.13, 0.14, (i % 2) * 0.12 - 0.06]} castShadow>
              <sphereGeometry args={[0.06, 10, 10]} />
              <meshStandardMaterial color="#6b4226" roughness={0.9} />
            </mesh>
          ))}
        </group>

        {/* Detailed Cardboard Box (tape strip + scratch marks) */}
        {furniture.includes('cardboard_box') && (
          <group
            position={[-1.4, 0.24, 0.45]}
            onClick={(e) => {
              e.stopPropagation();
              onInteractFurniture?.('cardboard_box');
            }}
          >
            <RoundedBox args={[0.64, 0.48, 0.64]} radius={0.03} castShadow receiveShadow>
              <meshStandardMaterial color="#d9ab73" roughness={0.9} />
            </RoundedBox>
            <mesh position={[0, 0.245, 0]}>
              <boxGeometry args={[0.64, 0.015, 0.12]} />
              <meshStandardMaterial color="#e9d8a6" roughness={0.4} />
            </mesh>
            <mesh position={[0.325, 0.02, 0.06]} rotation={[0, 0, 0.2]}>
              <boxGeometry args={[0.01, 0.18, 0.02]} />
              <meshStandardMaterial color="#8c5e35" />
            </mesh>
          </group>
        )}

        {/* Multi-Tier Sisal Cat Tree */}
        {furniture.includes('cat_tree') && (
          <group
            position={[-1.45, 0, -0.45]}
            onClick={(e) => {
              e.stopPropagation();
              onInteractFurniture?.('cat_tree');
            }}
          >
            <RoundedBox args={[0.68, 0.08, 0.68]} radius={0.03} position={[0, 0.04, 0]} castShadow>
              <meshStandardMaterial color="#e6ccb2" roughness={0.9} />
            </RoundedBox>
            <mesh position={[0, 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.09, 0.92, 12]} />
              <meshStandardMaterial color="#c2955e" roughness={0.95} />
            </mesh>
            <RoundedBox args={[0.58, 0.08, 0.58]} radius={0.03} position={[0, 0.98, 0]} castShadow>
              <meshStandardMaterial color="#ede0d4" roughness={0.9} />
            </RoundedBox>
          </group>
        )}

        {furniture.includes('lucky_cat') && (
          <mesh position={[1.45, 0.22, -0.6]} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.42, 14]} />
            <meshStandardMaterial color="#f7c833" metalness={0.25} roughness={0.4} />
          </mesh>
        )}

        {furniture.includes('retro_fan') && <SpinningFan />}

        {furniture.includes('neon_sign') && (
          <mesh position={[1.25, 1.65, -1.94]}>
            <boxGeometry args={[0.75, 0.35, 0.06]} />
            <meshStandardMaterial color="#1e1b2e" emissive="#ff4ecd" emissiveIntensity={0.85} />
          </mesh>
        )}

        <ContactShadows position={[0, 0.005, 0]} opacity={0.35} scale={6} blur={2} far={2.5} />

        {/* Own Cat (Tap to Pet!) */}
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
          initialPos={[0, 0, 0.2]}
          bounds={[1.1, 1.1]}
          onPet={onPet}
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
            bounds={[1.1, 1.1]}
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
            initialPos={[-0.8, 0, -0.8]}
            bounds={[1.05, 1.05]}
            onClick={() => onVisitorClick?.(visitorEv)}
          />
        )}

        <CameraRig followCat={followCat} catPosRef={catPosRef} />
      </Canvas>
    </div>
  );
};
