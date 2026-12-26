'use client';

import { useState, useEffect, useRef } from 'react';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useCartStore } from '@/lib/store/useCartStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { ArrowLeft, Bookmark, ImageIcon, ShoppingCart, Heart, Share2, ShoppingBag, Plus, Minus, ChevronDown, CheckCircle, ChevronLeft, ChevronRight, Truck } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import ProductCard from '../../ProductCard';
import ProductSalePrice from '../../ProductSalePrice';
import Link from 'next/link';
import { isStorePath, storePath } from '@/lib/storePath';
import { appendThemeParams, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';
import FreeDeliveryBanner from '@/components/store/FreeDeliveryBanner';

export interface DetailProps {
  product: any;
  store: any;
  relatedProducts: any[];
  locale: string;
  slug: string;
}

interface DetailStyle {
  themeStyle: 'fashion-editorial' | 'soft-rounded' | 'skincare-clean';
  heading: string;
  panel: string;
  frame: string;
}

export default function ProductDetailView({
  product, store, relatedProducts, locale, slug, themeStyle, heading, panel, frame
}: DetailProps & DetailStyle) {
  const pathname = usePathname();
  const soft = themeStyle === 'soft-rounded';
  const fashion = themeStyle === 'fashion-editorial';
  const skin = themeStyle === 'skincare-clean';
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
  const [toastVisible, setToastVisible] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const primaryColor = searchParams?.get('color') || store?.branding?.primaryColor || '#111111';
  const contrastText = getContrastTextColor(primaryColor);
  const imagesList = Array.from(new Set<string>([product.imageUrl, ...(product.images || [])].filter(Boolean)));
  const productTitle = isKm && product.titleKm ? product.titleKm : product.title;
  const productDesc = isKm && product.descriptionKm ? product.descriptionKm : product.description || '';
  const productBrand = product.brand?.name || product.brand?.title || product.brandName || product.brand || '';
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

    notify();
  };

  const favorite = mounted && !!isFavorite;
  const selected = { backgroundColor: primaryColor, color: contrastText, borderColor: primaryColor };
  const FavoriteIcon = fashion ? Bookmark : Heart;
  const CartIcon = skin ? ShoppingCart : ShoppingBag;
  const counter = imagesList.length;
  const move = (step: number) => setCurrentImageIndex(index => (index + step + counter) % counter);
  const start = useRef<{x:number; y:number} | null>(null);
  const notify = () => {
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 1500);
  };
  const quantityButton = 'flex h-full items-center justify-center disabled:opacity-30 ' + (soft ? 'w-9' : skin ? 'w-11' : 'w-10');
  const related = relatedProducts.filter(item => item._id !== product._id);
  const title = isKm ? 'ផលិតផលស្រដៀងគ្នា' : 'You may also like';
  const options = product.variants || [];
  const style = soft ? 'rounded-full' : skin ? 'rounded-xl' : 'rounded-none';
  const border = skin ? 'border border-[var(--line)]' : 'border border-gray-200 dark:border-white/10';
  const iconButton = 'inline-flex size-10 items-center justify-center hover:opacity-75 ' + style + (fashion ? '' : ' ' + border);
  const basePath = '/' + locale + (isStorePath(pathname, slug) ? storePath(slug) : '');
  const catalog = appendThemeParams(basePath + '/products', searchParams);

  return (
    <div className={'min-w-0 ' + (skin
      ? 'skin-content'
      : soft
        ? 'w-full mx-auto pb-24 px-3 text-gray-900 dark:text-white'
        : 'pb-20 md:pb-6 px-4 sm:px-6 lg:px-8 text-gray-900 dark:text-white')}>
      {toastVisible && <div role="status" className={'fixed top-4 left-1/2 -translate-x-1/2 z-[200] flex items-center gap-2 px-4 py-3 text-sm whitespace-nowrap shadow-lg ' + style} style={selected}>
        <CheckCircle size={16} />{isKm ? 'បានបញ្ចូលទៅកន្ត្រក!' : 'Added to cart'}
      </div>}
      <div className={'flex items-center justify-between gap-2 ' + (soft ? 'py-4 sm:py-6' : 'py-3 md:py-5')}>
        <Link href={catalog} aria-label={isKm ? 'ផលិតផលទាំងអស់' : 'All products'}
          className={iconButton}>
          <ArrowLeft size={18} />
        </Link>
        <div className="flex items-center gap-2">
          <button className={iconButton} aria-label={isKm ? 'ចែករំលែក' : 'Share product'} onClick={handleShare}><Share2 size={18} /></button>
          {!skin && <button className={iconButton} aria-pressed={favorite} aria-label={isKm ? 'ចំណូលចិត្ត' : 'Wishlist'} onClick={handleToggleWishlist}>
            <FavoriteIcon size={18} fill={favorite ? 'currentColor' : 'none'} />
          </button>}
          <button className={iconButton + ' relative'} onClick={() => setDrawerOpen(true)} aria-label={isKm ? 'កន្ត្រក' : 'Cart'}>
            <CartIcon size={18} />
            {totalCartItems > 0 && <span className={'absolute -right-1 -top-1 px-1.5 text-xs ' + style} style={selected}>{totalCartItems}</span>}
          </button>
        </div>
      </div>
      <div className={skin
        ? 'skin-detail-grid grid items-start gap-4 md:gap-7 lg:gap-10'
        : soft
          ? 'grid grid-cols-1 md:grid-cols-2 items-stretch gap-6'
          : 'grid grid-cols-1 md:grid-cols-2 items-start gap-5 ' + (fashion ? 'md:gap-10 lg:gap-14' : 'md:gap-7 lg:gap-10')}>
        <div className={skin ? 'skin-product-gallery min-w-0' : soft ? 'relative min-w-0 aspect-square w-full h-full' : 'min-w-0 md:sticky md:top-24'}>
          <div className={'relative aspect-square w-full h-full overflow-hidden touch-pan-y ' + frame}
            onTouchStart={e => {
              const point = e.touches[0];
              start.current = e.touches.length === 1 ? {x:point.clientX, y:point.clientY} : null;
            }}
            onTouchEnd={e => {
              if (!start.current || counter < 2) return;
              const dx = e.changedTouches[0].clientX - start.current.x;
              const dy = e.changedTouches[0].clientY - start.current.y;
              if (Math.abs(dx) > Math.max(45, Math.abs(dy))) move(dx < 0 ? 1 : -1);
              start.current = null;
            }}>
            {counter > 0 ? <img loading="eager" fetchPriority="high" decoding="async" src={getOptimizedImageUrl(imagesList[currentImageIndex], 800)} alt={productTitle}
              className="size-full object-cover" /> : <div className="grid h-full place-items-center opacity-50"><ImageIcon size={40} /></div>}
            {product.isBestSeller && <span className={'absolute top-3 left-3 px-2 py-1 text-xs font-semibold ' + style} style={selected}>
              {isKm ? 'លក់ដាច់' : 'Best Seller'}
            </span>}
            {skin && product.discountPercentage > 0 && <span className="skin-discount absolute top-3 right-3 rounded px-2 py-1 text-xs font-semibold">-{product.discountPercentage}%</span>}
            {counter > 1 && <>
              {[-1,1].map(step => (
                <button key={step} type="button" onClick={() => move(step)}
                  aria-label={step < 0 ? (isKm ? 'រូបមុន' : 'Previous image') : (isKm ? 'រូបបន្ទាប់' : 'Next image')}
                  className={'absolute top-1/2 -translate-y-1/2 grid size-9 place-items-center bg-white/90 text-gray-900 shadow-sm ' + style + (step < 0 ? ' left-2' : ' right-2')}>
                  {step < 0 ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
                </button>
              ))}
              <span className={'absolute bottom-3 right-3 px-2 py-1 text-xs bg-white/90 text-gray-900 ' + style}>{currentImageIndex + 1} / {counter}</span>
            </>}
          </div>
          {counter > 1 && <div className={'flex gap-2 overflow-x-auto pt-3 pb-1 ' + (soft
            ? 'scrollbar-hide lg:absolute lg:bottom-3 lg:left-1/2 lg:z-10 lg:w-max lg:max-w-[calc(100%-1.5rem)] lg:-translate-x-1/2 lg:rounded-full lg:bg-white/90 lg:p-1.5 lg:shadow-sm lg:dark:bg-black/70'
            : '')}>
            {imagesList.map((image, i) => (
              <button key={image} aria-pressed={currentImageIndex === i} onClick={() => setCurrentImageIndex(i)}
                className={'size-16 md:size-20 shrink-0 overflow-hidden border-2 ' + (soft ? 'rounded-2xl ' : skin ? 'rounded-sm ' : '') +
                  (currentImageIndex === i ? 'border-current' : 'border-transparent opacity-60 hover:opacity-100')}>
                <img loading="lazy" decoding="async" src={getOptimizedImageUrl(image, 150)} alt={productTitle + ' ' + (i + 1)} className="size-full object-cover" />
              </button>
            ))}
          </div>}
        </div>
        <div className={'min-w-0 ' + (skin
          ? 'space-y-4 md:space-y-5 '
          : soft
            ? 'flex flex-col justify-start gap-4 '
            : 'space-y-5 ') + panel}>
          <div className={skin ? 'space-y-2' : soft ? 'space-y-3' : 'space-y-3'}>
            <div className={'flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 font-medium ' + (soft ? 'text-sm' : 'text-xs')}>
              {product.sku && <span dir="ltr" className="min-w-0 max-w-full opacity-70 [overflow-wrap:anywhere]">SKU {product.sku}</span>}
              <span className={'inline-flex items-center gap-1.5 ' + (skin
                ? 'max-w-full rounded-md bg-[var(--wash)] px-2 py-1 leading-5'
                : soft
                  ? 'rounded-full px-3 py-1 border'
                  : '')}
                style={soft ? { borderColor: primaryColor, color: primaryColor } : undefined}>
                <span className="size-1.5 shrink-0 rounded-full bg-current" />
                {isOutOfStock ? (isKm ? 'អស់ពីស្តុក' : 'Sold out') : (isKm ? 'មានក្នុងស្តុក' : 'In stock') + ' · ' + stock}
              </span>
            </div>
            <h1 className={'break-words leading-snug ' + heading}>{productTitle}</h1>
            {soft && productBrand && (
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{isKm ? 'ម៉ាក' : 'Brand'}</span>
                <span className="inline-flex rounded-full border border-gray-200/80 dark:border-white/10 bg-gray-50 dark:bg-white/[0.04] px-3 py-1 text-xs font-semibold text-gray-700 dark:text-gray-300">
                  {productBrand}
                </span>
              </div>
            )}
            {skin ? <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
              <strong className="text-2xl">${Number(product.price).toFixed(2)}</strong>
              {product.originalPrice > product.price && <del className="text-sm opacity-60">${Number(product.originalPrice).toFixed(2)}</del>}
            </div> : <ProductSalePrice price={product.price} originalPrice={product.originalPrice}
              discountPercentage={product.discountPercentage} priceClassName={soft ? 'text-2xl font-bold' : 'text-xl font-medium'} locale={locale} />}
          </div>
          {options.map((variant: {name:string; options:string[]}) => (
            <fieldset key={variant.name} className="min-w-0 max-w-full">
              <legend className="mb-2 max-w-full text-sm font-semibold break-words">{variant.name}</legend>
              <div className="flex min-w-0 flex-wrap gap-2">
                {variant.options.map(option => {
                  const active = selectedVariants[variant.name] === option;
                  return <button type="button" key={option} aria-pressed={active}
                    className={'min-h-10 max-w-full break-words px-4 py-2 text-sm font-medium ' + border + ' ' + style}
                    style={active ? selected : undefined}
                    onClick={() => setSelectedVariants(prev => ({...prev, [variant.name]: option}))}>{option}</button>;
                })}
              </div>
            </fieldset>
          ))}
          <div data-product-purchase className={skin
            ? 'grid grid-cols-[auto_minmax(0,1fr)_3rem] gap-2'
            : soft
              ? 'flex items-center gap-3'
              : 'flex flex-wrap items-center justify-between gap-2'}>
            {(soft || skin) && <span className="sr-only">{isKm ? 'ចំនួន' : 'Quantity'}</span>}
            <div className={'inline-flex shrink-0 items-center ' + (soft || skin ? 'h-10' : 'h-12') + ' ' + border + ' ' + style}
              style={soft ? { borderColor: primaryColor } : undefined}>
              <button className={quantityButton} disabled={quantity <= 1} aria-label={isKm ? 'បន្ថយ' : 'Decrease quantity'}
                onClick={() => setQuantity(q => Math.max(1, q-1))}><Minus size={16} /></button>
              <output className="min-w-8 text-center text-sm font-semibold tabular-nums">{quantity}</output>
              <button className={quantityButton} disabled={quantity >= stock} aria-label={isKm ? 'បន្ថែម' : 'Increase quantity'}
                onClick={() => setQuantity(q => Math.min(stock, q+1))}><Plus size={16} /></button>
            </div>
            <button onClick={handleAddToCart} disabled={isOutOfStock} style={selected}
              className={'flex flex-1 items-center justify-center gap-2 ' + (soft || skin ? 'h-10' : 'min-h-12') + ' px-4 py-3 font-semibold text-sm disabled:opacity-50 ' + style + (fashion && !isKm ? ' uppercase tracking-widest' : '')}>
              <CartIcon className="shrink-0" size={18} />
              {isOutOfStock ? (isKm ? 'អស់ពីស្តុក' : 'Sold out') : isKm ? 'ដាក់ក្នុងកន្ត្រក' : fashion ? 'Add to bag' : 'Add to cart'}
            </button>
            {skin && <button className="catalog-active grid h-10 place-items-center rounded-xl" onClick={handleToggleWishlist}
              aria-pressed={favorite} aria-label={isKm ? 'ចំណូលចិត្ត' : 'Wishlist'}>
              <Heart size={19} fill={favorite ? 'currentColor' : 'none'} />
            </button>}
          </div>
          <div className={soft ? 'space-y-0' : ''}>
            {productDesc && (soft ? (
              <div className="border-y border-gray-200/80 py-3 dark:border-white/10">
                <button type="button" aria-expanded={detailsOpen} onClick={() => setDetailsOpen(open => !open)}
                  className="flex min-h-6 w-full items-center justify-between gap-2 text-left text-sm leading-6 font-semibold">
                  {isKm ? 'ព័ត៌មានលម្អិតអំពីផលិតផល' : 'Product details'}
                  <ChevronDown className={'shrink-0 transition-transform ' + (detailsOpen ? 'rotate-180' : '')} size={17} />
                </button>
                {detailsOpen && <p className="mt-2 text-sm leading-6 opacity-80 whitespace-pre-line break-words">{productDesc}</p>}
              </div>
            ) : (
              <details className="group pt-4 border-t border-gray-200 dark:border-white/10">
                <summary className="flex min-h-6 items-center justify-between gap-2 cursor-pointer text-sm leading-6 font-semibold list-none">
                  {isKm ? 'ព័ត៌មានលម្អិតអំពីផលិតផល' : 'Product details'}
                  <ChevronDown className="shrink-0 transition-transform group-open:rotate-180" size={17} />
                </summary>
                <p className="mt-2 text-sm leading-6 opacity-80 whitespace-pre-line break-words">{productDesc}</p>
              </details>
            ))}
            {(skin || soft) && <p className={'flex items-center gap-2 text-sm leading-6 ' + (soft
              ? 'border-b border-gray-200/80 py-3 dark:border-white/10'
              : 'border-t border-[var(--line)] pt-4')}>
              <Truck size={18} aria-hidden="true" className={'shrink-0 ' + (soft ? 'text-current' : 'text-[var(--skin-accent)]')}
                style={soft ? { color: primaryColor } : undefined} />
              {isKm ? 'មានសេវាដឹកជញ្ជូនទូទាំង ២៥ រាជធានី-ខេត្ត' : 'Delivery across Phnom Penh and all 24 provinces'}
            </p>}
          </div>
        </div>
      </div>
      {related.length > 0 && <section className={soft ? 'mt-12 md:mt-16' : 'mt-10 md:mt-14'}>
        {skin ? <h2 className="skin-heading flex items-center gap-4">
          <span className="flex-1 h-px bg-current opacity-15" />{title}<span className="flex-1 h-px bg-current opacity-15" />
        </h2> : <h2 className={'mb-5 font-semibold ' + (soft ? 'text-xl sm:text-2xl tracking-tight' : isKm ? 'text-lg' : 'text-sm uppercase tracking-widest')}>{title}</h2>}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {related.map(item => <ProductCard key={item._id} product={item} primaryColor={primaryColor}
            themeStyle={themeStyle} isBestSeller={item.isBestSeller} onAddToCart={notify} />)}
        </div>
      </section>}
      <div className="mt-8 md:mt-10 empty:hidden">
        <FreeDeliveryBanner deliverySettings={store?.deliverySettings} locale={locale} primaryColor={primaryColor} themeStyle={themeStyle}
          className={skin ? 'justify-center rounded-xl border border-[var(--line)] p-4' : ''} />
      </div>
    </div>
  );
}
