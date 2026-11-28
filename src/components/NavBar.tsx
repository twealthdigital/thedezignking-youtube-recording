import { memo } from 'react';
import { NavLink } from 'react-router-dom';
import Icon, { type IconName } from './Icons';
import Logo from './Logo';
import { CHANNEL_URL, classes } from '../data/classes';

interface Item {
  label: string;
  icon: IconName;
  to?: string;
  href?: string;
  end?: boolean;
}

const latest = classes[classes.length - 1];

const items: Item[] = [
  { label: 'Home', icon: 'home', to: '/', end: true },
  ...(latest ? [{ label: 'Latest', icon: 'latest' as const, to: `/class/${latest.id}` }] : []),
  { label: 'Channel', icon: 'youtube', href: CHANNEL_URL },
];

function NavBar() {
  return (
    <nav className="nav" aria-label="Main">
      <NavLink to="/" className="nav__logo" aria-label="Thedezignking home">
        <Logo size={44} />
      </NavLink>

      <ul className="nav__list">
        {items.map((item) => (
          <li key={item.label}>
            {item.to ? (
              <NavLink to={item.to} end={item.end} className={({ isActive }) => `nav__item${isActive ? ' is-active' : ''}`}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            ) : (
              <a className="nav__item" href={item.href} target="_blank" rel="noopener noreferrer">
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default memo(NavBar);
