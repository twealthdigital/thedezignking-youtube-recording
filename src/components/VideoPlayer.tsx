import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icons';
import SeekBar from './SeekBar';
import { formatTime } from '../utils/format';
import { store } from '../utils/storage';
import { connectionMbps, measureMbps, pickForSpeed, type Quality } from '../utils/quality';

interface VideoPlayerProps {
  /** one or more files for this video (several = quality menu) */
  sources: Quality[];
  /** 0 / 90 / 180 / 270, how far to turn the picture */
  defaultRotate?: number;
  title: string;
  /** unique per video, used to remember where the viewer stopped */
  storageKey: string;
  onEnded?: () => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const HIDE_AFTER_MS = 2800;

type Menu = 'speed' | 'quality' | null;

export default function VideoPlayer({ sources, defaultRotate = 0, title, storageKey, onEnded }: VideoPlayerProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<number>();
  const tapTimer = useRef<number>();
  const lastSave = useRef(0);
  const pending = useRef<{ t: number; play: boolean } | null>(null);
  const stalls = useRef<number[]>([]);
  const lastDown = useRef<{ at: number; from: number } | null>(null);

  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [error, setError] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [uiVisible, setUiVisible] = useState(true);
  const [isFull, setIsFull] = useState(false);
  const [menu, setMenu] = useState<Menu>(null);
  const [rot, setRot] = useState<number>(() => {
    const saved = store.get(`tdk:rot:${storageKey}`);
    return saved !== null && saved !== '' ? Number(saved) : defaultRotate;
  });

  /* ---------- quality: all copies, best -> worst, minus any that failed to load ---------- */
  const [bad, setBad] = useState<string[]>([]);
  const list = useMemo(() => {
    const sorted = [...sources].sort((a, b) => b.height - a.height);
    const ok = sorted.filter((q) => !bad.includes(q.src));
    return ok.length ? ok : sorted;
  }, [sources, bad]);
  const multi = list.length > 1;

  const [choice, setChoice] = useState<'auto' | number>(() => {
    const saved = store.get('tdk:quality');
    const n = Number(saved);
    return saved && saved !== 'auto' && sources.some((q) => q.height === n) ? n : 'auto';
  });
  const [autoIdx, setAutoIdx] = useState<number | null>(multi ? null : 0);
  const manualIdx = choice === 'auto' ? -1 : list.findIndex((q) => q.height === choice);
  const activeIdx = manualIdx >= 0 ? manualIdx : autoIdx;
  const active = activeIdx === null ? null : list[Math.min(activeIdx, list.length - 1)];

  const posKey = `tdk:pos:${storageKey}`;

  const wake = useCallback(() => {
    setUiVisible(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setUiVisible(false);
        setMenu(null);
      }
    }, HIDE_AFTER_MS);
  }, []);

  useEffect(() => () => {
    window.clearTimeout(hideTimer.current);
    window.clearTimeout(tapTimer.current);
  }, []);

  const toggle = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => setPlaying(false));
    else v.pause();
  }, []);

  const seekTo = useCallback((t: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, t));
    setCurrent(v.currentTime);
  }, []);

  const skip = useCallback((delta: number) => {
    const v = videoRef.current;
    if (v) seekTo(v.currentTime + delta);
  }, [seekTo]);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const wrap = wrapRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!wrap || !v) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (wrap.requestFullscreen) {
      const orientation = screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
      void wrap
        .requestFullscreen()
        .then(() => orientation.lock?.('landscape').catch(() => undefined)) // phones: go landscape
        .catch(() => undefined);
    } else if (wrap.webkitRequestFullscreen) {
      wrap.webkitRequestFullscreen();
    } else if (v.webkitEnterFullscreen) {
      v.webkitEnterFullscreen(); // iPhone Safari
    }
  }, []);

  useEffect(() => {
    const onChange = () => setIsFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const changeRate = (r: number) => {
    if (videoRef.current) videoRef.current.playbackRate = r;
    setRate(r);
    setMenu(null);
  };

  /* ---------- rotate: each tap turns the picture 90°, four taps = a full 360° ---------- */
  const rotate = () => {
    const next = (rot + 90) % 360;
    setRot(next);
    store.set(`tdk:rot:${storageKey}`, String(next));
  };

  /* ---------- quality switching (keeps your place + play state) ---------- */
  const switchAuto = useCallback((idx: number) => {
    const v = videoRef.current;
    if (v) pending.current = { t: v.currentTime, play: !v.paused };
    setWaiting(true);
    setAutoIdx(idx);
  }, []);

  const chooseQuality = (c: 'auto' | number) => {
    const v = videoRef.current;
    const nextIdx = c === 'auto' ? (autoIdx ?? activeIdx) : list.findIndex((q) => q.height === c);
    const nextSrc = nextIdx === null || nextIdx < 0 ? null : list[Math.min(nextIdx, list.length - 1)].src;
    if (v && nextSrc && nextSrc !== active?.src) {
      pending.current = { t: v.currentTime, play: !v.paused };
      setWaiting(true);
    }
    if (c === 'auto' && autoIdx === null && activeIdx !== null) setAutoIdx(activeIdx);
    stalls.current = [];
    setChoice(c);
    store.set('tdk:quality', String(c));
    setMenu(null);
  };

  // Auto, step 1: test the viewer's speed before the video starts
  useEffect(() => {
    if (!multi || choice !== 'auto' || autoIdx !== null) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      ctrl.abort();
      setAutoIdx(pickForSpeed(list, connectionMbps()));
    }, 2500);
    void measureMbps(list[list.length - 1].src, ctrl.signal).then((mbps) => {
      if (ctrl.signal.aborted) return;
      window.clearTimeout(timer);
      setAutoIdx(pickForSpeed(list, mbps ?? connectionMbps()));
    });
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [multi, choice, autoIdx, list]);

  // Auto, step 2: if the buffer keeps running dry it drops a level; if things are smooth it climbs back
  useEffect(() => {
    if (!multi || choice !== 'auto') return;
    const id = window.setInterval(() => {
      const v = videoRef.current;
      if (!v || v.paused || autoIdx === null || autoIdx === 0) return;
      const now = Date.now();
      if (stalls.current.some((t) => now - t < 60000)) return;
      const down = lastDown.current;
      if (down && down.from === autoIdx - 1 && now - down.at < 120000) return; // don't flip-flop
      const ahead = v.buffered.length ? v.buffered.end(v.buffered.length - 1) - v.currentTime : 0;
      if (ahead >= 25) switchAuto(autoIdx - 1);
    }, 20000);
    return () => window.clearInterval(id);
  }, [multi, choice, autoIdx, switchAuto]);

  const onWaiting = () => {
    setWaiting(true);
    const v = videoRef.current;
    if (!v || !multi || choice !== 'auto' || autoIdx === null || v.paused || v.seeking) return;
    const now = Date.now();
    stalls.current = [...stalls.current.filter((t) => now - t < 30000), now];
    if (stalls.current.length >= 2 && autoIdx < list.length - 1) {
      lastDown.current = { at: now, from: autoIdx };
      stalls.current = [];
      switchAuto(autoIdx + 1);
    }
  };

  const onVideoError = () => {
    if (multi && active) {
      // this copy is missing or broken: drop it and fall back to the next one
      const v = videoRef.current;
      if (v) pending.current = { t: v.currentTime, play: !v.paused };
      setBad((b) => [...b, active.src]);
      setChoice('auto');
      setAutoIdx(Math.min(activeIdx ?? 0, list.length - 2));
      return;
    }
    setError(true);
    setWaiting(false);
  };

  // single tap = play/pause, double tap left/right = skip 10s, double tap middle = fullscreen
  const onSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    wake();
    if (tapTimer.current) {
      window.clearTimeout(tapTimer.current);
      tapTimer.current = undefined;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      if (x < 0.35) skip(-10);
      else if (x > 0.65) skip(10);
      else toggleFullscreen();
      return;
    }
    tapTimer.current = window.setTimeout(() => {
      tapTimer.current = undefined;
      toggle();
    }, 230);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === ' ' && (e.target as HTMLElement).closest('button, [role="slider"]')) return;
    switch (e.key) {
      case ' ':
      case 'k': e.preventDefault(); toggle(); break;
      case 'ArrowLeft': skip(-5); break;
      case 'ArrowRight': skip(5); break;
      case 'j': skip(-10); break;
      case 'l': skip(10); break;
      case 'm': toggleMute(); break;
      case 'f': toggleFullscreen(); break;
      default: return;
    }
    wake();
  };

  const onLoadedMetadata = () => {
    const v = videoRef.current!;
    setDuration(v.duration);
    setWaiting(false);
    const p = pending.current;
    if (p) {
      pending.current = null;
      v.currentTime = p.t;
      if (p.play) void v.play().catch(() => undefined);
      return;
    }
    const saved = Number(store.get(posKey));
    if (saved > 5 && saved < v.duration - 8) v.currentTime = saved; // resume where they stopped
  };

  const onTimeUpdate = () => {
    const v = videoRef.current!;
    setCurrent(v.currentTime);
    if (v.buffered.length) setBuffered(v.buffered.end(v.buffered.length - 1));
    const now = Date.now();
    if (now - lastSave.current > 3000) {
      lastSave.current = now;
      store.set(posKey, String(Math.floor(v.currentTime)));
    }
  };

  const handleEnded = () => {
    store.remove(posKey);
    setPlaying(false);
    setUiVisible(true);
    onEnded?.();
  };

  return (
    <div
      ref={wrapRef}
      className={`player${uiVisible || !playing ? ' player--ui' : ''}${isFull ? ' player--full' : ''}`}
      onPointerMove={wake}
      onKeyDown={onKeyDown}
      tabIndex={0}
      aria-label={`Video player: ${title}`}
    >
      <video
        ref={videoRef}
        className={`player__video${rot % 180 === 90 ? ' player__video--swap' : ''}`}
        style={{ '--rot': `${rot}deg` } as React.CSSProperties}
        src={active?.src}
        preload="metadata"
        playsInline
        onLoadedMetadata={onLoadedMetadata}
        onTimeUpdate={onTimeUpdate}
        onProgress={onTimeUpdate}
        onPlay={() => { setPlaying(true); wake(); }}
        onPause={() => { setPlaying(false); setUiVisible(true); }}
        onWaiting={onWaiting}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onEnded={handleEnded}
        onVolumeChange={(e) => { setVolume(e.currentTarget.volume); setMuted(e.currentTarget.muted); }}
        onError={onVideoError}
      />

      <div className="player__surface" onClick={onSurfaceClick} />

      {(waiting || activeIdx === null) && !error && <div className="player__spinner" aria-label="Loading video" />}

      {error && (
        <div className="player__error">
          <strong>This video can’t be played</strong>
          <span>Check that the file exists and the path in <code>classes.ts</code> is right.</span>
        </div>
      )}

      {!playing && !waiting && !error && (
        <button className="player__big" onClick={toggle} aria-label="Play">
          <Icon name="play" size={34} />
        </button>
      )}

      <div className="player__bar">
        <SeekBar current={current} duration={duration} buffered={buffered} onSeek={seekTo} />

        <div className="player__row">
          <button className="pbtn pbtn--red" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
            <Icon name={playing ? 'pause' : 'play'} />
          </button>
          <button className="pbtn pbtn--skip" onClick={() => skip(-10)} aria-label="Back 10 seconds">
            <Icon name="back10" />
          </button>
          <button className="pbtn pbtn--skip" onClick={() => skip(10)} aria-label="Forward 10 seconds">
            <Icon name="fwd10" />
          </button>

          <span className="player__time">
            {formatTime(current)} <i>/</i> {formatTime(duration)}
          </span>

          <span className="player__spacer" />

          <div className="player__vol">
            <button className="pbtn" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
              <Icon name={muted || volume === 0 ? 'mute' : 'volume'} />
            </button>
            <input
              className="vol"
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              aria-label="Volume"
              onChange={(e) => {
                const v = videoRef.current!;
                const n = Number(e.target.value);
                v.volume = n;
                v.muted = n === 0;
              }}
            />
          </div>

          <div className="player__speed">
            <button className="pbtn pbtn--text" onClick={() => setMenu((m) => (m === 'speed' ? null : 'speed'))} aria-label="Playback speed">
              {rate}x
            </button>
            {menu === 'speed' && (
              <ul className="speed-menu">
                {SPEEDS.map((s) => (
                  <li key={s}>
                    <button className={s === rate ? 'is-active' : ''} onClick={() => changeRate(s)}>
                      {s}x
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {multi && (
            <div className="player__speed">
              <button
                className="pbtn pbtn--text"
                onClick={() => setMenu((m) => (m === 'quality' ? null : 'quality'))}
                aria-label="Video quality"
              >
                {choice === 'auto' ? 'Auto' : active?.label}
              </button>
              {menu === 'quality' && (
                <ul className="speed-menu">
                  <li>
                    <button className={choice === 'auto' ? 'is-active' : ''} onClick={() => chooseQuality('auto')}>
                      Auto{choice === 'auto' && active ? ` (${active.label})` : ''}
                    </button>
                  </li>
                  {list.map((q) => (
                    <li key={q.src}>
                      <button className={choice === q.height ? 'is-active' : ''} onClick={() => chooseQuality(q.height)}>
                        {q.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <button className="pbtn" onClick={rotate} aria-label="Rotate video">
            <Icon name="rotate" />
          </button>

          <button className="pbtn" onClick={toggleFullscreen} aria-label="Fullscreen">
            <Icon name={isFull ? 'exitFullscreen' : 'fullscreen'} />
          </button>
        </div>
      </div>
    </div>
  );
}
