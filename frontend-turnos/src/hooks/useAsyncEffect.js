import { useEffect, useRef } from 'react';

export function useAsyncEffect(fn, deps) {
  const destroyRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const promise = fn(() => cancelled);
    Promise.resolve(promise).then(cleanup => {
      if (typeof cleanup === 'function') destroyRef.current = cleanup;
    }).catch(() => {});

    return () => {
      cancelled = true;
      if (typeof destroyRef.current === 'function') destroyRef.current();
    };
  }, deps);
}
