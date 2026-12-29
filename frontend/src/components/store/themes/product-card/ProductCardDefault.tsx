'use client';

import { prefetchProduct } from '@/lib/productPrefetch';
import { isStorePath, storePath } from '@/lib/storePath';
import DiscountBadge from '../../DiscountBadge';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useCartStore } from '@/lib/store/useCartStore';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';
import { Bookmark, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useParams, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

export default function ProductCardDefault({ product, primaryColor, onAddToCart, isBestSeller = false }: {
  product: any;
  primaryColor: string;
  themeStyle?: string;
  onAddToCart: (product: any) => void;
  isBestSeller?: boolean;
}) {
  const params = useParams<{locale:string;slug:string}>();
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
  const primaryContrast = getContrastTextColor(primaryColor);

  // Detect if the title contains Khmer characters to prevent weird letter spacing
  const isKhmerTitle = /[\u1780-\u17FF]/.test(productTitle);

  // 1. 👗 FASHION EDITORIAL THEME (Minimalist Luxury / Zara & Balenciaga Aesthetic)


  // 2. 🧴 CLEAN SKINCARE & BEAUTY THEME (Clinical & Apothecary Clean Box)

  // 4. ⚡ NEO-BRUTALISM & STREETWEAR (Bold Urban Pop)


  // 5. 🛍️ DEFAULT MODERN RETAIL (Smooth Glassmorphism & Soft Radii)
  return (
    <Link prefetch={false} onPointerEnter={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} onFocus={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} href={`${basePath}/product/${product.slug || product._id}`} className="group flex flex-col bg-white dark:bg-[#1A1C20] rounded-2xl shadow-sm hover:shadow-md transition-all overflow-hidden border border-gray-100 dark:border-white/5 hover:border-gray-200 dark:hover:border-white/10">
      <div className="relative aspect-square w-full bg-gray-50 dark:bg-black/20 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img 
          src={getOptimizedImageUrl(product.imageUrl, 600)}
          alt={productTitle} 
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
          loading="lazy"
        />
        <div className="pointer-events-none absolute top-2 left-2 flex flex-col items-start gap-1">
          <DiscountBadge value={product.discountPercentage} km={isKm} />
          {badge && (
            <span
              className="text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-sm tracking-wide"
              style={{ backgroundColor: primaryColor || '#10B981' }}
            >
              {badge.text}
            </span>
          )}
        </div>

        <button
          onClick={handleWishlist}
          className="absolute top-2 right-2 p-2 bg-white/80 dark:bg-black/50 backdrop-blur-md rounded-full text-gray-500 hover:text-red-500 dark:text-gray-300 dark:hover:text-red-400 transition-all shadow-sm active:scale-95"
          title="Save"
        >
          <Bookmark size={15} strokeWidth={2} className={mounted && isFavorite ? 'fill-red-500 text-red-500' : ''} />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-3.5 sm:p-4">
        <h3 className={`font-bold text-gray-900 dark:text-white line-clamp-1 mb-1 ${isKhmerTitle ? 'text-xs tracking-normal' : 'text-sm'}`}>
          {productTitle}
        </h3>

        <div className="mt-auto pt-2 flex items-center justify-between">
          <span className="text-sm font-black text-gray-900 dark:text-white">
            ${priceDisplay}
          </span>

          <button
            onClick={handleAdd}
            disabled={isOutOfStock}
            className="w-8 h-8 rounded-full flex items-center justify-center transition-colors active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ backgroundColor: primaryColor || '#10B981', color: primaryContrast }}
            title={isOutOfStock ? (isKm ? 'អស់ពីស្តុក' : 'Out of Stock') : 'Add to cart'}
          >
            <ShoppingBag size={14} />
          </button>
        </div>
      </div>
    </Link>
  );
}
