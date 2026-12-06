import { useCallback, useEffect, useState } from 'react';
import { RouteName, RouteState } from '../types/connectly';

const VALID_ROUTES: RouteName[] = [
  'feed',
  'explore',
  'notifications',
  'profile',
  'edit-profile',
  'settings',
  'login',
  'register',
];

function parseLocation(): RouteState {
  // Support legacy hash deep-links gracefully, otherwise parse pathname (history mode)
  const hashRaw = window.location.hash.replace(/^#\/?/, '').trim();
  const pathRaw = window.location.pathname.replace(/^\/+/, '').trim();
  const raw = hashRaw || pathRaw;
  if (!raw) return { name: 'feed' };

  const [segment, ...rest] = raw.split('/');
  const paramRaw = rest.join('/');
  const decodedParam = paramRaw ? decodeURIComponent(paramRaw) : undefined;

  if (segment === 'search') {
    return { name: 'explore', param: decodedParam };
  }

  if (VALID_ROUTES.includes(segment as RouteName)) {
    return { name: segment as RouteName, param: decodedParam };
  }
  return { name: 'feed' };
}

export function useRouter() {
  const [route, setRoute] = useState<RouteState>(() => parseLocation());

  useEffect(() => {
    const sync = () => setRoute(parseLocation());
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  const navigate = useCallback((name: RouteName, param?: string) => {
    const normalizedName: RouteName = name === 'search' ? 'explore' : name;
    const targetPath =
      normalizedName === 'feed' && !param
        ? '/'
        : param
        ? `/${normalizedName}/${encodeURIComponent(param)}`
        : `/${normalizedName}`;

    if (window.location.pathname !== targetPath || window.location.hash) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute({ name: normalizedName, param });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return { route, navigate };
}
