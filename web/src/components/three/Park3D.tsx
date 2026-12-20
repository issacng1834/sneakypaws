'use client';

import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, RoundedBox } from '@react-three/drei';
import type { ParkCat } from '@/lib/types';
import { Cat3D } from './Cat3D';

interface Park3DProps {
  onlineCats: ParkCat[];
  serverTime: number;
  onSelectCat: (cat: ParkCat) => void;
}

export const Park3D: React.FC<Park3DProps> = ({
  onlineCats,
  serverTime,
  onSelectCat,
}) => {
  return (
    <div className="w-full h-full min-h-[210px] rounded overflow-hidden">
      <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 5.2, 6.2], fov: 40 }}>
        <color attach="background" args={['#a8dadc']} />
        <ambientLight intensity={0.85} />
        <directionalLight
          position={[5, 8, 5]}
          intensity={1.1}
          castShadow
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
        />

        {/* Grass Plaza */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <boxGeometry args={[7.2, 5.6, 0.2]} />
          <meshStandardMaterial color="#8ab17d" roughness={0.9} />
        </mesh>

        {/* Stone Path */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
          <boxGeometry args={[6.4, 1.2, 0.18]} />
          <meshStandardMaterial color="#e5e5e5" roughness={0.95} />
        </mesh>

        {/* 3D Trees */}
        {[
          [-2.7, -1.9],
          [2.7, -1.8],
          [-2.6, 1.8],
        ].map(([x, z], idx) => (
          <group key={idx} position={[x, 0, z]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.16, 0.9, 8]} />
              <meshStandardMaterial color="#6c462b" />
            </mesh>
            <mesh position={[0, 1.1, 0]} castShadow>
              <sphereGeometry args={[0.55, 12, 12]} />
              <meshStandardMaterial color="#4f772d" />
            </mesh>
          </group>
        ))}

        {/* Park Bench */}
        <group position={[0, 0, -2.0]}>
          <RoundedBox args={[1.4, 0.1, 0.45]} radius={0.02} position={[0, 0.35, 0]} castShadow>
            <meshStandardMaterial color="#a47148" />
          </RoundedBox>
          <RoundedBox args={[1.4, 0.35, 0.08]} radius={0.02} position={[0, 0.58, -0.2]} castShadow>
            <meshStandardMaterial color="#a47148" />
          </RoundedBox>
        </group>

        {/* Dried Fish Snack Stall (魚乾小食攤) */}
        <group position={[2.2, 0, 1.6]}>
          <RoundedBox args={[1.1, 0.7, 0.7]} radius={0.03} position={[0, 0.35, 0]} castShadow>
            <meshStandardMaterial color="#e06d53" />
          </RoundedBox>
          <RoundedBox args={[1.3, 0.12, 0.9]} radius={0.03} position={[0, 1.25, 0]} castShadow>
            <meshStandardMaterial color="#f7c833" />
          </RoundedBox>
          <mesh position={[-0.5, 0.9, 0.3]}>
            <cylinderGeometry args={[0.04, 0.04, 0.7, 6]} />
            <meshStandardMaterial color="#5c4033" />
          </mesh>
          <mesh position={[0.5, 0.9, 0.3]}>
            <cylinderGeometry args={[0.04, 0.04, 0.7, 6]} />
            <meshStandardMaterial color="#5c4033" />
          </mesh>
        </group>

        {/* Park Streetlamp */}
        <group position={[-1.4, 0, -1.9]}>
          <mesh position={[0, 0.75, 0]}>
            <cylinderGeometry args={[0.04, 0.06, 1.5, 8]} />
            <meshStandardMaterial color="#2b2d42" />
          </mesh>
          <mesh position={[0, 1.55, 0]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color="#ffdf73" emissive="#ffdf73" emissiveIntensity={0.8} />
          </mesh>
        </group>

        {/* Online Cats Strolling */}
        {onlineCats.map((c, idx) => {
          const showPhrase = c.park_phrase && serverTime - c.park_phrase_at < 45_000;
          const startX = ((idx % 4) - 1.5) * 1.1;
          const startZ = (Math.floor(idx / 4) - 0.5) * 1.2;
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
              bubbleText={showPhrase ? c.park_phrase : null}
              initialPos={[startX, 0, startZ]}
              bounds={[2.2, 1.6]}
              onClick={() => onSelectCat(c)}
            />
          );
        })}

        <OrbitControls
          enablePan={false}
          minDistance={4.2}
          maxDistance={10.5}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 2.25}
          minAzimuthAngle={-Math.PI / 2.5}
          maxAzimuthAngle={Math.PI / 2.5}
        />
      </Canvas>
    </div>
  );
};
