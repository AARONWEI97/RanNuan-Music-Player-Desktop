import { memo, useLayoutEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useUniverseHostStore } from '../../bridge/universeHost';
import type { UniverseSnapshot } from '../../bridge/protocol';

function activeLine({ lyric }: UniverseSnapshot) {
  return lyric?.lines[lyric.index];
}

function LyricMeteors({ preview }: { preview: boolean }) {
  // postMessage clones the entire snapshot even when only playback time changes.
  const { songId, start, end, text, sub } = useUniverseHostStore(useShallow(({ snapshot }) => {
    const line = activeLine(snapshot);
    return {
      songId: snapshot.song?.id, start: line?.startMs, end: line?.endMs ?? snapshot.duration,
      text: line?.text, sub: line?.sub,
    };
  }));
  const ref = useRef<HTMLDivElement>(null);
  const span = start !== undefined && end > start ? end - start : 4600;
  const duration = Math.min(8500, Math.max(800, span));
  const key = [songId, start, text].join(':');

  useLayoutEffect(() => {
    if (!ref.current) return;
    const animations = ref.current.getAnimations({ subtree: true });
    if (!animations.length) return;

    let anchor = 0;
    let since = 0;
    let speed = -1;
    let lastSample = -1;
    const sync = ({ snapshot }: { snapshot: UniverseSnapshot }) => {
      const line = activeLine(snapshot);
      if (snapshot.song?.id !== songId || line?.startMs !== start || line?.text !== text) return;
      const now = performance.now();
      const rate = snapshot.isPlay ? snapshot.playbackRate || 1 : 0;
      const elapsed = Math.max(0, snapshot.currentProgress - (start ?? 0));
      // Ignore jitter from the host's 250 ms progress samples. CSS owns the flight.
      if (speed === rate && elapsed === lastSample) return;
      const backwards = elapsed < lastSample;
      lastSample = elapsed;
      const drift = elapsed - (anchor + (now - since) * speed);
      if (!backwards && speed === rate && Math.abs(drift) <= 550 * rate) return;
      anchor = elapsed;
      since = now;
      speed = rate;
      for (const anim of animations) {
        if (rate === 0) anim.pause();
        else {
          anim.playbackRate = rate;
          if (anim.playState === 'paused') anim.play();
        }
        anim.currentTime = elapsed;
      }
    };
    sync(useUniverseHostStore.getState());
    return useUniverseHostStore.subscribe(sync);
  }, [songId, start, text, duration]);

  if (!text?.trim()) return null;
  const lane = (start ?? text.length) % 3;
  return (
    <div className="lyric-meteor-layer" data-preview={preview || undefined}
      data-side={lane === 1 ? 'right' : 'left'} aria-hidden>
      <div ref={ref} key={key} className="lyric-meteor" style={{
        left: preview ? '11%' : (lane * 8 + 3) + '%', animationDuration: duration + 'ms',
        ['--meteor-drift' as string]: lane === 2 ? '-3cqw' : '3cqw',
        ['--meteor-tilt' as string]: lane === 2 ? '6deg' : '-6deg',
        ['--burst-delay' as string]: Math.round(duration * 0.8) + 'ms',
      }}>
        <span className="lyric-meteor-trail" />
        <span className="lyric-meteor-head" />
        <span className="lyric-meteor-copy">
          <span className="lyric-meteor-text">{text}</span>
          {sub && <span className="lyric-meteor-sub">{sub}</span>}
        </span>
        <span className="lyric-meteor-burst">
          <i className="lyric-meteor-spark" />
          <i className="lyric-meteor-flash" />
          <i className="lyric-meteor-ring" />
        </span>
      </div>
    </div>
  );
}

export default memo(LyricMeteors);
