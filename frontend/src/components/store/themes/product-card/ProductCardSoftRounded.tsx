'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import DiscountBadge from '../../DiscountBadge';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useCartStore } from '@/lib/store/useCartStore';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { Heart, Plus, Minus } from 'lucide-react';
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
  const basePath = isPathRouting && params.slug ? `/${params.locale}${storePath(params.slug)}` : `/${params.locale}`;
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
    <div className="group flex flex-col">
      {/* Image Box with Rounded Corners (18px), Subtle Border, Zero Drop-Shadow Clutter */}
      <Link
        href={productHref}
        className="relative aspect-square w-full rounded-[18px] bg-gray-50/80 dark:bg-white/[0.04] border border-gray-200/80 dark:border-white/10 overflow-hidden mb-2.5"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getOptimizedImageUrl(product.imageUrl, 600)}
          alt={productTitle}
          className="w-full h-full object-cover rounded-xl group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        <div className="pointer-events-none absolute top-2 left-2 flex flex-col items-start gap-1">
          <DiscountBadge value={product.discountPercentage} km={isKm} rounded />
          {stockBadge && (
            <span
              className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold leading-tight ${stockBadge.cls}`}
            >
              {stockBadge.label}
            </span>
          )}
        </div>

        {/* Top-Right: Circular Heart Wishlist Icon */}
        <button
          type="button"
          onClick={handleWishlist}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white dark:bg-[#14171F] border border-gray-200/90 dark:border-white/15 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:border-gray-300 transition-colors"
          aria-label="Toggle wishlist"
        >
          <Heart
            size={15}
            strokeWidth={2}
            style={{ color: accentColor, fill: mounted && isFavorite ? accentColor : 'none' }}
          />
        </button>

        {/* Bottom-Right: Floating Plus / Quantity Stepper */}
        <div className="absolute bottom-2.5 right-2.5" onClick={(e) => e.preventDefault()}>
          {inCartQty > 0 ? (
            <div className="flex items-center gap-1 h-9 px-1.5 rounded-full bg-white dark:bg-[#14171F] border border-gray-200 dark:border-white/15">
              <button
                type="button"
                onClick={handleDecrement}
                className="w-6 h-6 rounded-full flex items-center justify-center text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10"
                aria-label="Decrease quantity"
              >
                <Minus size={13} strokeWidth={2.5} />
              </button>
              <span className="min-w-[18px] text-center text-xs font-bold text-gray-900 dark:text-white">
                {inCartQty}
              </span>
              <button
                type="button"
                onClick={handleAdd}
                disabled={inCartQty >= stock}
                className="w-6 h-6 rounded-full flex items-center justify-center disabled:opacity-40"
                style={{ backgroundColor: accentColor, color: contrastText }}
                aria-label="Increase quantity"
              >
                <Plus size={13} strokeWidth={2.5} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              disabled={isOutOfStock}
              className="w-9 h-9 rounded-full flex items-center justify-center transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed"
              style={{ backgroundColor: accentColor, color: contrastText }}
              aria-label="Add to bag"
            >
              <Plus size={18} strokeWidth={2.5} />
            </button>
          )}
        </div>
      </Link>

      {/* Clean Left-Aligned Title & Price Below Card */}
      <Link prefetch={false} href={productHref} className="px-0.5 space-y-0.5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white line-clamp-1">
          {productTitle}
        </h3>
        <p className={`text-sm font-bold ${brandText.className}`} style={brandText.style}>
          ${priceDisplay}
        </p>
      </Link>
    </div>
  );
}
