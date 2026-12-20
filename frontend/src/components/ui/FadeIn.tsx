'use client';

import { useEffect, useRef } from 'react';

export function FadeIn({ children, delay = 0, className = '', zoom = false }: { children: React.ReactNode, delay?: number, className?: string, zoom?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    // Keep server-rendered content visible before hydration, especially the headline.
    if (!node || !node.animate || !window.IntersectionObserver ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        node.getBoundingClientRect().top < window.innerHeight) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      node.animate([
        { opacity: 0, transform: zoom ? 'translateY(20px) scale(.95)' : 'translateY(20px)' },
        { opacity: 1, transform: 'none' },
      ], { duration: 400, delay: delay * 1000, easing: 'ease-out', fill: 'backwards' });
    }, { rootMargin: '80px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [delay, zoom]);

  return <div ref={ref} className={className}>{children}</div>;
}
