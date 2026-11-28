import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icons';
import PartList from '../components/PartList';
import Thumb from '../components/Thumb';
import { findClass } from '../data/classes';
import { useTitle } from '../hooks/useTitle';
import NotFound from './NotFound';

export default function ClassPage() {
  const { classId } = useParams();
  const item = findClass(classId);
  useTitle(item?.title);

  if (!item) return <NotFound />;
  const first = item.parts[0];

  return (
    <section className="page">
      <Link to="/" className="back">
        <Icon name="back" size={20} /> All classes
      </Link>

      <div className="class-hero">
        <div className="class-hero__media">
          <Thumb src={item.thumbnail} label={item.title} alt={item.title} />
        </div>
        <div className="class-hero__info">
          <h1 className="page__title">{item.title}</h1>
          <p>{item.description}</p>
          {first && (
            <Link to={`/watch/${item.id}/${first.id}`} className="btn btn--red">
              <Icon name="play" size={20} /> Watch {first.title}
            </Link>
          )}
        </div>
      </div>

      <h2 className="section-title">Parts</h2>
      <PartList item={item} />
    </section>
  );
}
