import { useMemo, useState, useCallback, useEffect, useRef, useSyncExternalStore, memo } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import type { Visit, PlanetAnchor } from './PlanetFlight';
import UniverseIntro from './UniverseIntro';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import type { BloomEffect } from 'postprocessing';
import * as THREE from 'three';
import type { Photo } from '../../types';
import { getPerformanceConfig, type PerformanceConfig } from '../../utils/performance';
import { getBeatEnergy } from '../../services/beatEnergy';
import { REAL_STARS, CONSTELLATIONS, CONSTELLATION_POSITIONS, type ConstellationKey } from './constants';
import { usedBeltIndexes } from './kepler';
import Sun from './Sun';
import OrbitRing from './OrbitRing';
import BackgroundStar from './BackgroundStar';
import SpiralGalaxy from './SpiralGalaxy';
import MilkyWayBand from './MilkyWayBand';
import SkyDecor from './SkyDecor';
import StarRiver from './StarRiver';
import TwinklingStars from './TwinklingStars';
import ShootingStars from './ShootingStars';
import SpaceDust from './SpaceDust';
import SunRays from './SunRays';
import BlackHole from './BlackHole';
import Pulsar from './Pulsar';
import SupernovaEvents from './SupernovaEvents';
import { ConstellationPattern, ConstellationTextureLoader } from './ConstellationPattern';
import AsteroidBelt from './AsteroidBelt';
import Nebula from './Nebula';
import PlanetField from './DistantPlanetParticles';
import { useUiStore } from '../../store/modules/uiStore';

export type ViewMode = 'solar' | 'spiral';

// Bloom amplifies highlights. Particle size/opacity must keep the source image
// unsaturated even when postprocessing is disabled (see tests/universe.html).
const BLOOM_BASE_INTENSITY = 1.15;
const BLOOM_LUMINANCE_THRESHOLD = 0.22;

// Bloom 强度随节拍能量呼吸：ref 直改 effect，不走 React 重渲染
// 渐进挂载时 intensity 从 0 淡入，避免突兀闪烁
const BeatBloom: React.FC<{ fadeIn?: boolean }> = ({ fadeIn = false }) => {
  const bloomRef = useRef<BloomEffect | null>(null);
  // React 19 passes ref as a prop; postprocessing 3.x serializes props for its
  // constructor key. An object ref becomes circular once it holds the effect.
  const bindBloom = useCallback((effect: BloomEffect | null) => { bloomRef.current = effect; }, []);
  const fadeRef = useRef(0);
  useFrame((_, delta) => {
    if (!bloomRef.current) return;
    const target = BLOOM_BASE_INTENSITY + getBeatEnergy() * 0.5;
    if (fadeIn) {
      fadeRef.current = Math.min(fadeRef.current + delta, 1);
      bloomRef.current.intensity = target * fadeRef.current;
    } else {
      bloomRef.current.intensity = target;
    }
  });
  return <Bloom ref={bindBloom} intensity={0} luminanceThreshold={BLOOM_LUMINANCE_THRESHOLD} luminanceSmoothing={0.78} />;
};

// Read the actual context inside the R3F root. Parent DOM state crosses a
// separate React root asynchronously and can arrive after a composer rerender.
const ScenePostProcessing = memo(() => {
  const gl = useThree((state) => state.gl);
  const subscribe = useCallback((notify: () => void) => {
    gl.domElement.addEventListener('webglcontextlost', notify);
    gl.domElement.addEventListener('webglcontextrestored', notify);
    return () => {
      gl.domElement.removeEventListener('webglcontextlost', notify);
      gl.domElement.removeEventListener('webglcontextrestored', notify);
    };
  }, [gl]);
  const getSnapshot = useCallback(() => gl.getContext().isContextLost(), [gl]);
  const lost = useSyncExternalStore(subscribe, getSnapshot);
  if (lost) return null;
  return <EffectComposer multisampling={0}>
    <BeatBloom fadeIn />
    <Vignette darkness={0.38} offset={0.26} />
  </EffectComposer>;
});
ScenePostProcessing.displayName = 'ScenePostProcessing';

