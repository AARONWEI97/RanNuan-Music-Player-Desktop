import { useMemo } from 'react';
import * as THREE from 'three';

const SPIRAL_CONFIG = {
  arms: 4,
  minRadius: 15,
  maxRadius: 80,
  heightSpread: 4,
  tightness: 0.6,
  rotationSpeed: 0.008,
};

export function spiralPosition(index: number, total: number) {
  const { arms, tightness, minRadius, maxRadius, heightSpread } = SPIRAL_CONFIG;
  const t = index / Math.max(total - 1, 1);
  const angle = (index % arms / arms + t * tightness) * Math.PI * 2;
  const radius = minRadius + t * (maxRadius - minRadius);
  return new THREE.Vector3(Math.cos(angle) * radius, Math.sin(index * 17) * heightSpread / 2, Math.sin(angle) * radius);
}

export default function SpiralArmView({ isDark }: { isDark: boolean }) {
  const { armParticlePositions, armParticleColors } = useMemo(() => {
    const particlesPerArm = 600;
    const totalParticles = SPIRAL_CONFIG.arms * particlesPerArm;
    const positions = new Float32Array(totalParticles * 3);
    const colors = new Float32Array(totalParticles * 3);

    for (let arm = 0; arm < SPIRAL_CONFIG.arms; arm++) {
      const armBaseAngle = (arm / SPIRAL_CONFIG.arms) * Math.PI * 2;
      for (let i = 0; i < particlesPerArm; i++) {
        const idx = (arm * particlesPerArm + i) * 3;
        const t = i / particlesPerArm;
        const radius = SPIRAL_CONFIG.minRadius + t * (SPIRAL_CONFIG.maxRadius - SPIRAL_CONFIG.minRadius);
        const angle = armBaseAngle + t * Math.PI * 2 * SPIRAL_CONFIG.tightness;
        const spread = (Math.random() - 0.5) * 8 * (1 + t);

        positions[idx] = Math.cos(angle) * radius + spread;
        positions[idx + 1] = (Math.random() - 0.5) * 3;
        positions[idx + 2] = Math.sin(angle) * radius + spread;

        const brightness = 0.3 + Math.random() * 0.4;
        colors[idx] = 0.4 * brightness;
        colors[idx + 1] = 0.7 * brightness;
        colors[idx + 2] = 1.0 * brightness;
      }
    }

    return { armParticlePositions: positions, armParticleColors: colors };
  }, []);

  return (
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[armParticlePositions, 3]} />
          <bufferAttribute attach="attributes-color" args={[armParticleColors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.5}
          vertexColors
          transparent
          opacity={isDark ? 0.6 : 0.3}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
  );
}
