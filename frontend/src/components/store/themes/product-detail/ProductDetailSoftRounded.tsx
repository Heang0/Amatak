'use client';

import { useState, useEffect } from 'react';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useCartStore } from '@/lib/store/useCartStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { ArrowLeft, Heart, Share2, ShoppingBag, Plus, Minus, ChevronDown, CheckCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import ProductCard from '../../ProductCard';
import ProductSalePrice from '../../ProductSalePrice';
import { getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';
import FreeDeliveryBanner from '@/components/store/FreeDeliveryBanner';

export default function ProductDetailSoftRounded({
  product,
  store,
  relatedProducts,
  locale,
}: {
  product: any;
  store: any;
  relatedProducts: any[];
  locale: string;
  slug: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isKm = locale === 'km';
  const addItem = useCartStore((state) => state.addItem);
  const items = useCartStore((state) => state.items);
  const setDrawerOpen = useCartStore((state) => state.setDrawerOpen);
  const customer = useCustomerAuthStore((state) => state.customerInfo);
  const setCustomerInfo = useCustomerAuthStore((state) => state.setCustomerInfo);
  const addFavorite = useFavoritesStore((state) => state.addFavorite);
  const removeFavorite = useFavoritesStore((state) => state.removeFavorite);
  const isLocalFavorite = useFavoritesStore((state) => state.isFavorite(product._id));

  const [mounted, setMounted] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [activeAccordion, setActiveAccordion] = useState<'desc' | 'shipping' | null>('desc');
  const [toastVisible, setToastVisible] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const primaryColor = searchParams?.get('color') || store?.branding?.primaryColor || '#111111';
  const contrastText = getContrastTextColor(primaryColor);
  const imagesList = [product.imageUrl, ...(product.images || [])].filter(Boolean);
  const productTitle = isKm && product.titleKm ? product.titleKm : product.title;
  const productDesc = isKm && product.descriptionKm ? product.descriptionKm : product.description || '';
  const stock = Number(product.stock ?? 0);
  const isOutOfStock = stock <= 0;
  const totalCartItems = mounted ? items.reduce((sum, i) => sum + i.quantity, 0) : 0;

  const isFavorite =
    customer?.favorites?.some((f) => (typeof f === 'string' ? f === product._id : f?._id === product._id)) ||
    isLocalFavorite;

  const handleToggleWishlist = async () => {
    if (isFavorite) removeFavorite(product._id);
    else addFavorite(product._id);

    if (customer?.token) {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/favorites/${product._id}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${customer.token}`,
          },
        });
        if (res.ok) {
          const data = await res.json();
          setCustomerInfo({ ...customer, favorites: Array.isArray(data) ? data : data.favorites });
        }
      } catch {
        // silent
      }
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: productTitle, text: productDesc, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      alert(isKm ? 'បានចម្លងតំណភ្ជាប់!' : 'Link copied to clipboard!');
    } catch (error) {
      console.error('Unable to share product link:', error);
      alert(isKm ? 'មិនអាចចែករំលែកតំណភ្ជាប់បានទេ' : 'Unable to share the product link.');
    }
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    if (product.variants && product.variants.length > 0) {
      const missing = product.variants.find((v: any) => !selectedVariants[v.name]);
      if (missing) {
        alert(`${isKm ? 'សូមជ្រើសរើស' : 'Please select'} ${missing.name}`);
        return;
      }
    }

    const added = addItem({
      productId: product._id,
      title: product.title,
      titleKm: product.titleKm,
      price: product.price,
      quantity,
      stock,
      imageUrl: product.imageUrl,
      selectedVariants,
    });
    if (!added) {
      alert(isKm ? `អស់កំណត់ស្តុកហើយ (មានតែ ${stock})` : `Only ${stock} available in stock.`);
      return;
    }

    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 1500);
  };

  return (
    <div className="bg-white dark:bg-[#0D0F14] min-h-screen pb-24">
      <div
        className={`fixed top-5 left-1/2 -translate-x-1/2 w-max max-w-sm z-[200] flex items-center gap-2 bg-white dark:bg-[#14171F] border border-gray-200 dark:border-white/15 px-4 py-2.5 rounded-full text-xs font-semibold text-gray-900 dark:text-white transition-all duration-200 ${
          toastVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none'
        }`}
      >
        <CheckCircle size={15} style={{ color: primaryColor }} />
        <span>{isKm ? 'បានបញ្ចូលទៅកន្ត្រក!' : 'Added to bag!'}</span>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8 space-y-6 lg:space-y-8">
        {/* Top Action Bar */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => router.back()}
            className="h-10 px-3.5 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] inline-flex items-center gap-2 text-xs font-semibold text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
            aria-label="Back"
          >
            <ArrowLeft size={16} />
            <span className="hidden md:inline">{isKm ? 'ត្រឡប់ក្រោយ' : 'Back'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="w-10 h-10 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] flex items-center justify-center text-gray-800 dark:text-gray-100"
              aria-label={isKm ? 'ចែករំលែកផលិតផល' : 'Share product'}
              title={isKm ? 'ចែករំលែកផលិតផល' : 'Share product'}
            >
              <Share2 size={18} />
            </button>
            <button
              type="button"
              onClick={handleToggleWishlist}
              className="w-10 h-10 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] md:hidden flex items-center justify-center text-gray-800 dark:text-gray-100"
              aria-label="Wishlist"
            >
              <Heart size={18} style={{ color: primaryColor, fill: mounted && isFavorite ? primaryColor : 'none' }} />
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="relative w-10 h-10 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] md:hidden flex items-center justify-center text-gray-800 dark:text-gray-100"
              aria-label="Bag"
            >
              <ShoppingBag size={18} />
              {totalCartItems > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
                  style={{ backgroundColor: primaryColor, color: contrastText }}
                >
                  {totalCartItems}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Gallery */}
          <div className="lg:col-span-6 space-y-3">
            <div className="relative aspect-square w-full rounded-[20px] border border-gray-200/80 dark:border-white/10 bg-gray-50 dark:bg-white/[0.04] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getOptimizedImageUrl(imagesList[currentImageIndex], 600)}
                alt={productTitle}
                className="w-full h-full object-cover rounded-2xl"
              />

              {(isOutOfStock || stock <= 3) && (
                <span
                  className={`absolute top-3 left-3 px-3 py-1 rounded-full border text-xs font-semibold ${
                    isOutOfStock
                      ? 'bg-rose-50 text-rose-600 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                      : 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                  }`}
                >
                  {isOutOfStock
                    ? isKm
                      ? 'អស់ពីស្តុក'
                      : 'Out of Stock'
                    : isKm
                    ? `នៅសល់តែ ${stock}`
                    : `Only ${stock} left`}
                </span>
              )}

              {imagesList.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setCurrentImageIndex((prev) => (prev === 0 ? imagesList.length - 1 : prev - 1))}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full border border-gray-200 dark:border-white/15 bg-white/95 dark:bg-[#14171F] flex items-center justify-center"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentImageIndex((prev) => (prev === imagesList.length - 1 ? 0 : prev + 1))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full border border-gray-200 dark:border-white/15 bg-white/95 dark:bg-[#14171F] flex items-center justify-center"
                  >
                    <ChevronRight size={16} />
                  </button>
                </>
              )}
            </div>

            {imagesList.length > 1 && (
              <>
                <div className="flex sm:hidden justify-center gap-1.5">
                  {imagesList.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentImageIndex(idx)}
                      className={`h-2 rounded-full transition-all ${
                        currentImageIndex === idx ? 'w-6' : 'w-2 bg-gray-300 dark:bg-white/20'
                      }`}
                      style={currentImageIndex === idx ? { backgroundColor: primaryColor } : undefined}
                    />
                  ))}
                </div>
                <div className="hidden sm:flex items-center gap-2.5 overflow-x-auto pb-1">
                  {imagesList.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentImageIndex(idx)}
                      className={`w-16 h-16 rounded-2xl border-2 overflow-hidden bg-gray-50 dark:bg-white/[0.04] shrink-0 transition-colors ${
                        currentImageIndex === idx ? '' : 'border-gray-200/80 dark:border-white/10 opacity-70 hover:opacity-100'
                      }`}
                      style={currentImageIndex === idx ? { borderColor: primaryColor } : undefined}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={getOptimizedImageUrl(imgUrl, 150)} alt={`${productTitle} ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Product Details */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2 pb-5 border-b border-gray-200/80 dark:border-white/10">
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">{productTitle}</h1>
              <ProductSalePrice price={product.price} originalPrice={product.originalPrice} discountPercentage={product.discountPercentage} priceClassName="text-2xl font-extrabold text-gray-900 dark:text-white" locale={locale} />
            </div>

            {product.variants && product.variants.length > 0 && (
              <div className="space-y-4">
                {product.variants.map((variant: any) => (
                  <div key={variant.name} className="space-y-2">
                    <label className="text-xs font-bold text-gray-600 dark:text-gray-300 block">
                      {variant.name}:{' '}
                      <span className="font-normal text-gray-400">
                        {selectedVariants[variant.name] || (isKm ? 'ជ្រើសរើស' : 'Select')}
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {variant.options.map((opt: string) => {
                        const isSelected = selectedVariants[variant.name] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setSelectedVariants((prev) => ({ ...prev, [variant.name]: opt }))}
                            className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors ${
                              isSelected
                                ? 'text-white border-transparent'
                                : 'bg-white dark:bg-white/[0.04] text-gray-800 dark:text-gray-200 border-gray-200 dark:border-white/15'
                            }`}
                            style={isSelected ? { backgroundColor: primaryColor } : undefined}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <div className="flex items-center border border-gray-200 dark:border-white/15 rounded-full h-12 px-2 bg-gray-50 dark:bg-white/[0.04]">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-white/10"
                >
                  <Minus size={15} />
                </button>
                <span className="w-10 text-center text-sm font-bold text-gray-900 dark:text-white">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity(stock > 0 ? Math.min(stock, quantity + 1) : 1)}
                  disabled={isOutOfStock || quantity >= stock}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-white/10 disabled:opacity-40"
                >
                  <Plus size={15} />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isOutOfStock}
                className="flex-1 h-12 rounded-full bg-black dark:bg-white text-white dark:text-black text-sm font-bold flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ShoppingBag size={17} />
                <span>{isOutOfStock ? (isKm ? 'អស់ពីស្តុក' : 'Out of Stock') : isKm ? 'ដាក់ចូលកន្ត្រក' : 'Add to Bag'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleWishlist}
                className="hidden md:flex w-12 h-12 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors shrink-0"
                aria-label="Wishlist"
              >
                <Heart size={18} style={{ color: primaryColor, fill: mounted && isFavorite ? primaryColor : 'none' }} />
              </button>
            </div>

            {/* Clean Rounded Accordions */}
            <div className="rounded-2xl border border-gray-200/80 dark:border-white/10 divide-y divide-gray-200/80 dark:divide-white/10 overflow-hidden">
              <div className="p-4">
                <button
                  type="button"
                  onClick={() => setActiveAccordion(activeAccordion === 'desc' ? null : 'desc')}
                  className="w-full flex items-center justify-between text-sm font-bold text-gray-900 dark:text-white"
                >
                  <span>{isKm ? 'ព័ត៌មានលម្អិត' : 'Product Details'}</span>
                  <ChevronDown size={16} className={`transition-transform ${activeAccordion === 'desc' ? 'rotate-180' : ''}`} />
                </button>
                {activeAccordion === 'desc' && (
                  <p className="pt-3 text-sm text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-line">
                    {productDesc || (isKm ? 'ផលិតផលគុណភាពល្អ។' : 'Quality product crafted for everyday use.')}
                  </p>
                )}
              </div>

              <div className="p-4">
                <button
                  type="button"
                  onClick={() => setActiveAccordion(activeAccordion === 'shipping' ? null : 'shipping')}
                  className="w-full flex items-center justify-between text-sm font-bold text-gray-900 dark:text-white"
                >
                  <span>{isKm ? 'ការដឹកជញ្ជូន' : 'Delivery & Returns'}</span>
                  <ChevronDown size={16} className={`transition-transform ${activeAccordion === 'shipping' ? 'rotate-180' : ''}`} />
                </button>
                {activeAccordion === 'shipping' && (
                  <p className="pt-3 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                    {store?.deliverySettings?.isFreeDeliveryEnabled && store?.deliverySettings?.freeDeliveryThreshold > 0
                      ? isKm
                        ? `ចំណាយ $${store.deliverySettings.freeDeliveryThreshold} ឡើងទៅ ទទួលបានការដឹកជញ្ជូនឥតគិតថ្លៃ។`
                        : `Spend $${store.deliverySettings.freeDeliveryThreshold}+ for free delivery.`
                      : isKm
                      ? 'ដឹកជញ្ជូនរហ័សទាន់ចិត្តទូទាំងប្រទេស។'
                      : 'Fast nationwide delivery available.'}
                  </p>
                )}
              </div>
            </div>

            <FreeDeliveryBanner
              deliverySettings={store?.deliverySettings}
              locale={locale}
              primaryColor={primaryColor}
              themeStyle="soft-rounded"
            />
          </div>
        </div>

        {relatedProducts && relatedProducts.length > 0 && (
          <section className="pt-6 space-y-4">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              {isKm ? 'ផលិតផលស្រដៀងគ្នា' : 'You may also like'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
              {relatedProducts.slice(0, 4).map((rp) => (
                <ProductCard
                  key={rp._id}
                  product={rp}
                  primaryColor={primaryColor}
                  themeStyle="soft-rounded"
                  onAddToCart={() => {
                    setToastVisible(true);
                    setTimeout(() => setToastVisible(false), 1500);
                  }}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
