import { useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icons';
import PartList from '../components/PartList';
import VideoPlayer from '../components/VideoPlayer';
import { findClass, partSources } from '../data/classes';
import { useTitle } from '../hooks/useTitle';
import NotFound from './NotFound';

export default function Watch() {
  const { classId, partId } = useParams();
  const navigate = useNavigate();
  const item = findClass(classId);
  const index = item ? item.parts.findIndex((p) => p.id === partId) : -1;
  const part = item && index >= 0 ? item.parts[index] : undefined;
  const next = item && index >= 0 ? item.parts[index + 1] : undefined;

  useTitle(item && part ? `${item.title} · ${part.title}` : undefined);

  const goNext = useCallback(() => {
    if (item && next) navigate(`/watch/${item.id}/${next.id}`);
  }, [item, next, navigate]);

  if (!item || !part) return <NotFound />;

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
            sources={partSources(part)}
            defaultRotate={part.rotate ?? 0}
            title={`${item.title} ${part.title}`}
            storageKey={`${item.id}/${part.id}`}
            onEnded={next ? goNext : undefined}
          />
          <h1 className="watch__title">
            {item.title} <span>· {part.title}</span>
          </h1>
        </div>

        <aside className="watch__side">
          <h2 className="section-title">Parts</h2>
          <PartList item={item} activePartId={part.id} />
        </aside>
      </div>
    </section>
  );
}
