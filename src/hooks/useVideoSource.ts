import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { VideoSource } from '../data/classes';

export const AUTO = 'auto';

export interface QualityOption {
  id: string;
  label: string;
}

interface NetworkInfo extends EventTarget {
  downlink?: number;
  effectiveType?: string;
  saveData?: boolean;
}
const connection = () => (navigator as Navigator & { connection?: NetworkInfo }).connection;

const isHls = (src: string) => /\.m3u8(\?|$)/i.test(src);

/** Best starting height for this viewer's connection (Network Information API, where available). */
function targetHeight(stepsDown: number): number {
  const c = connection();
  let h = 1080;
  if (c) {
    if (c.saveData) h = 360;
    else if (c.effectiveType === 'slow-2g' || c.effectiveType === '2g') h = 240;
    else if (c.effectiveType === '3g') h = 480;
    else if (typeof c.downlink === 'number') {
      if (c.downlink < 1.2) h = 360;
      else if (c.downlink < 2.5) h = 480;
      else if (c.downlink < 5) h = 720;
    }
  }
  return stepsDown > 0 ? h / Math.pow(1.5, stepsDown) : h;
}

interface ResumePoint {
  time: number;
  play: boolean;
}

/**
 * Loads the video into the <video> element and handles quality.
 *
 *  - HLS (.m3u8): hls.js does real adaptive streaming. "Auto" lets it follow the viewer's speed.
 *  - Several .mp4 files (`sources`): "Auto" picks by the viewer's connection and steps down if playback stalls.
 *  - One .mp4: plays as is.
 */
