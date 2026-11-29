import { memo } from 'react';
import { Link } from 'react-router-dom';
import Thumb from './Thumb';
import PlayButton from './PlayButton';
import ClassBadge from './ClassBadge';
import type { ClassItem } from '../data/classes';

function ClassCard({ item }: { item: ClassItem }) {
  const count = item.parts.length;
  return (
    <Link to={`/class/${item.id}`} className="card">
      <div className="card__media">
        <Thumb src={item.thumbnail} label={item.title} />
        <ClassBadge label={item.title} />
        <PlayButton size={64} />
      </div>
      <div className="card__body">
        <h3>{item.title}</h3>
        <p>{count} {count === 1 ? 'part' : 'parts'}</p>
      </div>
    </Link>
  );
}

export default memo(ClassCard);
