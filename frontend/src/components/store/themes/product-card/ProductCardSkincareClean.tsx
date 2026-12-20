'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import DiscountBadge from '../../DiscountBadge';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useCartStore } from '@/lib/store/useCartStore';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { Bookmark, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useParams, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

export default function ProductCardSkincareClean({ product, onAddToCart, isBestSeller = false }: {
  product: any;
  primaryColor: string;
  themeStyle?: string;
  onAddToCart: (product: any) => void;
  isBestSeller?: boolean;
}) {
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();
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

  // 1. 👗 FASHION EDITORIAL THEME (Minimalist Luxury / Zara & Balenciaga Aesthetic)


  // 2. 🧴 CLEAN SKINCARE & BEAUTY THEME (Clinical & Apothecary Clean Box)
  return (
    <Link prefetch={false} href={`${basePath}/product/${product.slug || product._id}`} className="group flex flex-col p-3 rounded-none bg-white dark:bg-[#131518] border border-stone-200 dark:border-white/[0.08] hover:border-stone-800 dark:hover:border-white transition-all shadow-2xs">
      {/* Clinical Clean Product Frame */}
      <div className="relative aspect-square w-full bg-[#F8F6F2] dark:bg-[#1A1C20] rounded-none mb-3 overflow-hidden border border-stone-200/60 dark:border-white/[0.04]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getOptimizedImageUrl(product.imageUrl, 150)}
          alt={productTitle}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 rounded-none"
          loading="lazy"
        />
        <div className="pointer-events-none absolute top-2 left-2 flex flex-col items-start gap-1">
          <DiscountBadge value={product.discountPercentage} km={isKm} />
          {badge && (
            <span className="text-[8px] font-bold tracking-widest px-2 py-0.5 rounded-none bg-stone-900 text-white dark:bg-white dark:text-black uppercase shadow-2xs">
              {badge.text}
            </span>
          )}
        </div>

        <button
          onClick={handleWishlist}
          className="absolute top-2 right-2 p-1.5 rounded-none bg-white/95 dark:bg-black/80 backdrop-blur-xs text-stone-700 dark:text-stone-300 hover:scale-110 active:scale-95 transition-all shadow-2xs border border-stone-200/60 dark:border-white/10"
          title="Save"
        >
          <Bookmark size={13} className={mounted && isFavorite ? 'fill-stone-900 text-stone-900 dark:fill-white dark:text-white' : 'text-stone-400'} />
        </button>
      </div>

      {/* Product Details */}
      <div className="flex flex-col flex-1 px-0.5">
        <p className="text-[10px] text-stone-400 dark:text-stone-500 font-mono uppercase tracking-wider mb-0.5 truncate">
          {typeof product.category === 'object' && product.category?.name ? product.category.name : 'FORMULA'}
        </p>

        <h3 className={`text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 line-clamp-1 mb-2 ${isKm ? 'tracking-normal' : 'tracking-tight'}`}>
          {productTitle}
        </h3>

        <div className="mt-auto pt-2 flex items-center justify-between border-t border-stone-100 dark:border-white/[0.06]">
          <span className="text-xs sm:text-sm font-black text-stone-900 dark:text-white font-mono">
            ${priceDisplay}
          </span>

          {/* Quick Add Button */}
          <button
            onClick={handleAdd}
            disabled={isOutOfStock}
            className="w-7 h-7 rounded-none bg-stone-900 hover:bg-black dark:bg-white dark:hover:bg-stone-200 text-white dark:text-black flex items-center justify-center transition-all active:scale-95 shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
            title={isOutOfStock ? (isKm ? 'អស់ពីស្តុក' : 'Out of Stock') : 'Add to bag'}
          >
            <ShoppingBag size={13} />
          </button>
        </div>
      </div>
    </Link>
  );
}