export function useVideoSource(
  videoRef: RefObject<HTMLVideoElement>,
  src: string,
  sources: VideoSource[] | undefined,
  onFatal: () => void,
) {
  const [options, setOptions] = useState<QualityOption[]>([]);
  const [selected, setSelected] = useState<string>(AUTO);
  const [activeLabel, setActiveLabel] = useState('');
  const [activeSrc, setActiveSrc] = useState(src);
  const [netTick, setNetTick] = useState(0);

  const resume = useRef<ResumePoint | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const hlsRef = useRef<import('hls.js').default | null>(null);
  const loadedMp4 = useRef<string | null>(null);
  const stepsDown = useRef(0);
  const fatalRef = useRef(onFatal);
  fatalRef.current = onFatal;

  const mp4s = useMemo(
    () => (sources && sources.length > 1 ? [...sources].sort((a, b) => b.height - a.height) : []),
    [sources],
  );
  const mode: 'hls' | 'mp4' | 'single' = isHls(src) && !(sources && sources.length) ? 'hls' : mp4s.length ? 'mp4' : 'single';

  // ---- HLS ----
  useEffect(() => {
    if (mode !== 'hls') return;
    const v = videoRef.current;
    if (!v) return;
    setActiveSrc(mp4s[0]?.src ?? src);

    let cancelled = false;
    void import('hls.js').then(({ default: Hls }) => {
      if (cancelled || !videoRef.current) return;
      if (!Hls.isSupported()) {
        // iPhone Safari has no MSE: play HLS natively (it adapts by itself, no manual levels)
        if (v.canPlayType('application/vnd.apple.mpegurl')) v.src = src;
        else fatalRef.current();
        return;
      }

      const downlink = connection()?.downlink;
      const hls = new Hls({
        startLevel: -1,
        maxBufferLength: 40,
        abrEwmaDefaultEstimate: downlink ? downlink * 1_000_000 * 0.7 : 1_000_000,
      });
      hlsRef.current = hls;

      hls.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
        const list = data.levels
          .map((l, i) => ({ id: String(i), label: `${l.height || Math.round(l.bitrate / 1000) + 'k'}${l.height ? 'p' : ''}`, h: l.height }))
          .sort((a, b) => b.h - a.h)
          .map(({ id, label }) => ({ id, label }));
        setOptions(list);
        if (selectedRef.current !== AUTO) hls.currentLevel = Number(selectedRef.current);
      });
      hls.on(Hls.Events.LEVEL_SWITCHED, (_e, data) => {
        const l = hls.levels[data.level];
        if (l) setActiveLabel(l.height ? `${l.height}p` : '');
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
        else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
        else fatalRef.current();
      });

      hls.loadSource(src);
      hls.attachMedia(videoRef.current);
    });

    return () => {
      cancelled = true;
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
  }, [mode, src, mp4s, videoRef]);

  // ---- several mp4 files ----
  useEffect(() => {
    if (mode !== 'mp4') return;
    setOptions(mp4s.map((s) => ({ id: s.label, label: s.label })));
  }, [mode, mp4s]);

  useEffect(() => {
    if (mode !== 'mp4') return;
    const v = videoRef.current;
    if (!v) return;

    let pick: VideoSource | undefined;
    if (selected === AUTO) {
      const target = targetHeight(stepsDown.current);
      pick = mp4s.find((s) => s.height <= target) ?? mp4s[mp4s.length - 1];
    } else {
      pick = mp4s.find((s) => s.label === selected) ?? mp4s[0];
    }
    setActiveLabel(pick.label);
    setActiveSrc(pick.src);
    if (loadedMp4.current === pick.label) return;

    if (loadedMp4.current !== null) resume.current = { time: v.currentTime, play: !v.paused };
    loadedMp4.current = pick.label;
    v.src = pick.src;
    v.load();
  }, [mode, mp4s, selected, netTick, videoRef]);

  // auto mode: re-check when the connection changes, and step down if playback keeps stalling
  useEffect(() => {
    if (mode !== 'mp4') return;
    const v = videoRef.current;
    const c = connection();
    if (!v) return;

    const onChange = () => { stepsDown.current = 0; setNetTick((n) => n + 1); };
    c?.addEventListener('change', onChange);

    let stalls: number[] = [];
    const onWaiting = () => {
      if (v.seeking || selectedRef.current !== AUTO) return;
      const now = Date.now();
      stalls = [...stalls.filter((t) => now - t < 25_000), now];
      if (stalls.length >= 2 && stepsDown.current < mp4s.length - 1) {
        stalls = [];
        stepsDown.current += 1;
        setNetTick((n) => n + 1);
      }
    };
    v.addEventListener('waiting', onWaiting);

    return () => {
      c?.removeEventListener('change', onChange);
      v.removeEventListener('waiting', onWaiting);
    };
  }, [mode, mp4s, videoRef]);

  // ---- single mp4 ----
  useEffect(() => {
    if (mode !== 'single') return;
    const v = videoRef.current;
    if (!v) return;
    v.src = src;
    setActiveSrc(src);
    setActiveLabel('');
  }, [mode, src, videoRef]);

  // user picks a quality (HLS switches live, mp4 effect above reloads at the same time)
  const setQuality = useCallback((id: string) => {
    setSelected(id);
    if (hlsRef.current) hlsRef.current.currentLevel = id === AUTO ? -1 : Number(id);
  }, []);

  // `options` is sorted highest-first (e.g. 1080p, 720p, 480p, 360p):
  // stepping resolution UP moves toward index 0; stepping DOWN moves toward options.length - 1.
  const currentIdx = options.findIndex((o) =>
    selected === AUTO ? o.label === activeLabel : o.id === selected,
  );
  const canStepUp = options.length > 1 && currentIdx > 0;
  const canStepDown = options.length > 1 && currentIdx >= 0 && currentIdx < options.length - 1;

  const stepQuality = useCallback(
    (delta: 1 | -1) => {
      if (options.length <= 1) return;
      const idx = options.findIndex((o) =>
        selectedRef.current === AUTO ? o.label === activeLabel : o.id === selectedRef.current,
      );
      if (idx < 0) {
        setQuality(options[0].id);
        return;
      }
      const nextIdx = Math.max(0, Math.min(options.length - 1, idx - delta));
      if (nextIdx !== idx) setQuality(options[nextIdx].id);
    },
    [options, activeLabel, setQuality],
  );

  return {
    options,
    selected,
    setQuality,
    stepQuality,
    canStepUp,
    canStepDown,
    activeLabel,
    activeSrc,
    mode,
    resume,
  };
}
