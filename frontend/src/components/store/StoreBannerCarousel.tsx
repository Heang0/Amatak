'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

export default function StoreBannerCarousel({
  images,
  renderSlide,
  wrapperClassName,
  containerClassName,
  imageClassName,
  activeDotColor,
  intervalMs = 5000,
}: {
  images: string[];
  renderSlide?: (image: string, active: boolean) => React.ReactNode;
  wrapperClassName?: string;
  containerClassName: string;
  imageClassName?: string;
  activeDotColor?: string;
  intervalMs?: number;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapper = useRef<HTMLDivElement>(null);
  const slideCount = images.length;

  useEffect(() => {
    if (slideCount < 2) return;

    let timer: number | undefined;
    let visible = true;
    const update = () => {
      window.clearInterval(timer);
      if (visible && !document.hidden) {
        timer = window.setInterval(() => setActiveIndex(i => (i + 1) % slideCount), intervalMs);
      }
    };
    const observer = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    if (wrapper.current && observer) observer.observe(wrapper.current);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', update);
      window.clearInterval(timer);
    };
  }, [slideCount, intervalMs]);

  useEffect(() => {
    if (activeIndex >= slideCount) setActiveIndex(0);
  }, [activeIndex, slideCount]);

  if (slideCount === 0) return null;

  const currentIndex = activeIndex % slideCount;

  return (
    <div ref={wrapper} className={wrapperClassName}>
      <div className={containerClassName}>
        <div
          className="flex h-full w-full transition-transform duration-500 ease-in-out"
          style={{ transform: `translateX(-${currentIndex * 100}%)` }}
        >
          {images.map((image, index) => (
            <div key={index} inert={index !== currentIndex} className="h-full w-full shrink-0">
              {renderSlide ? renderSlide(image, index === currentIndex) : <img
                src={getOptimizedImageUrl(image, 800)}
                alt={`Store promotion banner ${index + 1}`}
                className={imageClassName || 'h-full w-full object-cover object-center'}
                decoding="async"
                loading={index === currentIndex ? 'eager' : 'lazy'}
              />}
            </div>
          ))}
        </div>

        {slideCount > 1 && (
          <>
            <button
              type="button"
              onClick={() => setActiveIndex((index) => (index === 0 ? slideCount - 1 : index - 1))}
              aria-label="Previous banner"
              className="absolute left-4 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200/80 bg-white/90 text-gray-800 transition-colors hover:bg-white dark:border-white/15 dark:bg-[#14171F]/90 dark:text-white md:flex"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((index) => (index === slideCount - 1 ? 0 : index + 1))}
              aria-label="Next banner"
              className="absolute right-4 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200/80 bg-white/90 text-gray-800 transition-colors hover:bg-white dark:border-white/15 dark:bg-[#14171F]/90 dark:text-white md:flex"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>

      {slideCount > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {images.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`Go to banner ${index + 1}`}
              aria-current={currentIndex === index}
              className={`h-2 rounded-full transition-all ${
                currentIndex === index
                  ? `w-6 ${activeDotColor ? '' : 'bg-gray-800 dark:bg-white'}`
                  : 'w-2 bg-gray-300 dark:bg-white/20'
              }`}
              style={currentIndex === index && activeDotColor ? { backgroundColor: activeDotColor } : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
