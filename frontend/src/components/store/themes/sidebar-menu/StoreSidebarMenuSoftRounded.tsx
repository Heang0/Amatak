'use client';

import CustomerAvatar from '@/components/store/CustomerAvatar';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { X, Moon, Sun, Heart, ChevronDown, ShoppingBag, User, Home, Grid, Tag } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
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
  isOpen,
  onClose,
  storeName,
  storeLogo,
  primaryColor,
  locale,
  slug,
  categories = [],
}: {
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
  const favorites = useFavoritesStore((state) => state.favorites);
  const isKm = locale === 'km';

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const isPathRouting = isStorePath(pathname, slug);
  const basePath = isPathRouting ? `/${locale}${storePath(slug)}` : `/${locale}`;

  const homeHref = appendThemeParams(basePath, searchParams);
  const productsHref = appendThemeParams(`${basePath}/products`, searchParams);
  const promotionsHref = appendThemeParams(`${basePath}/promotions`, searchParams);
  const cartHref = appendThemeParams(`${basePath}/cart`, searchParams);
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
    'flex items-center gap-3 px-4 py-2.5 sm:py-3 rounded-2xl text-base sm:text-lg font-semibold text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/[0.06] border border-transparent hover:border-gray-200/80 dark:hover:border-white/10 transition-colors';

  return (
    <div className="fixed inset-0 z-[100] bg-white dark:bg-[#0D0F14] flex flex-col w-full h-full overflow-hidden">
      <div className="w-full max-w-2xl mx-auto h-full flex flex-col overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-gray-200/80 dark:border-white/10 flex items-center justify-between shrink-0">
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

        <nav className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-1">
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
                className="w-full flex items-center justify-between px-4 py-2.5 sm:py-3 text-base sm:text-lg font-semibold text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/[0.04]"
              >
                <span>{isKm ? 'ប្រភេទទំនិញ' : 'Categories'}</span>
                <ChevronDown size={16} className={`transition-transform ${isCategoriesOpen ? 'rotate-180' : ''}`} />
              </button>
              {isCategoriesOpen && (
                <div className="px-3 pb-3 space-y-1 max-h-60 overflow-y-auto">
                  {categories
                    .filter((c) => !c.parentCategory)
                    .map((cat) => (
                      <Link
                        key={cat._id}
                        href={appendThemeParams(`${basePath}/category/${cat.slug}`, searchParams)}
                        onClick={onClose}
                        className="block px-3 py-2 rounded-xl text-sm sm:text-base font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10"
                      >
                        {isKm && cat.nameKm ? cat.nameKm : cat.name}
                      </Link>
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

          <Link href={cartHref} onClick={onClose} className={navItemClass}>
            <ShoppingBag size={18} />
            <span>{isKm ? 'កន្ត្រកទំនិញ' : 'Shopping Bag'}</span>
          </Link>

          <Link href={profileHref} onClick={onClose} className={navItemClass}>
            <CustomerAvatar><User size={18} /></CustomerAvatar>
            <span>{isKm ? 'គណនីរបស់ខ្ញុំ' : 'Account'}</span>
          </Link>
        </nav>

        <div className="px-4 sm:px-6 py-4 border-t border-gray-200/80 dark:border-white/10 flex items-center gap-2 shrink-0">
          <Link
            href={langHref}
            onClick={(event) => {
              onClose();
              navigateStoreLocale(event, locale);
            }}
            className="flex-1 py-2.5 px-4 rounded-full border border-gray-200 dark:border-white/15 text-sm sm:text-base font-semibold text-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/5"
          >
            {locale === 'en' ? 'ភាសាខ្មែរ' : 'English'}
          </Link>
          {mounted && (
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="w-10 h-10 rounded-full border border-gray-200 dark:border-white/15 flex items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/5 shrink-0"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
