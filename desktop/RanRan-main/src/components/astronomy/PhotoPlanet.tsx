import { useEffect, useRef, useState, memo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { Photo } from '../../types';
import { usePlanetTexture } from '../../hooks/usePlanetTexture';
import { ORBIT_CONFIG, PLANET_COLORS } from './constants';
import PlanetRing from './PlanetRing';
import PlanetInfoCard from './PlanetInfoCard';

interface PhotoPlanetProps {
  photo: Photo;
  index: number;
  position: THREE.Vector3;
  high: boolean;
  planetSize: number;
  isSelected: boolean;
  onSelect: () => void;
  isDark: boolean;
}

const PhotoPlanet: React.FC<PhotoPlanetProps> = memo(({
  photo,
  index,
  position, high, planetSize,
  isSelected,
  onSelect,
  isDark,
}) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const elapsedRef = useRef(0);
  const scaleVec = useRef(new THREE.Vector3(1, 1, 1));
  const [isHovered, setIsHovered] = useState(false);

  const texture = usePlanetTexture(photo, high);
  const planetColor = PLANET_COLORS[index % PLANET_COLORS.length];
  const axialTilt = (index % 5) * 0.06 - 0.08;
  useEffect(() => {
    if (!isHovered) return;
    document.body.style.cursor = 'pointer';
    return () => { document.body.style.cursor = ''; };
  }, [isHovered]);
  const hasRing = index % 3 === 0;
  const ringColor = PLANET_COLORS[(index + 2) % PLANET_COLORS.length];

  useFrame((_, delta) => {
    elapsedRef.current += delta;
    groupRef.current?.position.copy(position);

    if (meshRef.current) {
      meshRef.current.rotation.y += ORBIT_CONFIG.rotationSpeed * delta * (isHovered ? 0.15 : 1);
      const scale = isSelected ? 1.28 : isHovered ? 1.12 : 1;
      scaleVec.current.set(scale, scale, scale);
      meshRef.current.scale.lerp(scaleVec.current, 0.1);
    }
    if (glowRef.current) {
      const pulse = 1.16 + Math.sin(elapsedRef.current * 1.4 + index) * 0.03;
      glowRef.current.scale.setScalar(pulse);
    }
  });

  const showExtras = high || isHovered;

  return (
    <group ref={groupRef} position={position} rotation={[axialTilt, 0, 0]}>
      <mesh
        ref={meshRef}
        onClick={(e) => {
          if (e.delta > 5) return;
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setIsHovered(true);
        }}
        onPointerOut={() => {
          setIsHovered(false);
        }}
      >
        <sphereGeometry args={[planetSize, high ? 40 : 20, high ? 32 : 16]} />
        {texture ? (
          <meshBasicMaterial key={photo.id} map={texture} toneMapped={false} />
        ) : (
          <meshBasicMaterial key={`${photo.id}-fallback`} color={planetColor} />
        )}
      </mesh>

      <mesh ref={glowRef} scale={[1.16, 1.16, 1.16]}>
        <sphereGeometry args={[planetSize, 24, 24]} />
        <meshBasicMaterial
          color={texture ? '#fff6e8' : planetColor}
          transparent
          opacity={isHovered || isSelected ? 0.22 : 0.12}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {showExtras && hasRing && (
        <PlanetRing
          innerRadius={planetSize * 1.45}
          outerRadius={planetSize * 2.35}
          color={ringColor}
          opacity={0.55}
          tilt={0.36}
          hasAsteroids={isHovered}
        />
      )}

      {isHovered && !isSelected && (
        <Html position={[0, planetSize + 1.6, 0]} center>
          <PlanetInfoCard photo={photo} isDark={isDark} />
        </Html>
      )}
    </group>
  );
});

PhotoPlanet.displayName = 'PhotoPlanet';

export default PhotoPlanet;
