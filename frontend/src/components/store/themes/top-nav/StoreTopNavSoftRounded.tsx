'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { usePathname, useSearchParams } from 'next/navigation';
import { navigateStoreLocale } from '@/lib/localeNavigation';
import { Menu, Search, Heart, ShoppingBag, ChevronDown, User, Sun, Moon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import StoreSidebarMenu from '../../StoreSidebarMenu';
import StoreSearchModal from '../../StoreSearchModal';
import { useCartStore } from '@/lib/store/useCartStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { appendThemeParams, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';

interface Category {
  _id: string;
  name: string;
  slug: string;
  nameKm?: string;
  parentCategory?: string | null;
}

export default function StoreTopNavSoftRounded({
  storeName,
  storeLogo,
  primaryColor,
  slug,
  locale,
}: {
  storeName: string;
  storeLogo?: string;
  primaryColor: string;
  slug: string;
  locale: string;
  initialThemeStyle?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [logoUrl, setLogoUrl] = useState(storeLogo || '');

  const items = useCartStore((state) => state.items);
  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const setDrawerOpen = useCartStore((state) => state.setDrawerOpen);
  const favorites = useFavoritesStore((state) => state.favorites);
  const totalFavorites = favorites.length;

  useEffect(() => {
    setMounted(true);
    const loadStoreMeta = async () => {
      try {
        const storeRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${slug}`);
        if (!storeRes.ok) return;
        const store = await storeRes.json();
        if (store.branding?.logoUrl) setLogoUrl(store.branding.logoUrl);

        const catRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/categories/store/${store._id}`);
        if (catRes.ok) {
          const cats = await catRes.json();
          setCategories(cats || []);
        }
      } catch {
        // silent
      }
    };
    loadStoreMeta();
  }, [slug]);

  const isPathRouting = isStorePath(pathname, slug);
  const basePath = isPathRouting ? `/${locale}${storePath(slug)}` : `/${locale}`;
  const isKm = locale === 'km';
  const homeHref = appendThemeParams(basePath, searchParams);
  const productsHref = appendThemeParams(`${basePath}/products`, searchParams);
  const promotionsHref = appendThemeParams(`${basePath}/promotions`, searchParams);
  const categoriesHref = appendThemeParams(`${basePath}/categories`, searchParams);
  const favoritesHref = appendThemeParams(`${basePath}/favorites`, searchParams);
  const profileHref = appendThemeParams(`${basePath}/profile`, searchParams);
  const accentColor = searchParams?.get('color') || primaryColor || '#111111';
  const contrastText = getContrastTextColor(accentColor);

  const isCategoryPage = pathname?.includes('/category/');
  const isHome =
    (pathname === `/${locale}` ||
      pathname === '/' ||
      pathname === `/${locale}/` ||
      pathname === basePath ||
      pathname === `${basePath}/`) &&
    !isCategoryPage;
  const isProductsActive =
    pathname?.endsWith('/products') || pathname?.endsWith('/products/') || pathname?.includes('/product/');
  const isPromotionsActive = pathname?.endsWith('/promotions') || pathname?.endsWith('/promotions/');
  const isCategoriesActive =
    pathname?.endsWith('/categories') || pathname?.endsWith('/categories/') || isCategoryPage;

  const langHref = (() => {
    const newLocale = locale === 'en' ? 'km' : 'en';
    let base = `/${newLocale}`;
    if (pathname && pathname.startsWith(`/${locale}`)) {
      base = pathname.replace(`/${locale}`, `/${newLocale}`);
    }
    return appendThemeParams(base, searchParams);
  })();

  const desktopLinkClass = (active: boolean) =>
    `px-3.5 py-2 rounded-full text-sm font-semibold transition-colors whitespace-nowrap ${
      active
        ? 'bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white'
        : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/[0.05]'
    }`;

  return (
    <>
      <header className="sticky top-0 z-50 bg-white dark:bg-[#0D0F14] border-b border-gray-200/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Left: Mobile Circular Hamburger + Brand Logo & Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden w-10 h-10 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] flex items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors shrink-0"
              aria-label="Open menu"
            >
              <Menu size={18} strokeWidth={2} />
            </button>

            <Link href={homeHref} className="flex items-center gap-2.5 min-w-0">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={getOptimizedImageUrl(logoUrl, 150)}
                  alt=""
                  className="w-8 h-8 md:w-9 md:h-9 rounded-full object-cover border border-gray-200 dark:border-white/10 shrink-0"
                />
              ) : (
                <div
                  className="w-8 h-8 md:w-9 md:h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                  style={{ backgroundColor: accentColor, color: contrastText }}
                >
                  {storeName.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="text-base md:text-lg font-bold tracking-tight text-black dark:text-white truncate">
                {storeName}
              </span>
            </Link>
          </div>

          {/* Center: Laptop / Desktop Pill Navigation */}
          <nav className="hidden lg:flex items-center gap-1.5">
            <Link href={homeHref} className={desktopLinkClass(isHome)}>
              {isKm ? 'ទំព័រដើម' : 'Home'}
            </Link>
            <Link href={productsHref} className={desktopLinkClass(Boolean(isProductsActive))}>
              {isKm ? 'ផលិតផលទាំងអស់' : 'All Products'}
            </Link>
            <Link href={promotionsHref} className={desktopLinkClass(Boolean(isPromotionsActive))}>
              {isKm ? 'ប្រូម៉ូសិន' : 'Promotions'}
            </Link>

            {categories.filter((c) => !c.parentCategory).length > 0 && (
              <div className="relative group">
                <Link
                  href={categoriesHref}
                  className={`${desktopLinkClass(Boolean(isCategoriesActive))} inline-flex items-center gap-1`}
                >
                  <span>{isKm ? 'ប្រភេទ' : 'Categories'}</span>
                  <ChevronDown size={14} className="transition-transform duration-200 group-hover:rotate-180" />
                </Link>
                <div className="absolute top-full left-0 pt-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50">
                  <div className="bg-white dark:bg-[#14171F] border border-gray-200/80 dark:border-white/10 rounded-[20px] p-2 min-w-[220px] flex flex-col gap-0.5">
                    {categories
                      .filter((c) => !c.parentCategory)
                      .map((cat) => {
                        const isCatActive = pathname?.includes(`/category/${cat.slug}`);
                        return (
                          <Link
                            key={cat._id}
                            href={appendThemeParams(`${basePath}/category/${cat.slug}`, searchParams)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                              isCatActive
                                ? 'bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white font-bold'
                                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/[0.05] hover:text-gray-900 dark:hover:text-white'
                            }`}
                          >
                            {isKm && cat.nameKm ? cat.nameKm : cat.name}
                          </Link>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}
          </nav>

          {/* Right: Circular Outline Icon Buttons (Search, Wishlist, Bag with badge + desktop Account/Theme/Lang) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="w-10 h-10 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] flex items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
              aria-label="Search"
            >
              <Search size={18} strokeWidth={1.9} />
            </button>

            <Link
              href={favoritesHref}
              className="relative w-10 h-10 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] flex items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
              aria-label="Wishlist"
            >
              <Heart size={18} strokeWidth={1.9} style={{ color: accentColor }} />
              {mounted && totalFavorites > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
                  style={{ backgroundColor: accentColor, color: contrastText }}
                >
                  {totalFavorites}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="relative w-10 h-10 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] flex items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
              aria-label="Shopping Bag"
            >
              <ShoppingBag size={18} strokeWidth={1.9} />
              {mounted && totalItems > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
                  style={{ backgroundColor: accentColor, color: contrastText }}
                >
                  {totalItems}
                </span>
              )}
            </button>

            <Link
              href={profileHref}
              className="hidden lg:flex w-10 h-10 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
              aria-label="Account"
            >
              <User size={18} strokeWidth={1.9} />
            </Link>

            {mounted && (
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="hidden lg:flex w-10 h-10 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun size={17} strokeWidth={1.9} /> : <Moon size={17} strokeWidth={1.9} />}
              </button>
            )}

            <Link
              href={langHref}
              onClick={(event) => navigateStoreLocale(event, locale)}
              className="hidden lg:flex h-10 px-3.5 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-white/[0.04] items-center justify-center text-xs font-bold text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
            >
              {locale === 'en' ? 'KM' : 'EN'}
            </Link>
          </div>
        </div>
      </header>

      <StoreSidebarMenu
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        storeName={storeName}
        storeLogo={logoUrl}
        primaryColor={accentColor}
        locale={locale}
        slug={slug}
        categories={categories}
        themeStyle="soft-rounded"
      />

      <StoreSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        slug={slug}
        locale={locale}
        primaryColor={accentColor}
        themeStyle="soft-rounded"
      />
    </>
  );
}
