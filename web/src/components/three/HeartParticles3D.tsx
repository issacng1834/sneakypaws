'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface HeartParticle {
  id: number;
  x: number;
  z: number;
  scale: number;
  speedY: number;
  swayPhase: number;
  createdAt: number;
}

interface HeartParticles3DProps {
  burstTrigger: number;
  originY?: number;
}

const HeartMesh: React.FC<{
  particle: HeartParticle;
  originY: number;
  geometry: THREE.ExtrudeGeometry;
}> = ({ particle, originY, geometry }) => {
  const ref = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const mesh = ref.current;
    if (!mesh) return;
    const elapsed = (Date.now() - particle.createdAt) / 1000;
    const life = Math.min(1, elapsed / 1.6);

    mesh.position.set(
      particle.x + Math.sin(state.clock.elapsedTime * 4 + particle.swayPhase) * 0.08,
      originY + elapsed * particle.speedY,
      particle.z
    );
    mesh.rotation.y = state.clock.elapsedTime * 2.4 + particle.swayPhase;

    const s = particle.scale * (1 - life * 0.75);
    mesh.scale.set(s, s, s);
  });

  return (
    <mesh ref={ref} geometry={geometry}>
      <meshStandardMaterial
        color="#ff6b9d"
        emissive="#ff4785"
        emissiveIntensity={0.45}
        roughness={0.35}
      />
    </mesh>
  );
};

export const HeartParticles3D: React.FC<HeartParticles3DProps> = ({
  burstTrigger,
  originY = 1.3,
}) => {
  const [particles, setParticles] = useState<HeartParticle[]>([]);

  const heartGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.25);
    shape.bezierCurveTo(0, 0.25, -0.05, 0.45, -0.25, 0.45);
    shape.bezierCurveTo(-0.55, 0.45, -0.55, 0.08, -0.55, 0.08);
    shape.bezierCurveTo(-0.55, -0.18, -0.32, -0.42, 0, -0.62);
    shape.bezierCurveTo(0.32, -0.42, 0.55, -0.18, 0.55, 0.08);
    shape.bezierCurveTo(0.55, 0.08, 0.55, 0.45, 0.25, 0.45);
    shape.bezierCurveTo(0.1, 0.45, 0, 0.25, 0, 0.25);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    });
    geom.center();
    return geom;
  }, []);

  useEffect(() => {
    if (burstTrigger <= 0) return;
    const now = Date.now();
    const spawned: HeartParticle[] = Array.from({ length: 6 }, (_, i) => ({
      id: now + i + Math.random(),
      x: (Math.random() - 0.5) * 0.55,
      z: (Math.random() - 0.5) * 0.55,
      scale: 0.14 + Math.random() * 0.1,
      speedY: 0.45 + Math.random() * 0.35,
      swayPhase: Math.random() * Math.PI * 2,
      createdAt: now,
    }));
    setParticles((prev) => [...prev.filter((p) => now - p.createdAt < 1600), ...spawned]);

    const cleanup = window.setTimeout(() => {
      const t = Date.now();
      setParticles((prev) => prev.filter((p) => t - p.createdAt < 1600));
    }, 1700);
    return () => window.clearTimeout(cleanup);
  }, [burstTrigger]);

  return (
    <group>
      {particles.map((p) => (
        <HeartMesh key={p.id} particle={p} originY={originY} geometry={heartGeometry} />
      ))}
    </group>
  );
};
