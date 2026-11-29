import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icons';
import PartList from '../components/PartList';
import VideoPlayer from '../components/VideoPlayer';
import { findClass } from '../data/classes';
import { useTitle } from '../hooks/useTitle';
import { formatTime } from '../utils/format';
import NotFound from './NotFound';

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to textarea copy
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export default function Watch() {
  const { classId, partId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const item = findClass(classId);
  const index = item ? item.parts.findIndex((p) => p.id === partId) : -1;
  const part = item && index >= 0 ? item.parts[index] : undefined;
  const next = item && index >= 0 ? item.parts[index + 1] : undefined;

  const [currentTime, setCurrentTime] = useState(0);
  const [activeSrc, setActiveSrc] = useState(part?.src ?? '');
  const [copiedMode, setCopiedMode] = useState<'link' | 'time' | null>(null);
  const copyTimer = useRef<number>();

  useEffect(() => {
    setCurrentTime(0);
    setActiveSrc(part?.src ?? '');
    setCopiedMode(null);
  }, [classId, partId, part?.src]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  useTitle(item && part ? `${item.title} · ${part.title}` : undefined);

  const initialTime = useMemo(() => {
    const raw = Number(searchParams.get('t'));
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : undefined;
  }, [searchParams]);

  const goNext = useCallback(() => {
    if (item && next) navigate(`/watch/${item.id}/${next.id}`);
  }, [item, next, navigate]);

  if (!item || !part) return <NotFound />;

  const baseShareUrl = `${window.location.origin}${window.location.pathname}#/watch/${item.id}/${part.id}`;
  const timeShareUrl = currentTime >= 5 ? `${baseShareUrl}?t=${currentTime}` : baseShareUrl;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const downloadSrc =
    activeSrc && !/\.m3u8(\?|$)/i.test(activeSrc)
      ? activeSrc
      : part.sources?.[0]?.src ?? part.src;
  const isHlsOnly = /\.m3u8(\?|$)/i.test(downloadSrc);
  const downloadFilename = `${item.id}-${part.id}.mp4`;

  const handleCopy = async (mode: 'link' | 'time') => {
    const url = mode === 'time' ? timeShareUrl : baseShareUrl;
    const ok = await copyText(url);
    if (ok) {
      setCopiedMode(mode);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopiedMode(null), 2400);
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: `${item.title} · ${part.title}`,
        text: `Watch ${item.title} · ${part.title}`,
        url: baseShareUrl,
      });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        void handleCopy('link');
      }
    }
  };

  return (
    <section className="page">
      <Link to={`/class/${item.id}`} className="back">
        <Icon name="back" size={20} /> {item.title}
      </Link>

      <div className="watch">
        <div className="watch__main">
          {/* key gives every part a fresh player */}
          <VideoPlayer
            key={`${item.id}/${part.id}`}
            src={part.src}
            title={`${item.title} ${part.title}`}
            storageKey={`${item.id}/${part.id}`}
            sources={part.sources}
            rotate={part.rotate}
            initialTime={initialTime}
            onTimeChange={setCurrentTime}
            onActiveSrcChange={setActiveSrc}
            onEnded={next ? goNext : undefined}
          />

          <div className="watch__header">
            <h1 className="watch__title">
              {item.title} <span>· {part.title}</span>
            </h1>

            <div className="watch__actions">
              {!isHlsOnly && (
                <a
                  href={downloadSrc}
                  download={downloadFilename}
                  className="action-btn action-btn--red"
                >
                  <Icon name="download" size={18} />
                  <span>Download</span>
                </a>
              )}

              <button
                type="button"
                className={`action-btn${copiedMode === 'link' ? ' is-copied' : ''}`}
                onClick={() => void handleCopy('link')}
              >
                <Icon name={copiedMode === 'link' ? 'check' : 'link'} size={18} />
                <span>{copiedMode === 'link' ? 'Link copied' : 'Copy link'}</span>
              </button>

              {currentTime >= 5 && (
                <button
                  type="button"
                  className={`action-btn${copiedMode === 'time' ? ' is-copied' : ''}`}
                  onClick={() => void handleCopy('time')}
                >
                  <Icon name={copiedMode === 'time' ? 'check' : 'link'} size={18} />
                  <span>{copiedMode === 'time' ? 'Copied!' : `At ${formatTime(currentTime)}`}</span>
                </button>
              )}

              {canNativeShare && (
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => void handleNativeShare()}
                  aria-label="Share video link"
                >
                  <Icon name="share" size={18} />
                  <span>Share</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <aside className="watch__side">
          <h2 className="section-title">Parts</h2>
          <PartList item={item} activePartId={part.id} />
        </aside>
      </div>
    </section>
  );
}
