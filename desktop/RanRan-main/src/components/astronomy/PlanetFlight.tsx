import { useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Vector3 } from 'three';
import type { OrbitControls } from 'three-stdlib';

export type PlanetAnchor = { id: string; center: Vector3; radius: number };
export type Visit = {
  id: string;
  roaming: boolean;
  arrived: boolean;
  paused: boolean;
};

interface Props {
  controls: RefObject<OrbitControls | null>;
  anchor: RefObject<PlanetAnchor>;
  visit: Visit | null;
  reduced: boolean;
  onArrival?: (id: string) => void;
  onRelease?: () => void;
}

export default function PlanetFlight({ controls, visit, anchor, reduced, onArrival, onRelease }: Props) {
  const path = useRef({
    id: '', elapsed: 0, notified: false, active: false,
    origin: new Vector3(), target: new Vector3(),
    from: new Vector3(), aim: new Vector3(), destination: new Vector3(),
  });

  // PlanetField has already updated world coordinates, including the spiral rotation.
  useFrame(({ camera, size }, delta) => {
    const orbit = controls.current;
    const track = path.current;
    if (!orbit || document.hidden) return;
    const point = anchor.current;
    if (visit && point.id !== visit.id) return;
    if (!visit && !track.active) {
      onRelease?.();
      return;
    }
    const id = visit?.id ?? '';
    if (!track.active) {
      track.origin.copy(camera.position);
      track.target.copy(orbit.target);
      track.active = true;
    }
    if (track.id !== id) {
      track.id = id;
      track.elapsed = 0;
      track.notified = false;
      track.from.copy(camera.position);
      track.aim.copy(orbit.target);
    }
    track.elapsed += Math.min(.15, delta);
    const seconds = visit ? (visit.roaming ? 2.6 : 1.25) : 1.2;
    const t = reduced ? 1 : MathUtils.smootherstep(track.elapsed / seconds, 0, 1);
    const end = track.destination;
    if (visit) {
      // Keep the original viewing direction. Rise above the orbital plane on long hops.
      const distance = Math.max(3, point.radius * 6.8 * Math.max(1, size.height / size.width));
      end.subVectors(track.origin, track.target).setLength(distance).add(point.center);
    } else {
      end.copy(track.origin);
    }
    camera.position.lerpVectors(track.from, end, t);
    const lift = Math.min(36, track.from.distanceTo(end) * .22) * 4 * t * (1 - t);
    camera.position.y += lift * (track.origin.y >= track.target.y ? 1 : -1);
    orbit.target.lerpVectors(track.aim, visit ? point.center : track.target, t);
    camera.lookAt(orbit.target);
    if (t < 1 || track.notified) return;
    track.notified = true;
    if (visit) onArrival?.(id);
    else {
      track.active = false;
      onRelease?.();
    }
  }, -.3);
  return null;
}
