'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import DiscountBadge from '../../DiscountBadge';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useCartStore } from '@/lib/store/useCartStore';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { Bookmark } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import { getBrandTextProps, getContrastTextColor, appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';

export default function ProductCardFashionEditorial({ product, primaryColor, onAddToCart, isBestSeller = false }: {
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
  const brandText = getBrandTextProps(searchParams?.get('color') || primaryColor);
  const addItem = useCartStore(state => state.addItem);
  const user = useCustomerAuthStore(state => state.customerInfo);
  const setCustomerInfo = useCustomerAuthStore(state => state.setCustomerInfo);

  const isPathRouting = isStorePath(pathname, params.slug);
  const basePath = isPathRouting && params.slug ? `/${params.locale}${storePath(params.slug)}` : `/${params.locale}`;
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
      router.push(`${basePath}/product/${product.slug || product._id}`);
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
      <Link prefetch={false} onPointerEnter={(e) => router.prefetch(e.currentTarget.getAttribute("href")!)} onFocus={(e) => router.prefetch(e.currentTarget.getAttribute("href")!)} href={appendThemeParams(`${basePath}/product/${product.slug || product._id}`, searchParams)} className="relative aspect-square w-full bg-stone-100 dark:bg-stone-900 rounded-none overflow-hidden mb-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getOptimizedImageUrl(product.imageUrl, 600)}
          alt={productTitle}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div className="pointer-events-none absolute top-2 left-2 right-14 lg:right-12 flex flex-col items-start gap-1">
          <DiscountBadge value={product.discountPercentage} km={isKm} />
          {badge && (
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-none uppercase tracking-wider text-white shadow-2xs" style={{ backgroundColor: primaryColor }}>
              {badge.text}
            </span>
          )}
        </div>
      </Link>
      <button
        type="button"
        onClick={handleWishlist}
        style={brandText.style}
        className={`absolute right-2 top-2 grid size-11 lg:size-9 place-items-center bg-white/90 shadow-sm hover:bg-white dark:bg-black/80 dark:hover:bg-black ${brandText.className}`}
        aria-label={isKm ? 'រក្សាទុក' : 'Save'}
        aria-pressed={Boolean(mounted && isFavorite)}
      >
        <Bookmark size={18} strokeWidth={1.5} className={mounted && isFavorite ? 'fill-current' : ''} />
      </button>

      {/* Product Details - Aurum Reference Style */}
      <div className="flex flex-col flex-1 mt-0.5">
          <Link prefetch={false} onPointerEnter={(e) => router.prefetch(e.currentTarget.getAttribute("href")!)} onFocus={(e) => router.prefetch(e.currentTarget.getAttribute("href")!)} href={appendThemeParams(`${basePath}/product/${product.slug || product._id}`, searchParams)} className="min-w-0 mb-0.5">
            <h3 className={`text-gray-900 dark:text-white truncate ${isKhmerTitle ? 'font-normal text-sm leading-tight' : 'font-medium text-sm uppercase tracking-wider'}`}>
              {productTitle}
            </h3>
          </Link>


        <span className={`text-[13px] font-medium mb-3 ${brandText.className}`} style={brandText.style}>
          ${priceDisplay}
        </span>

        {/* Full-width Add to Bag CTA */}
        <button
          onClick={handleAdd}
          disabled={isOutOfStock}
          className="fashion-add-cart w-full mt-auto max-lg:min-h-11 py-2.5 sm:py-3 lg:py-2.5 px-4 border text-[10px] sm:text-[11px] uppercase tracking-wider font-medium transition-colors rounded-none flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ borderColor: primaryColor, color: primaryColor }}
          onMouseEnter={(event) => {
            event.currentTarget.style.backgroundColor = primaryColor;
            event.currentTarget.style.color = getContrastTextColor(primaryColor);
          }}
          onMouseLeave={(event) => {
            event.currentTarget.style.backgroundColor = 'transparent';
            event.currentTarget.style.color = primaryColor;
          }}
        >
          {isOutOfStock ? (isKm ? 'អស់ពីស្តុក' : 'OUT OF STOCK') : 'ADD TO BAG'}
        </button>
      </div>
    </div>
  );
}