interface SceneProps {
  visit?: Visit | null;
  returning?: boolean;
  onArrival?: (id: string) => void;
  onRelease?: () => void;
  onTakeover?: () => void;
  photos: Photo[];
  selectedPhotoId: string | null;
  onPhotoSelect: (id: string) => void;
  isDark: boolean;
  selectedConstellation: ConstellationKey | null;
  constellationPhotos: Record<ConstellationKey, Photo | null>;
  viewMode?: ViewMode;
  cinemaOpen?: boolean;
  performanceTier?: PerformanceConfig['tier'];
  compatibilityMode?: boolean;
  contextLost?: boolean;
  duration?: number;
  storageKey?: string;
  onFinish?: () => void;
  onQuality?: (direction: number) => void;
  reduced?: boolean;
}

const Scene: React.FC<SceneProps> = memo(({
  photos,
  selectedPhotoId,
  onPhotoSelect,
  isDark,
  selectedConstellation,
  constellationPhotos,
  viewMode = 'solar',
  cinemaOpen = false,
  performanceTier,
  compatibilityMode = false,
  contextLost = false,
  visit = null, returning, onArrival, onRelease, onTakeover,
  duration = 0, storageKey = 'ranran-camera', onFinish, onQuality, reduced,
}) => {
  const anchor = useRef<PlanetAnchor>({ id: '', center: new THREE.Vector3(), radius: 1 });
  const settings = useUiStore((s) => s.settings);
  const [constellationTextures, setConstellationTextures] = useState<Record<ConstellationKey, THREE.Texture | null>>({} as Record<ConstellationKey, THREE.Texture | null>);
  // 渐进挂载：后处理延迟一帧启用，避免首帧 GPU TDR
  const [enablePost, setEnablePost] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (compatibilityMode || contextLost) {
      // 避免同步 setState，推迟到下一 microtask
      queueMicrotask(() => setEnablePost(false));
      return;
    }
    // 先渲染一帧稳定场景，再启后处理
    timer = setTimeout(() => setEnablePost(true), 120);
    return () => { if (timer) clearTimeout(timer); };
  }, [compatibilityMode, contextLost]);

  const [perfRevision, setPerfRevision] = useState(0);
  useEffect(() => {
    const onChange = () => setPerfRevision((v) => v + 1);
    window.addEventListener('ranran-performance-change', onChange);
    return () => window.removeEventListener('ranran-performance-change', onChange);
  }, []);
  // perfRevision 是「性能档位变更」事件触发的重算信号，必须在回调里引用它才算合法依赖
  const perfConfig: PerformanceConfig = useMemo(() => {
    void perfRevision;
    return getPerformanceConfig(performanceTier);
  }, [perfRevision, performanceTier]);
  const handleTextureLoad = useCallback((key: ConstellationKey, texture: THREE.Texture | null) => {
    setConstellationTextures((prev) => ({
      ...prev,
      [key]: texture,
    }));
  }, []);

  const beltIndexes = useMemo(() => usedBeltIndexes(photos.length), [photos.length]);
  const intensity = Math.max(0, Math.min(2, settings.particleIntensity ?? 1));
  const starCount = Math.max(0, Math.round(perfConfig.starCount * intensity));
  const galaxyMultiplier = Math.max(0.05, perfConfig.galaxyParticleMultiplier * Math.max(0.2, intensity));
  const themeBg = '#030612';
  const orbitColor = settings.theme?.primaryColor;

  return (
    <>
      <color attach="background" args={[isDark ? themeBg : '#211727']} />

      <TwinklingStars count={compatibilityMode ? Math.min(starCount, 1800) : starCount} radius={480} depth={90} isDark={isDark} />

      {!compatibilityMode && perfConfig.meteorSlots > 0 && (
        <ShootingStars slots={perfConfig.meteorSlots} intensity={intensity} isDark={isDark} />
      )}

      {!compatibilityMode && perfConfig.enableSpaceDust && intensity > 0 && (
        <SpaceDust count={Math.floor(260 * Math.min(1, intensity))} isDark={isDark} />
      )}

      {!compatibilityMode && <MilkyWayBand isDark={isDark} particleCount={Math.floor(starCount * 0.9)} />}
      {!compatibilityMode && <SpiralGalaxy isDark={isDark} particleMultiplier={galaxyMultiplier} />}
      {!compatibilityMode && <StarRiver isDark={isDark} density={Math.max(0.2, galaxyMultiplier)} />}
      {!compatibilityMode && <SkyDecor isDark={isDark} />}

      {REAL_STARS.map((star, index) => (
        <BackgroundStar key={star.name} star={star} index={index} />
      ))}

      {!compatibilityMode && Object.entries(CONSTELLATIONS).map(([key, constellation]) => {
        const constKey = key as ConstellationKey;
        return (
          <ConstellationPattern
            key={key}
            constellation={constellation}
            position={CONSTELLATION_POSITIONS[constKey]}
            scale={1.5}
            visible={selectedConstellation === constKey}
            isDark={isDark}
            photoTexture={constellationTextures[constKey] || undefined}
          />
        );
      })}

      {!compatibilityMode && (Object.keys(CONSTELLATIONS) as ConstellationKey[]).map((constKey) => (
        <ConstellationTextureLoader
          key={`loader-${constKey}`}
          constellationKey={constKey}
          photo={constellationPhotos[constKey] || null}
          onTextureLoad={handleTextureLoad}
        />
      ))}

      <ambientLight intensity={isDark ? 0.12 : 0.18} />
      <hemisphereLight args={['#9eb7ff', '#24180e', isDark ? 0.22 : 0.32]} />

      <Sun />

      {!compatibilityMode && perfConfig.enableSunRays && intensity > 0 && (
        <SunRays isDark={isDark} />
      )}

      {!compatibilityMode && perfConfig.enableBlackHole && <BlackHole />}

      {!compatibilityMode && perfConfig.enablePulsar && <Pulsar />}

      {!compatibilityMode && perfConfig.supernovaSlots > 0 && (
        <SupernovaEvents slots={perfConfig.supernovaSlots} isDark={isDark} />
      )}

      {!compatibilityMode && perfConfig.enableNebula && intensity > 0 && (
        <>
          <Nebula position={[-48, 36, -92]} color1={settings.theme?.secondaryColor || '#ff5a9a'} color2="#5a3aff" size={58} isDark={isDark} />
          <Nebula position={[62, 22, -86]} color1={settings.theme?.primaryColor || '#3ab8ff'} color2="#2affb0" size={48} isDark={isDark} />
          <Nebula position={[8, 42, -118]} color1="#ffb347" color2={settings.theme?.particleColor || '#c86bff'} size={64} isDark={isDark} />
          <Nebula position={[-90, 8, -70]} color1="#6a8cff" color2="#ff5a3a" size={40} isDark={isDark} />
        </>
      )}

      {viewMode === 'solar' && (
        <>
          {perfConfig.enableAsteroids && (
            <AsteroidBelt innerRadius={35} outerRadius={39} count={220} isDark={isDark} />
          )}

          {settings.showGrid && beltIndexes.map((beltIndex) => (
            <OrbitRing key={beltIndex} beltIndex={beltIndex} isDark={isDark} color={orbitColor} />
          ))}

        </>
      )}

      <PlanetField anchor={anchor} photos={photos} spiral={viewMode === 'spiral'} tier={perfConfig.tier}
        selectedId={visit?.id ?? selectedPhotoId} onSelect={onPhotoSelect} isDark={isDark} />
      <UniverseIntro anchor={anchor} visit={visit} returning={returning} reduced={!!reduced}
        onArrival={onArrival} onRelease={onRelease} onTakeover={onTakeover} duration={duration} storageKey={storageKey} onFinish={onFinish}
        autoRotate={!reduced && settings.autoRotate} onQuality={onQuality} tier={perfConfig.tier} />

      {!duration && !compatibilityMode && !contextLost && perfConfig.enablePostProcessing && !cinemaOpen && enablePost && (
        <ScenePostProcessing />
      )}
    </>
  );
});

Scene.displayName = 'Scene';

export default Scene;
