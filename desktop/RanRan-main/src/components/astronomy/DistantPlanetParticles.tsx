import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Photo } from '../../types';
import type { PerformanceTier } from '../../utils/performance';
import { getOrbitTimeScale } from '../../bridge/universeHost';
import { PLANET_COLORS } from './constants';
import { createPlanetOrbit, orbitPosition } from './kepler';
import PhotoPlanet from './PhotoPlanet';
import SpiralArmView, { spiralPosition } from './SpiralArmView';

import type { PlanetAnchor } from './PlanetFlight';

const budgets = { low: [12, 3], medium: [24, 6], high: [40, 10] };

interface Props {
  anchor: React.RefObject<PlanetAnchor>;
  photos: Photo[];
  spiral: boolean;
  tier: PerformanceTier;
  isDark: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

// One clock and one position per photo, shared by points and textured meshes.
export default memo(function PlanetField({ anchor, photos, spiral, tier, isDark, selectedId, onSelect }: Props) {
  const group = useRef<THREE.Group>(null);
  const points = useRef<THREE.Points>(null);
  const time = useRef(0);
  const nextCheck = useRef(0);
  const [detail, setDetail] = useState(new Map<string, boolean>());
  const softDisc = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext('2d')!;
    const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(0.38, '#ffffffdc');
    glow.addColorStop(1, '#ffffff00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(canvas);
  }, []);
  useEffect(() => () => softDisc.dispose(), [softDisc]);
  const projected = useMemo(() => new THREE.Vector3(), []);
  const field = useMemo(() => {
    const colors = new Float32Array(photos.length * 3);
    const positions = new Float32Array(photos.length * 3);
    const entries = photos.map((photo, index) => {
      const orbit = createPlanetOrbit(index, photos.length);
      const position = spiral ? spiralPosition(index, photos.length) : orbitPosition(orbit, 0, new THREE.Vector3());
      const radius = (spiral ? 2.2 : 2.05 + orbit.beltIndex * 0.16) * Math.min(1, Math.sqrt(120 / photos.length));
      new THREE.Color(PLANET_COLORS[index % PLANET_COLORS.length]).toArray(colors, index * 3);
      position.toArray(positions, index * 3);
      return { photo, index, position, orbit, radius, score: 0, pixels: 0 };
    });
    return { entries, positions, colors };
  }, [photos, spiral]);

  useFrame(({ camera, size, clock }, delta) => {
    if (!group.current || !points.current) return;
    time.current += Math.min(delta, 0.1) * getOrbitTimeScale();
    if (spiral) group.current.rotation.y = time.current * 0.008;
    group.current.updateMatrixWorld();
    const check = clock.elapsedTime >= nextCheck.current;
    const candidates: typeof field.entries = [];
    const buffer = points.current.geometry.getAttribute('position');
    for (const entry of field.entries) {
      const { position, orbit, index, photo, radius } = entry;
      if (!spiral) orbitPosition(orbit, time.current, position);
      if (photo.id === selectedId) {
        const focus = anchor.current;
        focus.id = photo.id;
        focus.center.copy(position).applyMatrix4(group.current.matrixWorld);
        focus.radius = radius;
      }
      if (detail.has(photo.id)) buffer.setXYZ(index, 0, 0, 0);
      else buffer.setXYZ(index, position.x, position.y, position.z);
      if (!check) continue;
      projected.copy(position).applyMatrix4(group.current.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      const depth = -projected.z;
      const pixels = radius * size.height * camera.projectionMatrix.elements[5] / Math.max(depth, 0.1);
      projected.applyMatrix4(camera.projectionMatrix);
      const edge = Math.max(Math.abs(projected.x), Math.abs(projected.y));
      const selected = selectedId === photo.id;
      if (!selected && (depth <= 0 || edge > 1.08 || pixels < (detail.has(photo.id) ? 6 : 8))) continue;
      entry.pixels = pixels;
      entry.score = selected ? Infinity : pixels * (detail.has(photo.id) ? 1.18 : 1) / (1 + edge * 0.45);
      candidates.push(entry);
    }
    buffer.needsUpdate = true;
    if (!check) return;
    nextCheck.current = clock.elapsedTime + 0.18;
    candidates.sort((a, b) => b.score - a.score);
    const [limit, hdLimit] = budgets[tier];
    const next = new Map<string, boolean>();
    for (const entry of candidates.slice(0, limit)) {
      const id = entry.photo.id;
      next.set(id, id === selectedId || (next.size < hdLimit && entry.pixels > (detail.get(id) ? 54 : 68)));
    }
    if (detail.size !== next.size || [...next].some(([id, high]) => detail.get(id) !== high)) setDetail(next);
  }, -0.5);

  return (
    <group ref={group} rotation={[spiral ? -0.15 : 0, 0, 0]}>
      {spiral && <SpiralArmView isDark={isDark} />}
      <points ref={points} frustumCulled={false} onClick={(event) => {
        if (event.delta > 5 || event.index === undefined) return;
        const entry = field.entries[event.index];
        if (!entry || detail.has(entry.photo.id)) return;
        event.stopPropagation();
        onSelect(entry.photo.id);
      }}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[field.positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[field.colors, 3]} />
        </bufferGeometry>
        <pointsMaterial size={2.3} transparent alphaTest={0.04} map={softDisc} vertexColors toneMapped={false} />
      </points>
      {field.entries.filter(({ photo }) => detail.has(photo.id)).map(({ photo, position, radius, index }) => (
        <PhotoPlanet key={photo.id} photo={photo} position={position} planetSize={radius} index={index}
          high={!!detail.get(photo.id)} isSelected={photo.id === selectedId}
          onSelect={() => onSelect(photo.id)} isDark={isDark} />
      ))}
    </group>
  );
});
