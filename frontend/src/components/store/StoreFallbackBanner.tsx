import Link from 'next/link';
import StoreBannerCarousel from './StoreBannerCarousel';
import { ArrowRight } from 'lucide-react';
import { getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

type Props = {
  name?: string;
  products: { imageUrl?: string }[];
  href: string;
  isKm: boolean;
  color: string;
  className?: string;
};

export default function StoreFallbackBanner({ name, products, href, isKm, color, className = '' }: Props) {
  const photos = [...new Set(products.map(p => p.imageUrl).filter((url): url is string => !!url))].slice(0, 3);
  const arrivals = isKm ? 'ផលិតផលនាំចូលថ្មីៗ' : 'New arrivals';
  return (
    <StoreBannerCarousel deferPhotos key={JSON.stringify(photos)} images={photos.length ? photos : ['']} activeDotColor={color}
      containerClassName={`relative overflow-hidden aspect-[2/1] md:aspect-[3/1] ${className}`}
      renderSlide={(image, active, loadPhoto) => (
    <Link href={href}
      className={`grid w-full h-full grid-rows-[100%] items-center overflow-hidden ${image ? 'grid-cols-2' : 'grid-cols-1 text-center'}`}
      style={{ background: `linear-gradient(110deg, color-mix(in srgb, ${color} 6%, var(--background)), var(--background))` }}>
      <div className="min-w-0 px-4 md:pl-20">
        <h1 className="line-clamp-2 break-words text-xl font-bold md:text-4xl">{name || arrivals}</h1>
        <span className="mt-4 inline-flex items-center gap-2 border-b pb-1 text-sm">
          {isKm ? 'ផលិតផលទាំងអស់' : 'All products'} <ArrowRight size={16} />
        </span>
      </div>
      {image && (
        <div className="relative h-full">
          {loadPhoto && <img className="h-full w-full object-cover" src={getOptimizedImageUrl(image, 800)} alt="" loading="eager" fetchPriority={active ? 'high' : 'low'} />}
          <span className="absolute bottom-3 right-3 max-w-[90%] rounded-md px-2 py-1 text-xs font-semibold sm:text-sm"
            style={{ backgroundColor: color, color: getContrastTextColor(color) }}>{arrivals}</span>
        </div>
      )}
    </Link>
      )} />
  );
}
