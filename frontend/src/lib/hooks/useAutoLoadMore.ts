import { useEffect, useRef } from 'react';

export function useAutoLoadMore(
  enabled: boolean,
  loading: boolean,
  onLoadMore: () => void | Promise<unknown>,
) {
  const targetRef = useRef<HTMLButtonElement>(null);
  const onLoadMoreRef = useRef(onLoadMore);
  const triggeredRef = useRef(false);

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    if (!enabled) {
      triggeredRef.current = false;
      return;
    }

    const target = targetRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      if (!entry.isIntersecting) {
        triggeredRef.current = false;
        return;
      }
      if (loading || triggeredRef.current) return;

      triggeredRef.current = true;
      void onLoadMoreRef.current();
    }, { rootMargin: '500px 0px' });

    observer.observe(target);
    return () => observer.disconnect();
  }, [enabled, loading]);

  return targetRef;
}
