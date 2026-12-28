'use client';

import CustomerAvatar from '@/components/store/CustomerAvatar';

import { activeStoreSection, isStorePath, storeNavPath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { usePathname, useSearchParams } from 'next/navigation';
import { navigateStoreLocale } from '@/lib/localeNavigation';
import { Menu, Search, Heart, ShoppingBag, ChevronDown, User, Sun, Moon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useCallback, useEffect, useState } from 'react';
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

export default function StoreTopNavSoftRounded({ storeId,
  categories,
  storeName,
  storeLogo,
  primaryColor,
  slug,
  locale,
}: {
  storeId: string;
  categories: Category[];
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
  const logoUrl = storeLogo || '';
  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);

  const items = useCartStore((state) => state.items);
  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const setDrawerOpen = useCartStore((state) => state.setDrawerOpen);
  const favorites = useFavoritesStore((state) => state.favorites);
  const totalFavorites = favorites.length;

  useEffect(() => {
    setMounted(true);
  }, []);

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

  const route = storeNavPath(pathname || '', slug);
  const section = activeStoreSection(route);
  const isHome = section === 'home';
  const isProductsActive = section === 'products';
  const isPromotionsActive = section === 'promotions';
  const isCategoriesActive = section === 'categories';

  const langHref = (() => {
    const newLocale = locale === 'en' ? 'km' : 'en';
    let base = `/${newLocale}`;
    if (pathname && pathname.startsWith(`/${locale}`)) {
      base = pathname.replace(`/${locale}`, `/${newLocale}`);
    }
    return appendThemeParams(base, searchParams);
  })();

  const desktopLinkClass = (active: boolean) =>
    `px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap border-b-2 ${
      active
        ? 'border-current'
        : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
    }`;

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-white/95 dark:bg-[#0D0F14]/95 backdrop-blur-md border-b border-gray-200/70 dark:border-white/10">
        <div className="grid w-full mx-auto h-16 px-3 lg:w-[68%] grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_auto_auto] xl:gap-5 items-center gap-2">
          {/* Left: Mobile Circular Hamburger + Brand Logo & Title */}
          <div className="col-start-1 flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              data-soft-menu-trigger
              onClick={() => setIsSidebarOpen((open) => !open)}
              aria-expanded={isSidebarOpen}
              aria-controls={isSidebarOpen ? 'soft-rounded-mobile-menu' : undefined}
              className="lg:hidden w-10 h-10 rounded-full bg-gray-100 dark:bg-white/[0.06] flex items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors shrink-0"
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
              <span className="text-sm sm:text-base md:text-lg font-semibold tracking-tight text-black dark:text-white truncate">
                {storeName}
              </span>
            </Link>
          </div>

          {/* Center: Laptop / Desktop Pill Navigation */}
          <nav className="col-start-2 hidden lg:flex items-center gap-1 xl:gap-5">
            <Link href={homeHref} className={desktopLinkClass(isHome)} style={isHome ? { color: accentColor, borderColor: accentColor } : undefined}>
              {isKm ? 'ទំព័រដើម' : 'Home'}
            </Link>
            <Link href={productsHref} className={desktopLinkClass(Boolean(isProductsActive))} style={isProductsActive ? { color: accentColor, borderColor: accentColor } : undefined}>
              {isKm ? 'ផលិតផលទាំងអស់' : 'All Products'}
            </Link>
            <Link href={promotionsHref} className={desktopLinkClass(Boolean(isPromotionsActive))} style={isPromotionsActive ? { color: accentColor, borderColor: accentColor } : undefined}>
              {isKm ? 'ប្រូម៉ូសិន' : 'Promotions'}
            </Link>

            {categories.filter((c) => !c.parentCategory).length > 0 && (
              <div className="relative group">
                <Link
                  href={categoriesHref}
                  className={`${desktopLinkClass(Boolean(isCategoriesActive))} inline-flex items-center gap-1`}
                  style={isCategoriesActive ? { color: accentColor, borderColor: accentColor } : undefined}
                >
                  <span>{isKm ? 'ប្រភេទ' : 'Categories'}</span>
                  <ChevronDown size={14} className="transition-transform duration-200 group-hover:rotate-180" />
                </Link>
                <div className="absolute top-full left-1/2 -translate-x-1/2 pt-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50">
                  <div className="bg-white dark:bg-[#14171F] border border-gray-200/80 dark:border-white/10 rounded-2xl p-2 min-w-[220px] flex flex-col gap-0.5 shadow-lg">
                    {categories
                      .filter((c) => !c.parentCategory)
                      .map((cat) => {
                        const isCatActive = pathname?.includes(`/category/${cat.slug}`);
                        return (
                          <div key={cat._id}>
                            <Link
                              href={appendThemeParams(`${basePath}/category/${cat.slug}`, searchParams)}
                              className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                                isCatActive
                                  ? 'bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white'
                                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/[0.05] hover:text-gray-900 dark:hover:text-white'
                              }`}
                              style={isCatActive ? { color: accentColor } : undefined}
                            >
                              {isKm && cat.nameKm ? cat.nameKm : cat.name}
                            </Link>
                            {categories
                              .filter((child) => child.parentCategory === cat._id)
                              .map((child) => (
                                <Link
                                  key={child._id}
                                  href={appendThemeParams(`${basePath}/category/${child.slug}`, searchParams)}
                                  className="block px-3.5 py-1.5 pl-7 rounded-xl text-xs text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/[0.05] hover:text-gray-900 dark:hover:text-white"
                                >
                                  {isKm && child.nameKm ? child.nameKm : child.name}
                                </Link>
                              ))}
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}
          </nav>

          {/* Right: Circular Outline Icon Buttons (Search, Wishlist, Bag with badge + desktop Account/Theme/Lang) */}
          <div className="col-start-2 lg:col-start-3 justify-self-end flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className={(isHome ? 'hidden lg:flex ' : 'flex ') + 'w-10 h-10 rounded-full bg-gray-100 dark:bg-white/[0.06] items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors'}
              aria-label={isKm ? 'ស្វែងរក' : 'Search'}
            >
              <Search size={18} strokeWidth={1.9} />
            </button>

            <Link
              href={favoritesHref}
              className="relative w-10 h-10 rounded-full bg-gray-100 dark:bg-white/[0.06] flex items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
              aria-label="Wishlist"
            >
              <Heart size={18} strokeWidth={1.9} style={{ color: accentColor }} />
              {mounted && totalFavorites > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold flex items-center justify-center"
                  style={{ backgroundColor: accentColor, color: contrastText }}
                >
                  {totalFavorites}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="relative w-10 h-10 rounded-full bg-gray-100 dark:bg-white/[0.06] flex items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
              aria-label="Shopping Bag"
            >
              <ShoppingBag size={18} strokeWidth={1.9} />
              {mounted && totalItems > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold flex items-center justify-center"
                  style={{ backgroundColor: accentColor, color: contrastText }}
                >
                  {totalItems}
                </span>
              )}
            </button>

            <Link
              href={profileHref}
              className="hidden xl:flex w-10 h-10 rounded-full bg-gray-100 dark:bg-white/[0.06] items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
              aria-label="Account"
            >
              <CustomerAvatar><User size={18} strokeWidth={1.9} /></CustomerAvatar>
            </Link>

            {mounted && (
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="hidden xl:flex w-10 h-10 rounded-full bg-gray-100 dark:bg-white/[0.06] items-center justify-center text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun size={17} strokeWidth={1.9} /> : <Moon size={17} strokeWidth={1.9} />}
              </button>
            )}

            <Link
              href={langHref}
              onClick={(event) => navigateStoreLocale(event, locale)}
              className="hidden xl:flex w-10 h-10 rounded-full bg-gray-100 dark:bg-white/[0.06] items-center justify-center hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
              aria-label={locale === 'en' ? 'Switch to Khmer' : 'Switch to English'}
              title={locale === 'en' ? 'Switch to Khmer' : 'Switch to English'}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={locale === 'en' ? 'https://flagcdn.com/w40/us.png' : 'https://flagcdn.com/w40/kh.png'}
                alt={locale === 'en' ? 'English' : 'Khmer'}
                className="w-5 h-auto rounded-sm"
              />
            </Link>
          </div>
        </div>
      </header>

      {isHome && (
        <div className="mx-auto w-full px-3 pt-3 lg:hidden">
          <button type="button" onClick={() => setIsSearchOpen(true)}
            className="flex min-h-11 w-full items-center gap-3 rounded-full bg-gray-100 px-4 text-sm text-gray-600 transition-colors hover:bg-gray-200 dark:bg-white/[0.07] dark:text-gray-300">
            <Search size={18} aria-hidden="true" />
            {isKm ? 'ស្វែងរកទំនិញក្នុងហាង' : 'Search this store'}
          </button>
        </div>
      )}

      <StoreSidebarMenu
        id="soft-rounded-mobile-menu"
        isOpen={isSidebarOpen}
        onClose={closeSidebar}
        storeName={storeName}
        storeLogo={logoUrl}
        primaryColor={accentColor}
        locale={locale}
        slug={slug}
        categories={categories}
        themeStyle="soft-rounded"
      />

      <StoreSearchModal storeId={storeId}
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
