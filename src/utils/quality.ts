export interface Quality {
  label: string; // "720p"
  height: number; // 720
  src: string;
}

/** Rough bitrate each height needs (Mbps). Used to match a quality to the viewer's speed. */
function neededMbps(height: number): number {
  if (height >= 1080) return 5;
  if (height >= 720) return 2.8;
  if (height >= 480) return 1.4;
  return 0.8;
}

const HEADROOM = 1.6; // only pick a quality the connection can carry comfortably

/** `list` must be sorted best -> worst. Returns the index to start with. */
export function pickForSpeed(list: Quality[], mbps: number | null): number {
  if (mbps === null) {
    const mid = list.findIndex((q) => q.height <= 720);
    return mid === -1 ? list.length - 1 : mid;
  }
  const i = list.findIndex((q) => mbps >= neededMbps(q.height) * HEADROOM);
  return i === -1 ? list.length - 1 : i;
}

/** Browser-reported speed (Chrome/Android). Data saver forces the low end. */
export function connectionMbps(): number | null {
  const c = (navigator as unknown as { connection?: { downlink?: number; saveData?: boolean } }).connection;
  if (!c) return null;
  if (c.saveData) return 0.5;
  return typeof c.downlink === 'number' && c.downlink > 0 ? c.downlink : null;
}

/**
 * Speed test: reads only the first ~1MB of a video file, then stops.
 * Returns null if the host blocks it (CORS) or it fails; the caller then falls back.
 */
export async function measureMbps(url: string, signal: AbortSignal): Promise<number | null> {
  try {
    const res = await fetch(url, { headers: { Range: 'bytes=0-1048575' }, cache: 'no-store', signal });
    if (!res.body) return null;
    const reader = res.body.getReader();
    const start = performance.now();
    let bytes = 0;
    while (bytes < 1_000_000) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
    }
    void reader.cancel(); // never download the whole file
    const secs = (performance.now() - start) / 1000;
    if (bytes < 200_000 || secs <= 0) return null;
    return (bytes * 8) / 1e6 / secs;
  } catch {
    return null;
  }
}
