import { useState, useEffect, useLayoutEffect, useCallback, useRef, Suspense, Component, type ReactNode } from 'react';
import SoundtrackPanel from '../music/SoundtrackPanel';
import { Music2, Pause, Play, ChevronLeft, ChevronRight, X, Telescope, Scan, CalendarDays, Clapperboard, FolderOpen, Orbit, SkipForward, Sun, Moon, Film, RotateCcw, Eye, EyeOff, Maximize, Minimize } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { usePhotoStore } from '../../store/usePhotoStore';
import { Canvas } from '@react-three/fiber';
import type { Photo } from '../../types';
import { dbService } from '../../services/database';
import type { Visit } from './PlanetFlight';
import { usePhotoUrl, loadPhotoBlob } from '../../hooks/usePhotoUrl';
import { getPerformanceConfig, getStoredPerformanceTier, type PerformanceTier } from '../../utils/performance';
import { watchWebGLContext } from '../../utils/webglRecovery';
import { type ConstellationKey } from './constants';
import { useUiStore } from '../../store/modules/uiStore';
import HologramCinema from './HologramCinema';
import HologramCover from './HologramCover';
import VideoManager from './VideoManager';
import Scene, { type ViewMode } from './Scene';
import ConstellationSelector from './ConstellationSelector';
import LyricMeteors from './LyricMeteors';

class StarfieldBoundary extends Component<{ children: ReactNode; resetKey: number; onFailure: (error?: Error) => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    this.props.onFailure(error);
  }

  componentDidUpdate(prev: { resetKey: number }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070910] px-6 text-center">
        <div>
          <p className="text-sm text-white/85">这台电脑没有创建出星空画面</p>
          <p className="mt-1 text-xs text-white/45">请尝试重新加载星空</p>
          <button
            type="button"
            className="mt-4 rounded-full border border-white/20 px-4 py-1.5 text-xs text-white/80"
            onClick={() => this.setState({ failed: false })}
          >
            重试
          </button>
        </div>
      </div>
    );
  }
}

function VisitPhoto({ photo, open }: { photo: Photo; open: () => void }) {
  const url = usePhotoUrl(photo);
  return (
    <button className="visit-photo" onClick={open} title="查看照片详情">
      <img src={url || photo.thumbnail || undefined} alt={photo.name} draggable={false} />
    </button>
  );
}

interface UniverseViewProps {
  onAlbums?: () => void;
  onTimeline?: () => void;
  onUpload?: () => void;
  blocked?: boolean;
  photos: Photo[];
  onPhotoClick?: (photoId: string) => void;
}

