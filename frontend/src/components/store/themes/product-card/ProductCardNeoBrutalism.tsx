'use client';

import { prefetchProduct } from '@/lib/productPrefetch';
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

export default function ProductCardNeoBrutalism({ product, onAddToCart, isBestSeller = false }: {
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

  // Detect if the title contains Khmer characters to prevent weird letter spacing

  // 1. 👗 FASHION EDITORIAL THEME (Minimalist Luxury / Zara & Balenciaga Aesthetic)


  // 2. 🧴 CLEAN SKINCARE & BEAUTY THEME (Clinical & Apothecary Clean Box)

  // 4. ⚡ NEO-BRUTALISM & STREETWEAR (Bold Urban Pop)
  return (
    <Link prefetch={false} onPointerEnter={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} onFocus={(e) => prefetchProduct(router, e.currentTarget.getAttribute('href'), true)} href={`${basePath}/product/${product.slug || product._id}`} className="group flex flex-col p-2.5 border-[2.5px] border-black dark:border-white bg-white dark:bg-[#111] shadow-[3px_3px_0px_#000] dark:shadow-[3px_3px_0px_#fff] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all rounded-none">
      <div className="relative aspect-square w-full bg-[#f4f4f4] dark:bg-[#222] border-[1.5px] border-black dark:border-white overflow-hidden mb-2 rounded-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getOptimizedImageUrl(product.imageUrl, 600)}
          alt={productTitle}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 rounded-none"
          loading="lazy"
        />
        <div className="pointer-events-none absolute top-2 left-2 flex flex-col items-start gap-1">
          <DiscountBadge value={product.discountPercentage} km={isKm} />
          {badge && (
            <span className="bg-black text-white dark:bg-white dark:text-black text-[8px] font-black uppercase px-1.5 py-0.5 rounded-none tracking-wider">
              {badge.text}
            </span>
          )}
        </div>

        <button
          onClick={handleWishlist}
          className="absolute top-1.5 right-1.5 p-1.5 rounded-none bg-white dark:bg-black text-black dark:text-white border border-black dark:border-white hover:scale-110 active:scale-95 transition-all shadow-2xs"
          title="Save"
        >
          <Bookmark size={12} className={mounted && isFavorite ? 'fill-black text-black dark:fill-white dark:text-white' : 'text-gray-400'} />
        </button>
      </div>

      <h3 className={`text-xs sm:text-sm font-black uppercase text-black dark:text-white line-clamp-1 mb-1 ${isKm ? 'tracking-normal' : 'tracking-wider'}`}>
        {productTitle}
      </h3>

      <div className="mt-auto pt-1.5 flex items-center justify-between border-t-[1.5px] border-black dark:border-white">
        <span className="text-xs sm:text-sm font-black bg-amber-300 text-black px-1.5 py-0.5 border border-black rounded-none">
          ${priceDisplay}
        </span>

        <button
          onClick={handleAdd}
          disabled={isOutOfStock}
          className="w-7 h-7 bg-black dark:bg-white hover:bg-neutral-800 dark:hover:bg-gray-100 text-white dark:text-black flex items-center justify-center border border-black dark:border-white active:scale-95 transition-all rounded-none disabled:opacity-40 disabled:cursor-not-allowed"
          title={isOutOfStock ? (isKm ? 'អស់ពីស្តុក' : 'Out of Stock') : 'Add to cart'}
        >
          <ShoppingBag size={13} />
        </button>
      </div>
    </Link>
  );
}
