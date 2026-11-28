import { memo, useRef, useState } from 'react';

interface SeekBarProps {
  current: number;
  duration: number;
  buffered: number;
  onSeek: (time: number) => void;
}

function SeekBar({ current, duration, buffered, onSeek }: SeekBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [scrub, setScrub] = useState<number | null>(null);

  const ratioFromEvent = (clientX: number) => {
    const rect = trackRef.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  const shown = scrub ?? (duration ? current / duration : 0);

  return (
    <div
      className="seek"
      role="slider"
      tabIndex={0}
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.floor(duration)}
      aria-valuenow={Math.floor(current)}
      onPointerDown={(e) => {
        if (!duration) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setScrub(ratioFromEvent(e.clientX));
      }}
      onPointerMove={(e) => {
        if (scrub !== null) setScrub(ratioFromEvent(e.clientX));
      }}
      onPointerUp={(e) => {
        if (scrub === null) return;
        onSeek(ratioFromEvent(e.clientX) * duration);
        setScrub(null);
      }}
      onPointerCancel={() => setScrub(null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') { e.stopPropagation(); onSeek(Math.max(0, current - 5)); }
        if (e.key === 'ArrowRight') { e.stopPropagation(); onSeek(Math.min(duration, current + 5)); }
      }}
    >
      <div className="seek__track" ref={trackRef}>
        <div className="seek__buffer" style={{ transform: `scaleX(${duration ? buffered / duration : 0})` }} />
        <div className="seek__fill" style={{ transform: `scaleX(${shown})` }} />
        <div className="seek__thumb" style={{ left: `${shown * 100}%` }} />
      </div>
    </div>
  );
}

export default memo(SeekBar);
