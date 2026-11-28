import { useEffect } from 'react';
import { SITE_NAME } from '../data/classes';

export function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
  }, [title]);
}
