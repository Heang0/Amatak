'use client';

import { prefetchProduct } from '@/lib/productPrefetch';
import { isStorePath, storePath } from '@/lib/storePath';
import DiscountBadge from '../../DiscountBadge';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useCartStore } from '@/lib/store/useCartStore';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { Heart, Plus, Minus, ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import { appendThemeParams, getBrandTextProps, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';

export default function ProductCardSoftRounded({
  product,
  primaryColor,
  onAddToCart,
}: {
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
  const items = useCartStore((state) => state.items);
  const addItem = useCartStore((state) => state.addItem);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const user = useCustomerAuthStore((state) => state.customerInfo);
  const setCustomerInfo = useCustomerAuthStore((state) => state.setCustomerInfo);

  const isPathRouting = isStorePath(pathname, params.slug);
  const localePrefix = params.locale === 'km' ? '' : `/${params.locale}`;
  const basePath = isPathRouting && params.slug ? localePrefix + storePath(params.slug) : localePrefix;
  const isKm = params?.locale === 'km';
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const addFavorite = useFavoritesStore((state) => state.addFavorite);
  const removeFavorite = useFavoritesStore((state) => state.removeFavorite);
  const isLocalFavorite = useFavoritesStore((state) => Boolean(product?._id && state.isFavorite(product._id)));

  if (!product?._id) return null;

  const isFavorite =
    user?.favorites?.some((f) => (typeof f === 'string' ? f === product._id : f?._id === product._id)) ||
    isLocalFavorite;

  const stock = Number(product.stock ?? 0);
  const isOutOfStock = stock <= 0;
  const hasVariants = Array.isArray(product.variants) && product.variants.length > 0;
  const accentColor = searchParams?.get('color') || primaryColor || '#111111';
  const brandText = getBrandTextProps(accentColor);
  const contrastText = getContrastTextColor(accentColor);
  const productHref = appendThemeParams(`${basePath}/product/${product.slug || product._id}`, searchParams);

  const cartItem = !hasVariants
    ? items.find((i) => i.productId === product._id && (!i.selectedVariants || Object.keys(i.selectedVariants).length === 0))
    : undefined;
  const inCartQty = mounted && cartItem ? cartItem.quantity : 0;

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isOutOfStock) return;
    if (hasVariants) {
      router.push(productHref);
      return;
    }

    const added = addItem({
      productId: product._id,
      title: product.title || '',
      titleKm: product.titleKm,
      price: product.price ?? 0,
      quantity: 1,
      stock,
      imageUrl: product.imageUrl,
    });
    if (!added) {
      alert(isKm ? `អស់កំណត់ស្តុកហើយ (មានតែ ${stock})` : `Only ${stock} available in stock.`);
      return;
    }
    if (onAddToCart) onAddToCart(product);
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!cartItem) return;
    if (cartItem.quantity <= 1) {
      removeItem(cartItem.cartItemId);
    } else {
      updateQuantity(cartItem.cartItemId, cartItem.quantity - 1);
    }
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isFavorite) removeFavorite(product._id);
    else addFavorite(product._id);

    if (user?.token) {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/favorites/${product._id}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
        });
        if (res.ok) {
          const data = await res.json();
          setCustomerInfo({
            ...user,
            favorites: Array.isArray(data) ? data : data.favorites,
          });
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  const stockBadge = isOutOfStock
    ? {
        label: isKm ? 'អស់ស្តុក' : 'Out of Stock',
        cls: 'bg-rose-50 text-rose-600 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
      }
    : stock <= 3
    ? {
        label: isKm ? `នៅសល់ ${stock}` : `Only ${stock} left`,
        cls: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
      }
    : null;

  const productTitle = isKm && product.titleKm ? product.titleKm : product.title || 'Product';
  const priceDisplay = Number(product.price ?? 0).toFixed(2);

  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-[0_3px_14px_rgba(15,23,42,0.055)] transition-shadow hover:shadow-md dark:border-white/10 dark:bg-[#14171F]">
      <Link
        prefetch={false} onPointerEnter={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} onFocus={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)}
        href={productHref}
        className="relative block shrink-0 aspect-square w-full bg-gray-50/80 dark:bg-white/[0.04] overflow-hidden"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getOptimizedImageUrl(product.imageUrl, 600)}
          alt={productTitle}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        <div className="pointer-events-none absolute top-2 left-2 right-12 flex flex-col items-start gap-1">
          <DiscountBadge value={product.discountPercentage} km={isKm} rounded />
          {stockBadge && (
            <span
              className={`max-w-full px-1.5 py-0.5 rounded-xl border text-[10px] font-semibold leading-4 ${stockBadge.cls}`}
            >
              {stockBadge.label}
            </span>
          )}
        </div>

      </Link>
      <div className="absolute right-0 top-0">
        {/* Top-Right: Circular Heart Wishlist Icon */}
        <button
          type="button"
          onClick={handleWishlist}
          className="m-1.5 size-10 shadow-sm rounded-full bg-white dark:bg-[#14171F] border border-gray-200/90 dark:border-white/15 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:border-gray-300 transition-colors"
          aria-pressed={Boolean(mounted && isFavorite)} aria-label={isKm ? "ចំណូលចិត្ត" : "Wishlist"}
        >
          <Heart
            size={18}
            strokeWidth={2}
            style={{ color: accentColor, fill: mounted && isFavorite ? accentColor : 'none' }}
          />
        </button>

      </div>

      <div className="flex flex-1 flex-col p-2.5 sm:p-3.5">
        <Link prefetch={false} onPointerEnter={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} onFocus={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} href={productHref} className="mb-3">
          <h3 className="line-clamp-2 min-h-[3.25em] break-words text-[13px] sm:text-sm font-semibold leading-relaxed text-gray-900 dark:text-white">
            {productTitle}
          </h3>
          <p className={`mt-1 break-all tabular-nums text-base sm:text-lg font-extrabold ${brandText.className}`} style={brandText.style}>
            ${priceDisplay}
          </p>
        </Link>

        {inCartQty > 0 ? (
          <div className="mt-auto flex h-11 items-center justify-between overflow-hidden rounded-full border border-gray-200 dark:border-white/15">
            <button
              type="button"
              onClick={handleDecrement}
              className="w-10 h-10 rounded-full flex items-center justify-center text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10"
              aria-label="Decrease quantity"
            >
              <Minus size={14} strokeWidth={2.5} />
            </button>
            <span className="min-w-[24px] text-center text-sm font-bold text-gray-900 dark:text-white">
              {inCartQty}
            </span>
            <button
              type="button"
              onClick={handleAdd}
              disabled={inCartQty >= stock}
              className="w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40"
              style={{ backgroundColor: accentColor, color: contrastText }}
              aria-label="Increase quantity"
            >
              <Plus size={14} strokeWidth={2.5} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleAdd}
            disabled={isOutOfStock}
            className="soft-add-cart mt-auto min-h-11 rounded-full flex items-center justify-center gap-1.5 px-1.5 active:scale-[0.98] text-xs font-bold leading-5 transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed"
            style={{ backgroundColor: accentColor, color: contrastText }}
          >
            <ShoppingCart size={16} strokeWidth={2.5} />
            {isOutOfStock ? (isKm ? 'អស់ស្តុក' : 'Sold out') : (isKm ? 'ដាក់ក្នុងកន្ត្រក' : 'Add to bag')}
          </button>
        )}
      </div>
    </article>
  );
}
