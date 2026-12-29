'use client';

import { prefetchProduct } from '@/lib/productPrefetch';
import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useCartStore } from '@/lib/store/useCartStore';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { Heart, ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { appendThemeParams, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';
import { useSearchParams, usePathname, useParams, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

export default function ProductCardSkincareClean({ product, primaryColor, onAddToCart, isBestSeller = false }: {
  product: any;
  primaryColor: string;
  themeStyle?: string;
  onAddToCart: (product: any) => void;
  isBestSeller?: boolean;
}) {
  const params = useParams<{locale:string;slug:string}>();
  const query = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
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
      router.push(appendThemeParams(`${basePath}/product/${product.slug || product._id}`, query));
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


  const productTitle = isKm && product.titleKm ? product.titleKm : product.title;
  const price = Number(product.price ?? 0).toFixed(2);
  const discount = Math.min(100, Number(product.discountPercentage));

  const badge = isOutOfStock ? (isKm ? 'អស់ពីស្តុក' : 'Sold out')
    : isBestSeller || product.isBestSeller ? (isKm ? 'លក់ដាច់' : 'Best Seller')
    : product.stock <= 3 ? (isKm ? 'នៅសល់ ' + product.stock : 'Only ' + product.stock + ' left') : null;
  const href = appendThemeParams(basePath + '/product/' + (product.slug || product._id), query);
  const contrastColor = getContrastTextColor(primaryColor);
  return (
    <article className="skin-product group min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#13161F]">
      <div className="relative aspect-square overflow-hidden bg-stone-100 dark:bg-stone-900">
        <Link prefetch={false} onPointerEnter={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} onFocus={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} href={href} className="block size-full">
          <img src={getOptimizedImageUrl(product.imageUrl, 600)} alt={productTitle} loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
        </Link>
        {badge && <span className="absolute left-2 top-2 max-w-[calc(100%-5.25rem)] truncate rounded-md px-1.5 py-0.5 text-[9px] font-bold leading-4 sm:px-2 sm:py-1 sm:text-[10px]" style={{ backgroundColor: primaryColor, color: contrastColor }}>{badge}</span>}
        {discount > 0 && <span className="absolute right-2 top-2 rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-4 sm:px-2 sm:py-1 sm:text-xs" style={{ backgroundColor: primaryColor, color: contrastColor }}>-{discount}%</span>}
        <button type="button" onClick={handleWishlist} aria-pressed={Boolean(mounted && isFavorite)}
          aria-label={isKm ? 'ចំណូលចិត្ត' : 'Wishlist'}
          className="absolute right-2 bottom-2 flex size-11 items-end justify-end !bg-transparent p-0 transition-colors active:scale-95 lg:size-8">
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-md border border-white/70 bg-white/95 shadow-sm backdrop-blur-sm dark:bg-black/80">
            <Heart size={14} style={{ color: primaryColor }} className={`${mounted && isFavorite ? 'fill-current' : ''} lg:size-[17px]`} />
          </span>
        </button>
      </div>
      <div className="flex flex-1 flex-col p-3">
        <h3 title={productTitle} className="mb-2 truncate text-sm font-semibold leading-5 text-gray-900 dark:text-white">
          <Link prefetch={false} onPointerEnter={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} onFocus={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} href={href}>{productTitle}</Link>
        </h3>
        <div className="mb-3 flex min-w-0 flex-wrap items-baseline gap-x-1.5">
          <strong className="text-base font-bold" style={{ color: primaryColor }}>${price}</strong>
          {product.originalPrice > product.price && <del className="text-xs line-through opacity-60">${Number(product.originalPrice).toFixed(2)}</del>}
        </div>
        <button type="button" onClick={handleAdd} disabled={isOutOfStock}
          className="skin-add-cart mt-auto flex min-h-10 w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold uppercase tracking-wide transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: primaryColor, color: contrastColor }}>
          <ShoppingCart size={16} />
          {isOutOfStock ? (isKm ? 'អស់ពីស្តុក' : 'Out of stock') : (isKm ? 'បន្ថែមទៅកន្ត្រក' : 'Add to cart')}
        </button>
      </div>
    </article>
  );
}
