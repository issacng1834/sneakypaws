'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { ParkCat } from '@/lib/types';
import { Cat3D } from './Cat3D';

interface Park3DProps {
  myAcademyId: string;
  onlineCats: ParkCat[];
  serverTime: number;
  onSelectCat: (cat: ParkCat) => void;
  onPetOwnCat?: () => void;
}

const ParkCameraRig: React.FC<{
  followCat: boolean;
  myCatPosRef: React.MutableRefObject<THREE.Vector3>;
}> = ({ followCat, myCatPosRef }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const goal = followCat
      ? new THREE.Vector3(myCatPosRef.current.x, 0.45, myCatPosRef.current.z)
      : new THREE.Vector3(0, 0.4, 0);
    ctrl.target.lerp(goal, Math.min(1, delta * 4));
    ctrl.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={2.4}
      maxDistance={8.5}
      minPolarAngle={Math.PI / 6}
      maxPolarAngle={Math.PI / 2.2}
      minAzimuthAngle={-Math.PI / 2.5}
      maxAzimuthAngle={Math.PI / 2.5}
    />
  );
};

export const Park3D: React.FC<Park3DProps> = ({
  myAcademyId,
  onlineCats,
  serverTime,
  onSelectCat,
  onPetOwnCat,
}) => {
  const [followCat, setFollowCat] = useState(false);
  const myCatPosRef = useRef(new THREE.Vector3(0, 0, 0));

  const isDuskOrNight = useMemo(() => {
    const h = new Date().getHours();
    return h >= 17 || h < 6;
  }, []);

  const skyFog = isDuskOrNight ? '#2a3d52' : '#cbe8ec';

  return (
    <div className="relative w-full h-full">
      <button
        type="button"
        onClick={() => setFollowCat((f) => !f)}
        className="absolute bottom-1.5 left-1.5 z-20 px-2 py-0.5 rounded-full bg-white/85 text-stone-800 text-[10px] font-black shadow-sm backdrop-blur-sm border border-stone-300"
      >
        {followCat ? '🎯 跟隨主子' : '🗺️ 全景'}
      </button>

      <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 3.6, 4.8], fov: 38 }}>
        <color attach="background" args={[skyFog]} />
        <fog attach="fog" args={[skyFog, 8, 17]} />

        <hemisphereLight args={['#fffdf5', '#6b8f5e', isDuskOrNight ? 0.55 : 0.9]} />
        <directionalLight
          position={[5, 8, 5]}
          intensity={isDuskOrNight ? 0.55 : 1.05}
          castShadow
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
        />
        <directionalLight position={[-4, 3, -3]} intensity={0.4} color="#d4f1f9" />

        {/* Expanded Outer Grass Terrain */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
          <circleGeometry args={[14, 36]} />
          <meshStandardMaterial color="#7da66f" roughness={0.95} />
        </mesh>

        {/* Inner Lighter Lawn Patch */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} receiveShadow>
          <circleGeometry args={[3.6, 32]} />
          <meshStandardMaterial color="#96bd86" roughness={0.95} />
        </mesh>

        {/* Curved Cream Stone Stepping Path */}
        {[
          [-2.6, 0.4],
          [-1.7, 0.1],
          [-0.8, -0.15],
          [0.1, -0.2],
          [1.0, 0.0],
          [1.9, 0.3],
          [2.7, 0.5],
        ].map(([x, z], idx) => (
          <mesh key={idx} rotation={[-Math.PI / 2, 0, idx * 0.2]} position={[x, -0.01, z]} receiveShadow>
            <circleGeometry args={[0.38, 12]} />
            <meshStandardMaterial color="#f2ead3" roughness={0.95} />
          </mesh>
        ))}

        {/* Cloud-Cluster Animal Crossing Trees */}
        {[
          [-2.8, -1.9],
          [2.9, -1.8],
          [-2.6, 1.9],
        ].map(([x, z], idx) => (
          <group key={idx} position={[x, 0, z]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.13, 0.17, 0.9, 10]} />
              <meshStandardMaterial color="#704a2e" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.05, 0]} castShadow>
              <sphereGeometry args={[0.48, 16, 16]} />
              <meshStandardMaterial color="#588157" roughness={0.88} />
            </mesh>
            <mesh position={[-0.28, 0.95, 0.18]} castShadow>
              <sphereGeometry args={[0.34, 14, 14]} />
              <meshStandardMaterial color="#6a994e" roughness={0.88} />
            </mesh>
            <mesh position={[0.26, 0.98, -0.15]} castShadow>
              <sphereGeometry args={[0.36, 14, 14]} />
              <meshStandardMaterial color="#4f772d" roughness={0.88} />
            </mesh>
          </group>
        ))}

        {/* 3D Flower Clusters */}
        {[
          [-1.2, 1.5, '#ff758f'],
          [1.4, -1.5, '#ffd166'],
          [-1.9, -1.1, '#a0c4ff'],
          [0.6, 1.8, '#ff758f'],
        ].map(([x, z, col], i) => (
          <group key={i} position={[x as number, 0.04, z as number]}>
            <mesh>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshStandardMaterial color={col as string} roughness={0.8} />
            </mesh>
            <mesh position={[0.12, 0, 0.08]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshStandardMaterial color="#ffffff" roughness={0.8} />
            </mesh>
          </group>
        ))}

        {/* White Wooden Picket Fence */}
        {[-2.0, -1.4, -0.8, -0.2, 0.4, 1.0, 1.6].map((x, i) => (
          <mesh key={i} position={[x, 0.22, -2.55]} castShadow>
            <boxGeometry args={[0.1, 0.44, 0.05]} />
            <meshStandardMaterial color="#faf7f0" roughness={0.85} />
          </mesh>
        ))}
        <mesh position={[-0.2, 0.3, -2.55]}>
          <boxGeometry args={[3.9, 0.06, 0.04]} />
          <meshStandardMaterial color="#faf7f0" roughness={0.85} />
        </mesh>

        {/* Park Bench */}
        <group position={[0, 0, -2.0]}>
          <RoundedBox args={[1.35, 0.09, 0.42]} radius={0.02} position={[0, 0.34, 0]} castShadow>
            <meshStandardMaterial color="#a47148" roughness={0.85} />
          </RoundedBox>
          <RoundedBox args={[1.35, 0.32, 0.08]} radius={0.02} position={[0, 0.54, -0.18]} castShadow>
            <meshStandardMaterial color="#a47148" roughness={0.85} />
          </RoundedBox>
        </group>

        {/* Detailed Dried Fish Stall (木柱 + 條紋雨棚 + 掛燈籠 + 魚乾招牌) */}
        <group position={[2.25, 0, 1.55]}>
          <RoundedBox args={[1.1, 0.65, 0.65]} radius={0.04} position={[0, 0.32, 0]} castShadow>
            <meshStandardMaterial color="#d4a373" roughness={0.85} />
          </RoundedBox>
          <RoundedBox args={[1.26, 0.12, 0.85]} radius={0.03} position={[0, 1.24, 0]} castShadow>
            <meshStandardMaterial color="#e06d53" roughness={0.8} />
          </RoundedBox>
          <mesh position={[0, 1.25, 0.43]}>
            <boxGeometry args={[0.9, 0.1, 0.03]} />
            <meshStandardMaterial color="#f7c833" />
          </mesh>
          {/* Glowing Lantern */}
          <mesh position={[-0.5, 1.04, 0.36]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial color="#ffbe0b" emissive="#ff9f1c" emissiveIntensity={0.8} />
          </mesh>
          {[-0.48, 0.48].map((px, i) => (
            <mesh key={i} position={[px, 0.9, 0.28]}>
              <cylinderGeometry args={[0.04, 0.04, 0.65, 8]} />
              <meshStandardMaterial color="#6c462b" />
            </mesh>
          ))}
        </group>

        {/* Vintage Streetlamp (Warm Glow at Dusk/Night) */}
        <group position={[-1.4, 0, -1.95]}>
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.04, 0.06, 1.44, 10]} />
            <meshStandardMaterial color="#2b2d42" />
          </mesh>
          <mesh position={[0, 1.5, 0]}>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshStandardMaterial
              color="#ffdf73"
              emissive="#ffdf73"
              emissiveIntensity={isDuskOrNight ? 1.4 : 0.3}
            />
          </mesh>
          {isDuskOrNight && (
            <pointLight position={[0, 1.5, 0]} intensity={2.2} distance={5} color="#ffdf73" />
          )}
        </group>

        <ContactShadows position={[0, -0.02, 0]} opacity={0.32} scale={8} blur={2} far={2.5} />

        {/* Online Cats */}
        {onlineCats.map((c, idx) => {
          const showPhrase = c.park_phrase && serverTime - c.park_phrase_at < 45_000;
          const startX = ((idx % 4) - 1.5) * 1.0;
          const startZ = (Math.floor(idx / 4) - 0.5) * 1.1;
          const isOwn = c.academy_id === myAcademyId;
          return (
            <Cat3D
              key={c.academy_id}
              name={c.cat_name}
              breed={c.breed}
              variant={c.variant}
              stage={c.stage}
              adultForm={c.adult_form}
              equippedItem={c.equipped_item}
              activeEffect={c.active_effect}
              isOwnCat={isOwn}
              positionRef={isOwn ? myCatPosRef : undefined}
              bubbleText={showPhrase ? c.park_phrase : null}
              initialPos={[startX, 0, startZ]}
              bounds={[2.1, 1.5]}
              onPet={isOwn ? onPetOwnCat : undefined}
              onClick={() => onSelectCat(c)}
            />
          );
        })}

        <ParkCameraRig followCat={followCat} myCatPosRef={myCatPosRef} />
      </Canvas>
    </div>
  );
};
