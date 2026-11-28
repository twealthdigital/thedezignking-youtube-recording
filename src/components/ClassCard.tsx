import { memo } from 'react';
import { Link } from 'react-router-dom';
import Thumb from './Thumb';
import Icon from './Icons';
import type { ClassItem } from '../data/classes';

function ClassCard({ item }: { item: ClassItem }) {
  const count = item.parts.length;
  return (
    <Link to={`/class/${item.id}`} className="card">
      <div className="card__media">
        <Thumb src={item.thumbnail} label={item.title} />
        <span className="card__play">
          <Icon name="play" size={22} />
        </span>
      </div>
      <div className="card__body">
        <h3>{item.title}</h3>
        <p>{count} {count === 1 ? 'part' : 'parts'}</p>
      </div>
    </Link>
  );
}

export default memo(ClassCard);
