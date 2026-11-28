import { memo } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icons';
import type { ClassItem } from '../data/classes';

interface PartListProps {
  item: ClassItem;
  activePartId?: string;
}

function PartList({ item, activePartId }: PartListProps) {
  return (
    <ol className="parts">
      {item.parts.map((part) => {
        const active = part.id === activePartId;
        return (
          <li key={part.id}>
            <Link
              to={`/watch/${item.id}/${part.id}`}
              className={`part${active ? ' is-active' : ''}`}
              aria-current={active ? 'true' : undefined}
            >
              <span className="part__icon">
                <Icon name="play" size={18} />
              </span>
              <span className="part__text">
                <strong>{part.title}</strong>
                {part.duration && <small>{part.duration}</small>}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

export default memo(PartList);
