import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as Controls } from 'three-stdlib';
import PlanetFlight, { type Visit, type PlanetAnchor } from './PlanetFlight';
import WormholePass from './WormholePass';
import { MathUtils, Vector3 } from 'three';
import type { PerformanceTier } from '../../utils/performance';

interface Props {
  anchor: React.RefObject<PlanetAnchor>;
  visit: Visit | null;
  returning?: boolean;
  reduced: boolean;
  onArrival?: (id: string) => void;
  onRelease?: () => void;
  onTakeover?: () => void;
  duration: number;
  onFinish?: () => void;
  storageKey: string;
  autoRotate: boolean;
  onQuality?: (direction: number) => void;
  tier: PerformanceTier;
}

function readPose(key: string) {
  const position = new Vector3(0, 32, 92);
  const target = new Vector3(0, 1, 0);
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (Array.isArray(data) && data.length === 6 && data.every(Number.isFinite)) {
      position.fromArray(data);
      target.fromArray(data, 3);
    }
  } catch { /* Session storage may be unavailable. */ }
  return { position, target };
}

export default function UniverseIntro({
  anchor, visit, returning, reduced, onArrival, onRelease, onTakeover, duration, onFinish, storageKey, autoRotate, onQuality, tier }: Props) {
  const flying = !!visit || !!returning;
  const controls = useRef<Controls>(null);
  const camera = useThree(s => s.camera);
  const pose = useRef<ReturnType<typeof readPose> | null>(null);
  const progress = useRef(0);
  const running = useRef(false);
  const sample = useRef({ seconds: 0, frames: 0, stable: 0, tier });

  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const end = readPose(storageKey);
    pose.current = end;
    camera.position.copy(end.position);
    orbit.target.copy(end.target);
    orbit.update();
    const save = () => {
      if (!orbit.enabled || orbit.minDistance < 2) return;
      try {
        sessionStorage.setItem(storageKey, JSON.stringify([...camera.position.toArray(), ...orbit.target.toArray()]));
      } catch { /* Optional camera history. */ }
    };
    window.addEventListener('pagehide', save);
    return () => {
      save();
      window.removeEventListener('pagehide', save);
    };
  }, [camera, storageKey]);

  useLayoutEffect(() => {
    progress.current = 0;
    running.current = false;
    if (duration && controls.current && pose.current) {
      pose.current.position.copy(camera.position);
      pose.current.target.copy(controls.current.target);
    }
    if (!duration && controls.current && pose.current) {
      camera.position.copy(pose.current.position);
      controls.current.target.copy(pose.current.target);
      controls.current.update();
    }
  }, [duration, camera]);

  useFrame((_, delta) => {
    const orbit = controls.current;
    if (!orbit) return;
    if (duration && pose.current) {
      // Ignore the cold shader compile and time spent in a hidden window.
      const step = running.current && !document.hidden ? Math.min(delta, .5) : 0;
      running.current = true;
      const t = Math.min(1, progress.current + step / duration);
      progress.current = t;
      const end = pose.current;
      const offset = 1 - MathUtils.smootherstep(t, .53, 1);
      camera.position.copy(end.position).sub(end.target)
        .multiplyScalar(1 + 1.2 * offset)
        .applyAxisAngle(camera.up, -.21 * offset)
        .add(end.target);
      orbit.target.copy(end.target);
      camera.lookAt(orbit.target);
      if (t === 1) onFinish?.();
      return;
    }
    if (!onQuality || document.hidden || delta > 1) return;
    const s = sample.current;
    if (s.tier !== tier) {
      sample.current = { seconds: 0, frames: 0, stable: 0, tier };
      return;
    }
    s.seconds += delta;
    s.frames++;
    if (s.seconds < 3) return;
    const fps = s.frames / s.seconds;
    s.stable = fps >= 54 ? s.stable + 1 : 0;
    if (fps < 32 && tier !== 'low') onQuality(-1);
    if (s.stable >= 4) {
      onQuality(1);
      s.stable = 0;
    }
    s.seconds = s.frames = 0;
  }, -0.8);

  return <>
    {duration > 0 && <WormholePass progress={progress} low={tier === 'low'} />}
    {flying && !duration && <PlanetFlight controls={controls} visit={visit} anchor={anchor}
      reduced={reduced} onArrival={onArrival} onRelease={onRelease} />}
    <OrbitControls ref={controls} enabled={!duration} autoRotate={!duration && !flying && autoRotate}
    onStart={flying ? onTakeover : undefined}
    autoRotateSpeed={0.28} enableDamping dampingFactor={0.08} minDistance={flying ? .5 : 2} maxDistance={340}
    maxPolarAngle={Math.PI * 0.78} minPolarAngle={Math.PI * 0.12} />
  </>;
}
