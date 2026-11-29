import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icons';
import SeekBar from './SeekBar';
import { AUTO, useVideoSource } from '../hooks/useVideoSource';
import type { Rotation, VideoSource } from '../data/classes';
import { formatTime } from '../utils/format';
import { store } from '../utils/storage';

interface VideoPlayerProps {
  src: string;
  title: string;
  /** unique per video, used to remember where the viewer stopped */
  storageKey: string;
  /** several qualities of the same video (optional) */
  sources?: VideoSource[];
  /** clockwise degrees to turn the picture by default (optional) */
  rotate?: Rotation;
  /** optional starting timestamp in seconds (from shared link ?t=...) */
  initialTime?: number;
  onTimeChange?: (seconds: number) => void;
  onActiveSrcChange?: (url: string) => void;
  onEnded?: () => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const CLARITIES = ['Standard', 'Sharp', 'Crisp'] as const;
const CLARITY_KEY = 'tdk:clarity';
const HIDE_AFTER_MS = 2800;

export default function VideoPlayer({
  src,
  title,
  storageKey,
  sources,
  rotate = 0,
  initialTime,
  onTimeChange,
  onActiveSrcChange,
  onEnded,
}: VideoPlayerProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<number>();
  const tapTimer = useRef<number>();
  const lastSave = useRef(0);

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
  const [speedOpen, setSpeedOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [nativeHeight, setNativeHeight] = useState(0);
  const [clarity, setClarity] = useState(() => {
    const saved = Number(store.get(CLARITY_KEY));
    return saved >= 0 && saved < CLARITIES.length ? saved : 0;
  });

  const posKey = `tdk:pos:${storageKey}`;
  const rotKey = `tdk:rot:${storageKey}`;

  // quarter-turns the viewer added on top of the video's default rotation
  const [turns, setTurns] = useState(() => Number(store.get(rotKey)) || 0);
  const degrees = rotate + turns * 90;
  const sideways = degrees % 180 !== 0;

  const {
    options,
    selected,
    setQuality,
    stepQuality,
    canStepUp,
    canStepDown,
    activeLabel,
    activeSrc,
    resume,
  } = useVideoSource(
    videoRef,
    src,
    sources,
    () => { setError(true); setWaiting(false); },
  );

  useEffect(() => {
    onActiveSrcChange?.(activeSrc);
  }, [activeSrc, onActiveSrcChange]);

  const wake = useCallback(() => {
    setUiVisible(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setUiVisible(false);
        setSpeedOpen(false);
        setQualityOpen(false);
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
      void wrap.requestFullscreen().catch(() => undefined);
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
    setSpeedOpen(false);
  };

  // each press spins the picture another 90° clockwise; four presses = a full 360° back to start
  const spin = useCallback(() => {
    setTurns((t) => {
      const next = t + 1;
      store.set(rotKey, String(next % 4));
      return next;
    });
  }, [rotKey]);

  const chooseQuality = (id: string) => {
    setQuality(id);
    setQualityOpen(false);
  };

  const stepClarity = (delta: 1 | -1) => {
    setClarity((c) => {
      const next = Math.max(0, Math.min(CLARITIES.length - 1, c + delta));
      store.set(CLARITY_KEY, String(next));
      return next;
    });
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
      case 'r': spin(); break;
      default: return;
    }
    wake();
  };

  const onLoadedMetadata = () => {
    const v = videoRef.current!;
    setDuration(v.duration);
    setNativeHeight(v.videoHeight);
    setWaiting(false);
    const r = resume.current;
    if (r) {
      // quality was just switched: carry on from the same second
      resume.current = null;
      v.currentTime = r.time;
      onTimeChange?.(Math.floor(r.time));
      if (r.play) void v.play().catch(() => undefined);
      return;
    }
    if (typeof initialTime === 'number' && initialTime > 0 && initialTime < v.duration - 2) {
      v.currentTime = initialTime;
      setCurrent(initialTime);
      onTimeChange?.(Math.floor(initialTime));
      return;
    }
    const saved = Number(store.get(posKey));
    if (saved > 5 && saved < v.duration - 8) {
      v.currentTime = saved; // resume where they stopped
      setCurrent(saved);
      onTimeChange?.(Math.floor(saved));
    }
  };

  const onTimeUpdate = () => {
    const v = videoRef.current!;
    setCurrent(v.currentTime);
    onTimeChange?.(Math.floor(v.currentTime));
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
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', pointerEvents: 'none' }}>
        <defs>
          <filter id="tdk-sharpen-1">
            <feConvolveMatrix order="3" kernelMatrix="0 -0.25 0 -0.25 2 -0.25 0 -0.25 0" preserveAlpha="true" />
          </filter>
          <filter id="tdk-sharpen-2">
            <feConvolveMatrix order="3" kernelMatrix="0 -0.45 0 -0.45 2.8 -0.45 0 -0.45 0" preserveAlpha="true" />
          </filter>
        </defs>
      </svg>

      <video
        ref={videoRef}
        className="player__video"
        style={{
          transform: `translate(-50%, -50%) rotate(${degrees}deg)`,
          width: sideways ? '100cqh' : '100cqw',
          height: sideways ? '100cqw' : '100cqh',
          filter: clarity === 1 ? 'url(#tdk-sharpen-1) contrast(1.04)' : clarity === 2 ? 'url(#tdk-sharpen-2) contrast(1.08)' : undefined,
        }}
        preload="metadata"
        playsInline
        onLoadedMetadata={onLoadedMetadata}
        onTimeUpdate={onTimeUpdate}
        onProgress={onTimeUpdate}
        onPlay={() => { setPlaying(true); wake(); }}
        onPause={() => { setPlaying(false); setUiVisible(true); }}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onEnded={handleEnded}
        onVolumeChange={(e) => { setVolume(e.currentTarget.volume); setMuted(e.currentTarget.muted); }}
        onError={() => { setError(true); setWaiting(false); }}
      />

      <div className="player__surface" onClick={onSurfaceClick} />

      {waiting && !error && <div className="player__spinner" aria-label="Loading video" />}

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
          <button className="pbtn" onClick={() => skip(-10)} aria-label="Back 10 seconds">
            <Icon name="back10" />
          </button>
          <button className="pbtn" onClick={() => skip(10)} aria-label="Forward 10 seconds">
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
            <button className="pbtn pbtn--text" onClick={() => { setQualityOpen(false); setSpeedOpen((o) => !o); }} aria-label="Playback speed">
              {rate}x
            </button>
            {speedOpen && (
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

          <div className="player__quality">
            <button
              className="pbtn pbtn--text pbtn--small"
              onClick={() => { setSpeedOpen(false); setQualityOpen((o) => !o); }}
              aria-label="Video resolution and clarity"
              aria-haspopup="menu"
              aria-expanded={qualityOpen}
            >
              {(selected === AUTO ? (activeLabel || (nativeHeight ? `${nativeHeight}p` : 'Auto')) : activeLabel || 'Auto') +
                (clarity > 0 ? '+'.repeat(clarity) : '')}
            </button>
            {qualityOpen && (
              <div className="speed-menu quality-menu" role="menu">
                <div className="quality-menu__head">
                  <span>Resolution</span>
                  {options.length > 1 && (
                    <div className="quality-stepper">
                      <button
                        type="button"
                        aria-label="Decrease resolution"
                        disabled={!canStepDown}
                        onClick={() => stepQuality(-1)}
                      >
                        <Icon name="minus" size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label="Increase resolution"
                        disabled={!canStepUp}
                        onClick={() => stepQuality(1)}
                      >
                        <Icon name="plus" size={14} />
                      </button>
                    </div>
                  )}
                </div>

                {options.length > 0 ? (
                  <>
                    <button
                      role="menuitemradio"
                      aria-checked={selected === AUTO}
                      className={selected === AUTO ? 'is-active' : ''}
                      onClick={() => chooseQuality(AUTO)}
                    >
                      Auto{selected === AUTO && activeLabel ? ` · ${activeLabel}` : ''}
                    </button>
                    {options.map((o) => (
                      <button
                        key={o.id}
                        role="menuitemradio"
                        aria-checked={selected === o.id}
                        className={selected === o.id ? 'is-active' : ''}
                        onClick={() => chooseQuality(o.id)}
                      >
                        {o.label}
                      </button>
                    ))}
                  </>
                ) : (
                  <div className="quality-menu__note">
                    {nativeHeight ? `Source: ${nativeHeight}p` : 'Single source'}
                  </div>
                )}

                <div className="quality-menu__divider" />
                <div className="quality-menu__head">
                  <span>Clarity</span>
                  <div className="quality-stepper">
                    <button
                      type="button"
                      aria-label="Decrease clarity"
                      disabled={clarity === 0}
                      onClick={() => stepClarity(-1)}
                    >
                      <Icon name="minus" size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="Increase clarity"
                      disabled={clarity === CLARITIES.length - 1}
                      onClick={() => stepClarity(1)}
                    >
                      <Icon name="plus" size={14} />
                    </button>
                  </div>
                </div>
                <div className="quality-menu__pills">
                  {CLARITIES.map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      className={clarity === idx ? 'is-active' : ''}
                      onClick={() => {
                        setClarity(idx);
                        store.set(CLARITY_KEY, String(idx));
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button className="pbtn" onClick={spin} aria-label="Rotate video" title="Rotate video (R)">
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
