'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export default function NearViewport({ children, className, id }: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!ref.current || !window.IntersectionObserver) {
      setReady(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setReady(true);
    }, { rootMargin: '400px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <div id={id} ref={ref} className={className}>{ready && children}</div>;
}
