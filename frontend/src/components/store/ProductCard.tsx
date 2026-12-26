'use client';

import { rememberProduct } from '@/lib/productPreview';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import ProductCardNeoBrutalism from './themes/product-card/ProductCardNeoBrutalism';
import ProductCardSkincareClean from './themes/product-card/ProductCardSkincareClean';
import ProductCardDefault from './themes/product-card/ProductCardDefault';
import ProductCardFashionEditorial from './themes/product-card/ProductCardFashionEditorial';
import ProductCardTechMinimal from './themes/product-card/ProductCardTechMinimal';
import ProductCardSoftRounded from './themes/product-card/ProductCardSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';
import { getDiscountedPrice } from '@/lib/productPricing';

const preloadedThemes = new Set<string>();
const prefetchedProductRoutes = new Map<string, number>();
const PRODUCT_PREFETCH_LIMIT = 4;
const PRODUCT_PREFETCH_WINDOW = 60000;

function avoidSpeculation() {
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  return connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType ?? '');
}

function reserveProductPrefetch(href: string) {
  const now = Date.now();

  for (const [key, time] of prefetchedProductRoutes) {
    if (now - time >= PRODUCT_PREFETCH_WINDOW) {
      prefetchedProductRoutes.delete(key);
    }
  }

  if (prefetchedProductRoutes.has(href)) return false;
  if (prefetchedProductRoutes.size >= PRODUCT_PREFETCH_LIMIT) return false;

  prefetchedProductRoutes.set(href, now);
  return true;
}

function preloadDetailTheme(theme: string) {
  if (preloadedThemes.has(theme)) return;
  preloadedThemes.add(theme);

  const load = () => {
    switch (theme) {
      case 'soft-rounded':
        return import('./themes/product-detail/ProductDetailSoftRounded');
      case 'neo-brutalism':
        return import('./themes/product-detail/ProductDetailNeoBrutalism');
      case 'skincare-clean':
        return import('./themes/product-detail/ProductDetailSkincare');
      case 'default':
        return import('./themes/product-detail/ProductDetailDefault');
      case 'tech-minimal':
        return import('./themes/product-detail/ProductDetailTech');
      default:
        return import('./themes/product-detail/ProductDetailFashion');
    }
  };

  void load().catch(() => preloadedThemes.delete(theme));
}

export default function ProductCard(props: any) {
  const params = useParams();
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const card = cardRef.current;
    if (avoidSpeculation()) return;
    if (!card || typeof IntersectionObserver === 'undefined') return;

    let timer: number | undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }

      if (!entry.isIntersecting) return;

      timer = window.setTimeout(() => {
        const link = card.querySelector<HTMLAnchorElement>(
          'a[href*="/product/"]'
        );

        const href = link?.getAttribute('href');

        if (href && href.startsWith('/') &&
            !href.startsWith('//') &&
            reserveProductPrefetch(href)) {
          router.prefetch(href);
        }

        observer.disconnect();
      }, 250);
    }, { threshold: 0.25 });

    observer.observe(card);

    return () => {
      observer.disconnect();
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [router, props.product?._id, props.product?.slug, props.themeStyle]);
  const slug = typeof params?.slug === 'string' ? params.slug : undefined;
  const themeStyle = useResolvedThemeStyle(slug, props.themeStyle);
  useEffect(() => {
    if (avoidSpeculation()) return;
    const timer = window.setTimeout(() => {
      preloadDetailTheme(themeStyle);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [themeStyle]);
  const discountPercentage = Math.min(100, Math.max(0, Number(props.product?.discountPercentage) || 0));
  const originalPrice = Number(props.product?.price ?? 0);
  const cardProps = discountPercentage > 0
    ? {
        ...props,
        product: {
          ...props.product,
          originalPrice,
          price: getDiscountedPrice(originalPrice, discountPercentage),
        },
      }
    : props;

  const card = (() => {
    switch (themeStyle) {
      case 'soft-rounded':
        return <ProductCardSoftRounded {...cardProps} />;
      case 'neo-brutalism':
        return <ProductCardNeoBrutalism {...cardProps} />;
      case 'skincare-clean':
        return <ProductCardSkincareClean {...cardProps} />;
      case 'default':
        return <ProductCardDefault {...cardProps} />;
      case 'tech-minimal':
        return <ProductCardTechMinimal {...cardProps} />;
      case 'fashion-editorial':
      default:
        return <ProductCardFashionEditorial {...cardProps} />;
    }
  })();

  return <div ref={cardRef}
    onClickCapture={event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element) || event.target.closest('button')) return;
      const link = event.target.closest<HTMLAnchorElement>('a[href*="/product/"]');
      if (!link || !slug || typeof params?.locale !== 'string') return;
      rememberProduct(slug, params.locale, link, cardProps.product);
      preloadDetailTheme(themeStyle);
      if (['skincare-clean', 'soft-rounded', 'fashion-editorial'].includes(themeStyle)
          && cardProps.product.imageUrl && !avoidSpeculation()) {
        // Start the exact gallery asset while the route is still in flight.
        const image = new Image();
        image.src = getOptimizedImageUrl(cardProps.product.imageUrl, 800);
      }
    }}
    className="relative min-w-0 [container-type:inline-size]">{card}</div>;
}