const UniverseView: React.FC<UniverseViewProps> = ({ photos, onPhotoClick, onAlbums, onTimeline, onUpload, blocked }) => {
  const settings = useUiStore((s) => s.settings);
  const updateSettings = useUiStore((s) => s.updateSettings);
  const selectedPhotoId = usePhotoStore(s => s.selectedPhotoId);
  const albumId = usePhotoStore(s => s.currentAlbumId);
  const loading = usePhotoStore(s => s.isLoading);
  const filtered = usePhotoStore(s => !!s.searchQuery || !!s.filterTags.length);
  const isDark = settings.universeDark !== false;
  const [selectedConstellation, setSelectedConstellation] = useState<ConstellationKey | null>(null);
  const [constellationPhotos, setConstellationPhotos] = useState<Record<ConstellationKey, Photo | null>>({} as Record<ConstellationKey, Photo | null>);
  const reduced = !!useReducedMotion();
  const [intro, setIntro] = useState<'entry' | 'replay' | null>('entry');
  const skip = reduced || (settings.skipIntro && intro !== 'replay');
  const flightDuration = !intro || skip ? 0 : 16;
  useEffect(() => {
    if (skip && intro) queueMicrotask(() => setIntro(null));
  }, [skip, intro]);
  const [showPreview, setShowPreview] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [hostReady, setHostReady] = useState(false);
  const [glFailed, setGlFailed] = useState(false);
  const [glKey, setGlKey] = useState(0);
  const [safeBoot, setSafeBoot] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const duration = safeBoot || contextLost ? 0 : flightDuration;
  // 兼容模式自动重试次数：首启 shader 编译风暴易触发 TDR，缓存热身后重试一次可自愈
  const compatRetriesRef = useRef(0);
  const [renderError, setRenderError] = useState<string | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasCleanupRef = useRef<(() => void) | null>(null);
  const initRetryTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [showCinema, setShowCinema] = useState(false);
  const [showVideoManager, setShowVideoManager] = useState(false);
  const [videoList, setVideoList] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>(() => sessionStorage.getItem('ranran-view') === 'spiral' ? 'spiral' : 'solar');
  const [performanceTier, setPerformanceTier] = useState<PerformanceTier | 'auto'>(() => getStoredPerformanceTier());
  const [ceiling, setCeiling] = useState(() => getPerformanceConfig().tier);
  const [autoTier, setAutoTier] = useState(ceiling);
  const scenePerformanceTier = safeBoot ? 'low' : performanceTier === 'auto' ? autoTier : performanceTier;
  const performance = getPerformanceConfig(scenePerformanceTier);
  const adaptQuality = useCallback((direction: number) => {
    const levels: PerformanceTier[] = ['low', 'medium', 'high'];
    setAutoTier(prev => levels[Math.max(0, Math.min(levels.indexOf(ceiling), levels.indexOf(prev) + direction))]);
  }, [ceiling]);
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let timer: number;
    const wake = () => {
      delete document.body.dataset.still;
      window.clearTimeout(timer);
      if (!blocked && !duration) timer = window.setTimeout(() => { document.body.dataset.still = ''; }, 5000);
    };
    const events = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'focusin'];
    events.forEach(event => window.addEventListener(event, wake));
    wake();
    return () => {
      window.clearTimeout(timer);
      delete document.body.dataset.still;
      events.forEach(event => window.removeEventListener(event, wake));
    };
  }, [blocked, duration]);

  const pauseScene = showCinema || showVideoManager;
  const previewSrc = showPreview && videoList[0];

  // These are exactly the conditions that remove/replace Canvas below. Clean up
  // on that transition, including cinema entry while UniverseView stays mounted.
  useLayoutEffect(() => () => {
    canvasCleanupRef.current?.();
    canvasCleanupRef.current = null;
    clearTimeout(initRetryTimerRef.current);
    initRetryTimerRef.current = undefined;
  }, [pauseScene, hostReady, glFailed, glKey]);


  useEffect(() => {
    const onPerformanceChange = (event: Event) => {
      const tier = (event as CustomEvent<PerformanceTier | 'auto'>).detail;
      setPerformanceTier(tier || 'auto');
      if (!tier || tier === 'auto') queueMicrotask(() => {
        const detected = getPerformanceConfig().tier;
        setCeiling(detected);
        setAutoTier(detected);
      });
    };
    window.addEventListener('ranran-performance-change', onPerformanceChange);
    return () => {
      window.removeEventListener('ranran-performance-change', onPerformanceChange);
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current = [];
    };
  }, []);

  const bindVideos = useCallback((urls: string[]) => {
    objectUrlsRef.current.forEach((url) => {
      if (!urls.includes(url)) URL.revokeObjectURL(url);
    });
    objectUrlsRef.current = urls;
    setVideoList(urls);
  }, []);

  useEffect(() => {
    let active = true;
    const loadSavedVideos = async () => {
      try {
        const videos = await dbService.getAllCinemaVideos();
        if (active && videos.length > 0) {
          const sortedVideos = videos.sort((a, b) => b.createdAt - a.createdAt);
          const urls = sortedVideos.map((v) => {
            const blob = v.data?.type?.startsWith('video/')
              ? v.data
              : new Blob([v.data], { type: 'video/mp4' });
            return URL.createObjectURL(blob);
          });
          bindVideos(urls);
        }
      } catch (error) {
        console.error('Failed to load saved videos:', error);
      }
    };
    void loadSavedVideos();
    return () => { active = false; };
  }, [bindVideos]);

  useEffect(() => {
    let active = true;
    const urls: string[] = [];
    const loadCachedBackgrounds = async () => {
      try {
        const cachedBackgrounds = await dbService.getAllConstellationBackgrounds();
        if (!active) return;
        const loadedPhotos: Record<ConstellationKey, Photo | null> = {} as Record<ConstellationKey, Photo | null>;

        for (const bg of cachedBackgrounds) {
          const matchingPhoto = photos.find((p) => p.id === bg.photoId);
          if (matchingPhoto) {
            loadedPhotos[bg.constellationKey as ConstellationKey] = matchingPhoto;
          } else {
            const url = URL.createObjectURL(bg.photoData);
            urls.push(url);
            const virtualPhoto: Photo = {
              id: bg.photoId,
              url,
              thumbnail: bg.thumbnail,
              name: `Cached Background`,
              tags: [],
              albumId: '',
              createdAt: bg.createdAt,
            };
            loadedPhotos[bg.constellationKey as ConstellationKey] = virtualPhoto;
          }
        }

        setConstellationPhotos((prev) => ({ ...prev, ...loadedPhotos }));
      } catch (error) {
        console.error('Failed to load cached backgrounds:', error);
      }
    };

    void loadCachedBackgrounds();
    return () => {
      active = false;
      urls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [photos]);

  const [visit, setVisit] = useState<Visit | null>(null);
  const [scoreOpen, setScoreOpen] = useState(false);
  const [returning, setReturning] = useState(false);
  const currentIndex = visit ? photos.findIndex(p => p.id === visit.id) : -1;
  const current = photos[currentIndex];
  const album = usePhotoStore(s => s.albums.find(a => a.id === (current?.albumId ?? albumId)));
  const soundtrack = current?.soundtrack ?? album?.soundtrack;
  const takeover = useCallback(() => {
    setVisit(null);
    setReturning(false);
  }, []);
  const leave = useCallback(() => {
    setVisit(null);
    setReturning(true);
  }, []);
  const arrive = useCallback((id: string) => {
    setVisit(prev => prev?.id === id ? { ...prev, arrived: true } : prev);
  }, []);
  const handlePhotoSelect = useCallback((id: string) => {
    setReturning(false);
    setVisit({ id, arrived: false, roaming: false, paused: false });
  }, []);
  const advance = useCallback((direction: number) => {
    if (photos.length < 2) return;
    setVisit(prev => {
      if (!prev) return prev;
      const index = photos.findIndex(p => p.id === prev.id);
      if (index < 0) return prev;
      const next = photos[(index + direction + photos.length) % photos.length];
      return { ...prev, id: next.id, arrived: false };
    });
  }, [photos]);

  useEffect(() => {
    if (scoreOpen || !visit || !current || blocked || visit.paused || !visit.roaming || !visit.arrived || photos.length < 2) return;
    let timer: number;
    const schedule = () => {
      window.clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(() => advance(1), 6500);
    };
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [visit, blocked, current, photos.length, advance, scoreOpen]);

  useEffect(() => {
    if (glFailed || contextLost || pauseScene) takeover();
    else if (visit && (!current || blocked)) leave();
  }, [visit, current, blocked, contextLost, glFailed, pauseScene, leave, takeover]);

  const toggleTheme = useCallback(() => {
    updateSettings({ universeDark: !isDark });
  }, [isDark, updateSettings]);

  const handleConstellationSelect = useCallback((key: ConstellationKey | null) => {
    setSelectedConstellation(key);
  }, []);

  const handleConstellationPhotoSelect = useCallback(async (constellationKey: ConstellationKey, photo: Photo | null) => {
    setConstellationPhotos((prev) => ({
      ...prev,
      [constellationKey]: photo,
    }));

    if (photo) {
      try {
        let photoBlob: Blob | null = null;

        if (photo.url && (photo.url.startsWith('data:') || photo.url.startsWith('blob:'))) {
          const response = await fetch(photo.url);
          photoBlob = await response.blob();
        } else {
          photoBlob = await loadPhotoBlob(photo.id);
        }

        if (!photoBlob && photo.thumbnail?.startsWith('data:')) {
          const response = await fetch(photo.thumbnail);
          photoBlob = await response.blob();
        }
        if (!photoBlob) return;

        await dbService.saveConstellationBackground(
          constellationKey,
          photo.id,
          photoBlob,
          photo.thumbnail
        );
      } catch (error) {
        console.error('Failed to save constellation background:', error);
      }
    } else {
      try {
        await dbService.deleteConstellationBackground(constellationKey);
      } catch (error) {
        console.error('Failed to delete constellation background:', error);
      }
    }
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntro(null);
  }, []);

  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  useEffect(() => {
    if (blocked || scoreOpen) return;
    const escape = (e: KeyboardEvent) => {
      if (visit && !(e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')) {
        if (e.key === 'ArrowLeft') advance(-1);
        if (e.key === 'ArrowRight') advance(1);
      }
      if (e.key !== 'Escape') return;
      if (showVideoManager) setShowVideoManager(false);
      else if (showCinema) setShowCinema(false);
      else if (duration) handleIntroComplete();
      else if (visit) leave();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [blocked, duration, handleIntroComplete, showCinema, showVideoManager, visit, leave, advance, scoreOpen]);

  useEffect(() => {
    const node = hostRef.current;
    if (!node) return;
    let raf = 0;
    const wait = () => {
      if (node.clientWidth > 0 && node.clientHeight > 0) {
        setHostReady(true);
        return;
      }
      raf = requestAnimationFrame(wait);
    };
    raf = requestAnimationFrame(wait);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div ref={hostRef} className="relative h-full w-full">


      {/* 画布必须在已经可见、没有 opacity/transform 的盒子里创建。藏着创建时，除这台笔记本外 WebView2 会一直黑。 */}
      <div className="absolute inset-0 z-[1]">
        {!pauseScene && hostReady && !glFailed && (
        <StarfieldBoundary
          resetKey={glKey}
          onFailure={() => {
            setRenderError('3D 场景初始化失败');
            if (!safeBoot) {
              setSafeBoot(true);
              setGlKey((key) => key + 1);
            } else if (compatRetriesRef.current < 1) {
              compatRetriesRef.current += 1;
              initRetryTimerRef.current = setTimeout(() => {
                initRetryTimerRef.current = undefined;
                setGlKey((key) => key + 1);
              }, 1200);
            } else {
              setGlFailed(true);
            }
          }}
        >
        <Canvas
          key={glKey}
          camera={{ fov: 52, near: 0.1, far: 1400 }}
          dpr={[1, previewSrc ? 1 : performance.maxDpr]}
          gl={{
            antialias: false,
            alpha: false,
            powerPreference: 'default',
            failIfMajorPerformanceCaveat: false,
            // Keep the default framebuffer lean. preserveDrawingBuffer/stencil
            // caused WebView2 integrated GPUs to lose the context after intro.
            preserveDrawingBuffer: false,
            depth: true,
            stencil: false,
          }}
          onCreated={({ gl }) => {
            canvasCleanupRef.current?.();
            setRenderError(null);
            setContextLost(false);
            canvasCleanupRef.current = watchWebGLContext(gl.domElement, {
              lost: () => {
                setContextLost(true);
                setRenderError('WebGL 上下文丢失，等待恢复');
              },
              restored: () => {
                setContextLost(false);
                setRenderError(null);
              },
              expired: () => {
                if (!safeBoot) {
                  setRenderError('WebGL 上下文未自行恢复，正在用兼容模式重建');
                  setSafeBoot(true);
                  setGlKey((key) => key + 1);
                } else {
                  setRenderError('WebGL 上下文在兼容模式下仍然中断');
                  setGlFailed(true);
                }
              },
            });
          }}
          style={{ position: 'absolute', inset: 0, zIndex: 1 }}
        >
          <Suspense fallback={null}>
            <Scene
              visit={visit}
              returning={returning}
              onArrival={arrive}
              onRelease={takeover}
              onTakeover={takeover}
              duration={duration}
              onFinish={handleIntroComplete}
              reduced={reduced}
              storageKey={`ranran-camera:${albumId ?? '*'}:${viewMode}`}
              onQuality={!safeBoot && performanceTier === 'auto' ? adaptQuality : undefined}
              photos={photos}
              selectedPhotoId={selectedPhotoId}
              onPhotoSelect={handlePhotoSelect}
              isDark={isDark}
              selectedConstellation={selectedConstellation}
              constellationPhotos={constellationPhotos}
              viewMode={viewMode}
              cinemaOpen={Boolean(previewSrc)}
              performanceTier={scenePerformanceTier}
              compatibilityMode={safeBoot}
              contextLost={contextLost}
            />
          </Suspense>
        </Canvas>
        </StarfieldBoundary>
        )}

        {glFailed && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070910] px-6 text-center">
            <div>
              <p className="text-sm text-white/85">3D 星空画面中断了</p>
              <p className="mt-1 max-w-xs text-xs text-white/45">{renderError || 'WebView2 没有保住当前的 WebGL 上下文'}</p>
              <button
                type="button"
                className="mt-4 rounded-full border border-white/20 px-4 py-1.5 text-xs text-white/80"
                onClick={() => {
                  compatRetriesRef.current = 0;
                  setRenderError(null);
                  setGlFailed(false);
                  setGlKey((key) => key + 1);
                }}
              >
                重试
              </button>
            </div>
          </div>
        )}

        {!pauseScene && !glFailed && !blocked && (duration ? (
          <div className="orbit-intro">
            <button onClick={handleIntroComplete} type="button"><SkipForward size={15} />跳过</button>
          </div>
        ) : visit && current ? (
          <div className="orbit-visit">
            {visit.arrived && <VisitPhoto key={current.id} photo={current} open={() => onPhotoClick?.(current.id)} />}
            <div className="visit-caption"><span>{current.name}</span><small>{currentIndex + 1} / {photos.length}</small></div>
            <nav className="orbit-dock visit-controls" aria-label="行星近览">
              {photos.length > 1 && <>
                <button title="上一张" onClick={() => advance(-1)}><ChevronLeft /></button>
                <button title={visit.roaming && !visit.paused ? '暂停漫游' : '开始漫游'} onClick={() =>
                  setVisit({ ...visit, roaming: true, paused: visit.roaming && !visit.paused })
                }>{visit.roaming && !visit.paused ? <Pause /> : <Play />}</button>
                <button title="下一张" onClick={() => advance(1)}><ChevronRight /></button>
              </>}
              <button title="照片配乐" className={soundtrack ? 'score-bound' : ''} onClick={() => setScoreOpen(true)}><Music2 /></button>
              <button title="照片详情" onClick={() => onPhotoClick?.(current.id)}><Scan /></button>
              <button title="返回星系" onClick={leave}><X /></button>
            </nav>
          </div>
        ) : (
          <>
            {!loading && !photos.length && (
              <div className="orbit-empty">
                {filtered ? <span>没有匹配的照片</span> :
                  <button type="button" onClick={onUpload}>导入第一张照片</button>}
              </div>
            )}
            <nav className="orbit-dock" aria-label="星空工具">
              <button title="切换星系布局" onClick={() => {
                const next = viewMode === 'solar' ? 'spiral' : 'solar';
                sessionStorage.setItem('ranran-view', next);
                setViewMode(next);
              }}><Orbit />{viewMode === 'solar' ? '太阳系' : '螺旋臂'}</button>
              {!!photos.length && <button title="自动漫游" onClick={() => {
                setReturning(false);
                setVisit({ id: photos[0].id, arrived: false, roaming: true, paused: false });
              }}><Telescope /><span>漫游</span></button>}
              <button title="相册" onClick={onAlbums}><FolderOpen /><span>相册</span></button>
              {album && <button title="相册配乐" className={soundtrack ? 'score-bound' : ''} onClick={() => setScoreOpen(true)}><Music2 /><span>配乐</span></button>}
              <button title="时间轴" onClick={onTimeline}><CalendarDays /><span>时光</span></button>
              <button title="影院" onClick={() => videoList.length ? setShowCinema(true) : setShowVideoManager(true)}><Clapperboard /><span>影院</span></button>
              <button title="片库" onClick={() => setShowVideoManager(true)}><Film /></button>
              {!!videoList.length && <button title={showPreview ? '收起预览' : '显示预览'} onClick={() => setShowPreview(!showPreview)}>{showPreview ? <EyeOff /> : <Eye />}</button>}
              <button title={isDark ? '切换晨昏' : '切换深空'} onClick={toggleTheme}>{isDark ? <Sun /> : <Moon />}</button>
              {!reduced && !safeBoot && <button title="重播开场" onClick={() => setIntro('replay')}><RotateCcw /></button>}
              {document.fullscreenEnabled && <button title={fullscreen ? '退出全屏' : '全屏'} onClick={() => {
                void (fullscreen ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
              }}>{fullscreen ? <Minimize /> : <Maximize />}</button>}
            </nav>
            <ConstellationSelector
          selectedConstellation={selectedConstellation}
          onSelect={handleConstellationSelect}
          isDark={isDark}
          photos={photos}
          constellationPhotos={constellationPhotos}
          onSelectPhoto={handleConstellationPhotoSelect}
            />
          </>
        ))}
      </div>

      {/* 星空挂掉时不能再叠全息影院：黑底 + 一块高亮面板 = 用户看到的「过曝」，
          而且此时点它只会开一个没有背景的播放器 */}
      {!pauseScene && !duration && !visit && !blocked && previewSrc && !glFailed && (
        <HologramCover sources={videoList} onExpand={() => setShowCinema(true)} />
      )}

      {!pauseScene && !duration && !visit && !blocked && !glFailed && settings.showLyricMeteors && (
        <LyricMeteors preview={!!previewSrc} />
      )}

      {scoreOpen && <SoundtrackPanel album={album} photo={current} onClose={() => setScoreOpen(false)} />}

      <HologramCinema
        isOpen={showCinema}
        onClose={() => setShowCinema(false)}
        sources={videoList}
      />

      <VideoManager
        isOpen={showVideoManager}
        onClose={() => setShowVideoManager(false)}
        onSelectVideo={(url) => {
          const next = videoList.includes(url) ? videoList : [url, ...videoList];
          bindVideos(next);
        }}
        onSelectMultipleVideos={(urls) => {
          bindVideos(urls);
        }}
      />
    </div>
  );
};

export default UniverseView;
