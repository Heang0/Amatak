'use client';

import { prefetchProduct } from '@/lib/productPrefetch';
import { isStorePath, storePath } from '@/lib/storePath';
import DiscountBadge from '../../DiscountBadge';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useCartStore } from '@/lib/store/useCartStore';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { Heart, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import { appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';

export default function ProductCardFashionEditorial({ product, onAddToCart, isBestSeller = false }: {
  product: any;
  primaryColor: string;
  themeStyle?: string;
  onAddToCart: (product: any) => void;
  isBestSeller?: boolean;
}) {
  const params = useParams<{locale:string;slug:string}>();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const addItem = useCartStore(state => state.addItem);
  const user = useCustomerAuthStore(state => state.customerInfo);
  const setCustomerInfo = useCustomerAuthStore(state => state.setCustomerInfo);

  const isPathRouting = isStorePath(pathname, params.slug);
  const localePrefix = params.locale === 'km' ? '' : `/${params.locale}`;
  const basePath = isPathRouting && params.slug ? localePrefix + storePath(params.slug) : localePrefix;
  const isKm = params?.locale === 'km';
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const addFavorite = useFavoritesStore(state => state.addFavorite);
  const removeFavorite = useFavoritesStore(state => state.removeFavorite);
  const isLocalFavorite = useFavoritesStore(state => Boolean(product?._id && state.isFavorite(product._id)));

  if (!product?._id) return null;

  const isFavorite = user?.favorites?.some(f =>
    typeof f === 'string' ? f === product._id : f?._id === product._id
  ) || isLocalFavorite;

  const isOutOfStock = (product.stock ?? 0) <= 0;

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isOutOfStock) return;

    if (product.variants && product.variants.length > 0) {
      router.push(appendThemeParams(`${basePath}/product/${product.slug || product._id}`, searchParams));
      return;
    }

    const added = addItem({
      productId: product._id,
      title: product.title || '',
      titleKm: product.titleKm,
      price: product.price ?? 0,
      quantity: 1,
      stock: product.stock,
      imageUrl: product.imageUrl,
    });
    if (!added) {
      alert(isKm ? `អស់កំណត់ស្តុកហើយ (មានតែ ${product.stock})` : `Only ${product.stock} available in stock.`);
      return;
    }
    if (onAddToCart) onAddToCart(product);
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isFavorite) {
      removeFavorite(product._id);
    } else {
      addFavorite(product._id);
    }

    if (user?.token) {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/favorites/${product._id}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`
          }
        });

        if (res.ok) {
          const data = await res.json();
          setCustomerInfo({
            ...user,
            favorites: Array.isArray(data) ? data : data.favorites
          });
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  // Real inventory / status badge helper
  const getProductBadge = () => {
    if (product.stock === 0) {
      return { text: params.locale === 'km' ? 'អស់ពីស្តុក' : 'Out of Stock', bg: 'bg-red-500 text-white' };
    }
    if (product.stock !== undefined && product.stock > 0 && product.stock <= 3) {
      return { text: params.locale === 'km' ? `នៅសល់ ${product.stock}` : `Only ${product.stock} left`, bg: 'bg-amber-500 text-white' };
    }
    if (isBestSeller || product.isBestSeller) {
      return { text: params.locale === 'km' ? 'ពេញនិយម' : 'Popular', bg: 'bg-black text-white dark:bg-white dark:text-black' };
    }
    return null;
  };

  const badge = getProductBadge();
  const productTitle = params.locale === 'km' && product.titleKm ? product.titleKm : (product.title || 'Product');
  const priceDisplay = Number(product.price ?? 0).toFixed(2);

  // Detect if the title contains Khmer characters to prevent weird letter spacing
  const isKhmerTitle = /[\u1780-\u17FF]/.test(productTitle);

  // 1. 👗 FASHION EDITORIAL THEME (Minimalist Luxury / Zara & Balenciaga Aesthetic)
  return (
    <div className="group relative flex min-w-0 flex-col">
      {/* Square Image (Sharp Corners) */}
      <Link prefetch={false} onPointerEnter={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} onFocus={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} href={appendThemeParams(`${basePath}/product/${product.slug || product._id}`, searchParams)} className="relative aspect-[3/4] w-full bg-stone-100 dark:bg-stone-900 rounded-none overflow-hidden mb-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getOptimizedImageUrl(product.imageUrl, 600, 'portrait')}
          alt={productTitle}
          className="w-full h-full object-contain"
          loading="lazy"
        />
        <div className="pointer-events-none absolute top-2 left-2 right-14 lg:right-12 flex flex-col items-start gap-1">
          <DiscountBadge value={product.discountPercentage} km={isKm} />
          {badge && (
            <span className="fashion-badge text-[10px] font-medium px-2 py-1 rounded-none">
              {badge.text}
            </span>
          )}
        </div>
      </Link>
      <button
        type="button"
        onClick={handleWishlist}
        className={`absolute right-2 top-2 grid size-11 lg:size-9 place-items-center bg-white/80 hover:bg-white dark:bg-black/60 dark:hover:bg-black text-neutral-900 dark:text-white ${mounted && isFavorite ? 'fashion-accent-text' : ''}`}
        aria-label={isKm ? 'រក្សាទុក' : 'Save'}
        aria-pressed={Boolean(mounted && isFavorite)}
      >
        <Heart size={18} strokeWidth={1.5} className={mounted && isFavorite ? 'fill-current' : ''} />
      </button>

      {/* Minimal fashion product information */}
      <div className="flex items-start justify-between gap-1 min-w-0">
        <div className="flex-1 min-w-0">
          <Link
            prefetch={false}
            href={appendThemeParams(`${basePath}/product/${product.slug || product._id}`, searchParams)}
            className="block min-w-0"
          >
            <h3
              title={productTitle}
              className={`fashion-product-name truncate text-xs font-normal text-neutral-900 dark:text-white ${isKhmerTitle ? 'leading-relaxed' : 'leading-5'}`}
            >
              {productTitle}
            </h3>
          </Link>

          <p className="mt-1 text-[13px] font-normal text-neutral-700 dark:text-neutral-300">
            ${priceDisplay}
          </p>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={isOutOfStock}
          aria-label={isOutOfStock ? (isKm ? 'អស់ពីស្តុក' : 'Out of stock') : (isKm ? 'ដាក់ក្នុងកន្ត្រក' : 'Add to bag')}
          className="shrink-0 grid size-11 place-items-center text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ShoppingBag size={18} strokeWidth={1.4} />
        </button>
      </div>
    </div>
  );
}
