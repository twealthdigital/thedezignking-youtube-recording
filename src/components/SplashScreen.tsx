import { useEffect, useState } from 'react';
import Logo from './Logo';
import { SITE_NAME } from '../data/classes';

interface SplashScreenProps {
  onDone: () => void;
}

/**
 * 1. logo drops in from above and bounces
 * 2. it slides right while the name slides in from the left
 * 3. the whole screen lifts away to reveal the home page
 */
export default function SplashScreen({ onDone }: SplashScreenProps) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t1 = window.setTimeout(() => setLeaving(true), reduce ? 400 : 3000);
    const t2 = window.setTimeout(onDone, reduce ? 700 : 3550);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [onDone]);

  return (
    <div className={`splash${leaving ? ' splash--leaving' : ''}`} role="status" aria-label="Loading">
      <div className="splash__row">
        <div className="splash__name">
          <span>{SITE_NAME}</span>
        </div>
        <div className="splash__logo">
          <Logo size={72} />
        </div>
      </div>
    </div>
  );
}
