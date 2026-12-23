'use client';

import CustomerAvatar from '@/components/store/CustomerAvatar';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { X, Moon, Sun, Heart, ChevronDown, ShoppingBag, User, Home, Grid, Tag } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useRef, useState } from 'react';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { useCartStore } from '@/lib/store/useCartStore';
import { navigateStoreLocale } from '@/lib/localeNavigation';
import { appendThemeParams, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';

interface Category {
  _id: string;
  name: string;
  slug: string;
  nameKm?: string;
  parentCategory?: string | null;
}

export default function StoreSidebarMenuSoftRounded({
  id,
  isOpen,
  onClose,
  storeName,
  storeLogo,
  primaryColor,
  locale,
  slug,
  categories = [],
}: {
  id?: string;
  isOpen: boolean;
  onClose: () => void;
  storeName: string;
  storeLogo?: string;
  primaryColor: string;
  locale: string;
  slug: string;
  categories?: Category[];
  themeStyle?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const favorites = useFavoritesStore((state) => state.favorites);
  const setDrawerOpen = useCartStore(state => state.setDrawerOpen);
  const isKm = locale === 'km';

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const frame = window.requestAnimationFrame(() => {
      panel.current?.focus({ preventScroll: true });
    });
    const closeOnOutside = (event: PointerEvent) => {
      if ((event.target as Element)?.closest('[data-soft-menu-trigger]')) return;
      if (!panel.current?.contains(event.target as Node)) onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen, onClose]);

  const isPathRouting = isStorePath(pathname, slug);
  const basePath = isPathRouting ? `/${locale}${storePath(slug)}` : `/${locale}`;

  const homeHref = appendThemeParams(basePath, searchParams);
  const productsHref = appendThemeParams(`${basePath}/products`, searchParams);
  const promotionsHref = appendThemeParams(`${basePath}/promotions`, searchParams);
  const profileHref = appendThemeParams(`${basePath}/profile`, searchParams);
  const favoritesHref = appendThemeParams(`${basePath}/favorites`, searchParams);

  const langHref = (() => {
    const newLocale = locale === 'en' ? 'km' : 'en';
    let base = `/${newLocale}`;
    if (pathname && pathname.startsWith(`/${locale}`)) {
      base = pathname.replace(`/${locale}`, `/${newLocale}`);
    }
    return appendThemeParams(base, searchParams);
  })();

  if (!isOpen) return null;

  const contrastText = getContrastTextColor(primaryColor);

  const navItemClass =
    'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/[0.06] transition-colors';

  return (
    <div
      id={id}
      ref={panel}
      role="dialog"
      aria-modal="false"
      aria-label={isKm ? 'ម៉ឺនុយ' : 'Menu'}
      tabIndex={-1}
      className="fixed inset-x-0 top-16 z-[90] mx-auto w-full max-w-xl max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain rounded-b-3xl border-x border-b border-gray-200/80 dark:border-white/10 bg-white dark:bg-[#0D0F14] text-gray-900 dark:text-white shadow-xl"
    >
      <div className="flex flex-col">
        <div className="px-4 py-3 border-b border-gray-200/80 dark:border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {storeLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={getOptimizedImageUrl(storeLogo, 150)}
                alt=""
                className="w-8 h-8 rounded-full object-cover border border-gray-200 dark:border-white/10 shrink-0"
              />
            ) : (
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                style={{ backgroundColor: primaryColor || '#111111', color: contrastText }}
              >
                {storeName.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="font-bold text-base sm:text-lg text-black dark:text-white truncate">
              {storeName}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full border border-gray-200 dark:border-white/15 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10 shrink-0"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="p-2">
          <Link href={homeHref} onClick={onClose} className={navItemClass}>
            <Home size={18} />
            <span>{isKm ? 'ទំព័រដើម' : 'Home'}</span>
          </Link>

          <Link href={productsHref} onClick={onClose} className={navItemClass}>
            <Grid size={18} />
            <span>{isKm ? 'ផលិតផលទាំងអស់' : 'All Products'}</span>
          </Link>

          <Link href={promotionsHref} onClick={onClose} className={navItemClass}>
            <Tag size={18} />
            <span>{isKm ? 'ប្រូម៉ូសិន' : 'Promotions'}</span>
          </Link>

          {categories.length > 0 && (
            <div className="rounded-2xl border border-gray-200/80 dark:border-white/10 overflow-hidden">
              <button
                type="button"
                onClick={() => setIsCategoriesOpen(!isCategoriesOpen)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/[0.04]"
              >
                <span>{isKm ? 'ប្រភេទទំនិញ' : 'Categories'}</span>
                <ChevronDown size={16} className={`transition-transform ${isCategoriesOpen ? 'rotate-180' : ''}`} />
              </button>
              {isCategoriesOpen && (
                <div className="mx-3 my-1 border-l border-gray-200 dark:border-white/10 pl-3 space-y-1 max-h-60 overflow-y-auto">
                  {categories.filter((c) => !c.parentCategory).map((cat) => (
                    <div key={cat._id}>
                      <Link
                        href={appendThemeParams(`${basePath}/category/${cat.slug}`, searchParams)}
                        onClick={onClose}
                        className="block px-3 py-2 rounded-xl text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10"
                      >
                        {isKm && cat.nameKm ? cat.nameKm : cat.name}
                      </Link>
                      {categories
                        .filter((c) => c.parentCategory === cat._id)
                        .map((child) => (
                          <Link
                            key={child._id}
                            href={appendThemeParams(`${basePath}/category/${child.slug}`, searchParams)}
                            onClick={onClose}
                            className="block px-3 py-2 pl-6 rounded-xl text-sm font-medium text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10"
                          >
                            {isKm && child.nameKm ? child.nameKm : child.name}
                          </Link>
                        ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <Link href={favoritesHref} onClick={onClose} className={`${navItemClass} justify-between`}>
            <span className="flex items-center gap-3">
              <Heart size={18} style={{ color: primaryColor }} />
              <span>{isKm ? 'ចំណូលចិត្ត' : 'Wishlist'}</span>
            </span>
            {mounted && favorites.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-sm font-bold bg-gray-100 dark:bg-white/10">
                {favorites.length}
              </span>
            )}
          </Link>

          <button type="button" onClick={() => { onClose(); setDrawerOpen(true); }} className={navItemClass}>
            <ShoppingBag size={18} />
            <span>{isKm ? 'កន្ត្រកទំនិញ' : 'Shopping Bag'}</span>
          </button>

          <Link href={profileHref} onClick={onClose} className={navItemClass}>
            <CustomerAvatar><User size={18} /></CustomerAvatar>
            <span>{isKm ? 'គណនីរបស់ខ្ញុំ' : 'Account'}</span>
          </Link>
        </nav>

        <div className="grid grid-cols-2 gap-2 p-3 border-t border-gray-200/80 dark:border-white/10 shrink-0">
          <Link
            href={langHref}
            onClick={(event) => {
              onClose();
              navigateStoreLocale(event, locale);
            }}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gray-50 dark:bg-white/[0.04] text-sm font-semibold text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-white/[0.08]"
          >
            {locale === 'en' ? 'ភាសាខ្មែរ' : 'English'}
          </Link>
          {mounted && (
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="min-h-11 rounded-xl bg-gray-50 dark:bg-white/[0.04] flex items-center justify-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-white/[0.08] shrink-0"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              {theme === 'dark'
                ? (isKm ? 'របៀបភ្លឺ' : 'Light')
                : (isKm ? 'របៀបងងឹត' : 'Dark')}
            </button>
          )}
        </div>
        </div>
      </div>
  );
}
