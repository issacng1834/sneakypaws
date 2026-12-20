'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getToonGradientMap } from './toonUtils';

export interface FurBurstSignal {
  seq: number;
  point: [number, number, number];
}

interface FurParticle {
  id: number;
  origin: [number, number, number];
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  swayPhase: number;
  isSparkle: boolean;
  createdAt: number;
}

const FurTuftMesh: React.FC<{
  particle: FurParticle;
  furColor: string;
  gradientMap: THREE.DataTexture;
}> = ({ particle, furColor, gradientMap }) => {
  const ref = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshToonMaterial>(null);

  useFrame((state) => {
    const mesh = ref.current;
    if (!mesh) return;
    const elapsed = (Date.now() - particle.createdAt) / 1000;
    const life = Math.min(1, elapsed / 1.5);

    mesh.position.set(
      particle.origin[0] + particle.vx * elapsed + Math.sin(state.clock.elapsedTime * 4.5 + particle.swayPhase) * 0.05,
      particle.origin[1] + particle.vy * elapsed,
      particle.origin[2] + particle.vz * elapsed + Math.cos(state.clock.elapsedTime * 3.8 + particle.swayPhase) * 0.05
    );
    mesh.rotation.z = state.clock.elapsedTime * 2.2 + particle.swayPhase;
    mesh.rotation.x = state.clock.elapsedTime * 1.4;

    const s = particle.scale * (1 - life * 0.6);
    mesh.scale.set(s, s * 0.75, s);
    if (matRef.current) {
      matRef.current.opacity = Math.max(0, (1 - life) * 0.92);
    }
  });

  return (
    <mesh ref={ref}>
      {particle.isSparkle ? (
        <octahedronGeometry args={[0.04, 0]} />
      ) : (
        <sphereGeometry args={[0.045, 8, 8]} />
      )}
      <meshToonMaterial
        ref={matRef}
        color={particle.isSparkle ? '#fff3b0' : furColor}
        gradientMap={gradientMap}
        transparent
        opacity={0.9}
      />
    </mesh>
  );
};

export const FurParticles3D: React.FC<{
  spawnSignal: FurBurstSignal | null;
  furColor: string;
}> = ({ spawnSignal, furColor }) => {
  const [particles, setParticles] = useState<FurParticle[]>([]);
  const gradientMap = useMemo(() => getToonGradientMap(), []);

  useEffect(() => {
    if (!spawnSignal || spawnSignal.seq <= 0) return;
    const now = Date.now();
    const spawned: FurParticle[] = Array.from({ length: 5 }, (_, i) => ({
      id: now + i + Math.random(),
      origin: [
        spawnSignal.point[0] + (Math.random() - 0.5) * 0.14,
        spawnSignal.point[1] + 0.05 + Math.random() * 0.08,
        spawnSignal.point[2] + (Math.random() - 0.5) * 0.14,
      ],
      vx: (Math.random() - 0.5) * 0.28,
      vy: 0.35 + Math.random() * 0.32,
      vz: (Math.random() - 0.5) * 0.28,
      scale: 0.7 + Math.random() * 0.55,
      swayPhase: Math.random() * Math.PI * 2,
      isSparkle: i === 4,
      createdAt: now,
    }));

    setParticles((prev) => [...prev.filter((p) => now - p.createdAt < 1500), ...spawned].slice(-36));

    const timer = window.setTimeout(() => {
      const t = Date.now();
      setParticles((prev) => prev.filter((p) => t - p.createdAt < 1500));
    }, 1550);
    return () => window.clearTimeout(timer);
  }, [spawnSignal]);

  return (
    <group>
      {particles.map((p) => (
        <FurTuftMesh key={p.id} particle={p} furColor={furColor} gradientMap={gradientMap} />
      ))}
    </group>
  );
};
