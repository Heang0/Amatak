'use client';

import CustomerAvatar from '@/components/store/CustomerAvatar';

import { activeStoreSection, isStorePath, storeNavPath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { navigateStoreLocale } from '@/lib/localeNavigation';
import { useTheme } from 'next-themes';
import { Moon, Sun, Menu, ShoppingBag, Search, Heart, ChevronDown, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import StoreSidebarMenu from '../../StoreSidebarMenu';
import StoreSearchModal from '../../StoreSearchModal';
import { useCartStore } from '@/lib/store/useCartStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';

interface Category {
  _id: string;
  name: string;
  slug: string;
  nameKm?: string;
}

export default function StoreTopNavFashionEditorial({ storeId, categories, storeName, storeLogo, primaryColor, slug, locale }: {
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
  const themeStyle = 'fashion-editorial';
  const logoUrl = storeLogo || '';

  const items = useCartStore(state => state.items);
  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const setDrawerOpen = useCartStore(state => state.setDrawerOpen);
  const favorites = useFavoritesStore(state => state.favorites);
  const totalFavorites = favorites.length;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Clean paths — middleware rewrites subdomain paths automatically
  const previewTheme = searchParams.get('theme');
  const previewColor = searchParams.get('color');

  const appendParams = (href: string) => {
    if (!previewTheme && !previewColor) return href;
    const url = new URL(href, 'http://localhost');
    if (previewTheme) url.searchParams.set('theme', previewTheme);
    if (previewColor) url.searchParams.set('color', previewColor);
    return `${url.pathname}${url.search}`;
  };

  const isPathRouting = isStorePath(pathname, slug);
  const basePath = isPathRouting ? `/${locale}${storePath(slug)}` : `/${locale}`;

  const homeHref = appendParams(basePath);
  const profileHref = appendParams(`${basePath}/profile`);
  const favoritesHref = appendParams(`${basePath}/favorites`);
  // isHome: either the root, /km, or the store path
  const route = storeNavPath(pathname || '', slug);
  const section = activeStoreSection(route);
  const isHome = section === 'home';
  const isProductsActive = section === 'products';
  const isPromotionsActive = section === 'promotions';
  const isCategoriesActive = section === 'categories';

  // Language toggle — swap locale prefix
  const langHref = (() => {
    let base = '';
    if (!pathname) {
      base = `/${locale === 'en' ? 'km' : 'en'}`;
    } else {
      const newLocale = locale === 'en' ? 'km' : 'en';
      if (pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`) {
        base = pathname.replace(`/${locale}`, `/${newLocale}`);
      } else {
        base = pathname === '/' ? `/${newLocale}` : `/${newLocale}${pathname}`;
      }
    }
    return appendParams(base);
  })();

  const getNavTheme = (theme: string, loc: string) => {
    switch (theme) {
      case 'neo-brutalism':
        return {
          base: `text-sm font-black ${loc === 'km' ? 'tracking-normal' : 'uppercase tracking-tight'} transition-all`,
          active: 'text-black dark:text-white border-b-[3px] border-black dark:border-white pb-0.5',
          inactive: 'text-gray-400 hover:text-black dark:hover:text-white'
        };

      case 'skincare-clean':
        return {
          base: `text-[13px] font-medium ${loc === 'km' ? 'tracking-normal' : 'uppercase tracking-widest'} transition-all`,
          active: 'text-[#222] dark:text-[#FFF] border-b border-[#222] dark:border-[#FFF] pb-1',
          inactive: 'text-[#999] hover:text-[#222] dark:hover:text-[#FFF]'
        };
      case 'default':
        return {
          base: `text-sm font-bold ${loc === 'km' ? 'tracking-normal' : ''} transition-colors`,
          active: 'text-gray-900 dark:text-white',
          inactive: 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
        };
      case 'skincare-clean':
        return {
          base: `text-xs font-medium uppercase tracking-widest transition-colors`,
          active: 'text-[#333] dark:text-[#E5E5E5]',
          inactive: 'text-[#888] hover:text-[#333] dark:hover:text-[#E5E5E5]'
        };
      case 'fashion-editorial':
      default:
        return {
          base: `text-sm font-normal tracking-normal transition-colors`,
          active: 'text-black dark:text-white underline underline-offset-8',
          inactive: 'text-gray-500'
        };
    }
  };

  const navTheme = getNavTheme(themeStyle, locale);

  let headerClass = "sticky top-0 z-50 ";
  {
    headerClass += "bg-white dark:bg-[#111] border-b border-gray-200 dark:border-gray-800";
  }

  return (
    <>
    <header className={headerClass}>

      {/* Top bar */}
      <div className="w-full lg:w-[68%] mx-auto h-16 xl:h-20 px-3 xl:px-4 grid grid-cols-[88px_minmax(0,1fr)_88px] xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center">

        {/* Mobile menu */}
        <button
          type="button"
          onClick={() => setIsSidebarOpen(true)}
          className="col-start-1 row-start-1 xl:hidden flex size-11 items-center justify-center"
          aria-label={locale === 'km' ? 'ម៉ឺនុយ' : 'Open menu'}
        >
          <Menu size={23} strokeWidth={1.4} />
        </button>

        {/* Mobile centered brand */}
        <Link
          href={homeHref}
          className="col-start-2 row-start-1 xl:hidden flex min-w-0 items-center justify-center"
        >
          {logoUrl ? (
            <img
              src={getOptimizedImageUrl(logoUrl, 150)}
              alt={storeName}
              className="h-9 max-w-full object-contain"
            />
          ) : (
            <span className="truncate text-xl font-medium uppercase tracking-[0.12em]">
              {storeName}
            </span>
          )}
        </Link>

        {/* Mobile actions */}
        <div className="col-start-3 row-start-1 flex xl:hidden items-center justify-end">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="flex size-11 items-center justify-center"
            aria-label="Search"
          >
            <Search size={21} strokeWidth={1.4} />
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="relative flex size-11 items-center justify-center"
            aria-label="Shopping bag"
          >
            <ShoppingBag size={21} strokeWidth={1.4} />
            {mounted && totalItems > 0 && (
              <span

                className="fashion-badge absolute top-0 right-0 min-w-4 h-4 px-1 rounded-full text-[9px] flex items-center justify-center"
              >
                {totalItems > 99 ? '99+' : totalItems}
              </span>
            )}
          </button>
        </div>

{/* DESKTOP Left: logo */}
        <Link href={homeHref} className="col-start-1 hidden xl:flex items-center gap-2 min-w-0">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={getOptimizedImageUrl(logoUrl, 150)} alt="" className="h-7 sm:h-8 max-w-[80px] object-contain shrink-0" />
          ) : null}
          <span className="text-xl xl:text-2xl font-medium uppercase tracking-[0.12em] truncate" >
            {storeName}
          </span>
        </Link>

        {/* DESKTOP Center: main nav */}
        <nav className="col-start-2 hidden xl:flex items-center gap-3 2xl:gap-6 justify-center">
          <Link
            href={homeHref}
            className={`${navTheme.base} ${isHome ? navTheme.active : navTheme.inactive}`}

          >
            {locale === 'km' ? 'ទំព័រដើម' : 'Home'}
          </Link>
          <Link
            href={appendParams(`${basePath}/products`)}
            className={`${navTheme.base} ${
              isProductsActive
                ? navTheme.active
                : navTheme.inactive
            }`}

          >
            {locale === 'km' ? 'ផលិតផល' : 'Collection'}
          </Link>
          <Link
            href={appendParams(`${basePath}/promotions`)}
            className={`${navTheme.base} ${
              isPromotionsActive
                ? navTheme.active
                : navTheme.inactive
            }`}

          >
            {locale === 'km' ? 'ប្រូម៉ូសិន' : 'Offers'}
          </Link>

          {/* Categories Dropdown */}
          <div className="relative inline-flex items-center group shrink-0">
            <Link
              href={appendParams(`${basePath}/categories`)}
              className={`flex items-center gap-1 py-2 ${navTheme.base} ${
                isCategoriesActive
                  ? navTheme.active
                  : navTheme.inactive
              }`}

            >
              <span>{locale === 'km' ? 'ប្រភេទ' : 'Categories'}</span>
              <ChevronDown size={13} className="group-hover:rotate-180 transition-transform duration-200" />
            </Link>

            {/* Dropdown Menu */}
            {categories.length > 0 && (
              <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 z-50 w-[220px] before:absolute before:inset-x-0 before:bottom-full before:h-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity duration-200">
                <div className="bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] rounded-none shadow-sm py-2 flex flex-col [overflow-wrap:anywhere]">
                  {categories.map((cat: any) => {
                    const isCatActive = pathname?.includes(`/category/${cat.slug}`);
                    return (
                      <Link
                        key={cat._id}
                        href={appendParams(`${basePath}/category/${cat.slug}`)}
                        className={`px-4 py-2 text-xs font-medium transition-colors ${
                          isCatActive
                            ? 'bg-stone-100 dark:bg-white/[0.06] text-black dark:text-white font-bold'
                            : 'text-gray-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-white/[0.04] hover:text-black dark:hover:text-white'
                        }`}
                      >
                        {locale === 'km' && cat.nameKm ? cat.nameKm : cat.name}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* DESKTOP Right: search + favorites + cart + account + theme + language */}
        <div className="col-start-3 justify-self-end hidden xl:flex items-center gap-0.5 shrink-0">
          <button onClick={() => setIsSearchOpen(true)} className="p-2 text-gray-800 dark:text-white hover:opacity-60 transition-opacity" title="Search">
            <Search size={18} strokeWidth={1.5} />
          </button>

          <Link href={favoritesHref} className="relative p-2 text-gray-800 dark:text-white hover:opacity-60 transition-opacity" title="Saved Items">
            <Heart size={18} strokeWidth={1.5} />
            {mounted && totalFavorites > 0 && (
              <span  className="fashion-badge absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 text-[8px] font-bold rounded-none flex items-center justify-center leading-none">
                {totalFavorites > 99 ? '99+' : totalFavorites}
              </span>
            )}
          </Link>

          <button onClick={() => setDrawerOpen(true)} className="relative p-2 text-gray-800 dark:text-white hover:opacity-60 transition-opacity" title="Shopping Bag">
            <ShoppingBag size={18} strokeWidth={1.5} />
            {mounted && totalItems > 0 && (
              <span
                 className="fashion-badge absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 text-[8px] font-bold rounded-none flex items-center justify-center leading-none shadow-xs"
              >
                {totalItems > 99 ? '99+' : totalItems}
              </span>
            )}
          </button>

          <Link href={profileHref} className="relative p-2 text-gray-800 dark:text-white hover:opacity-60 transition-opacity" title="Account">
            <CustomerAvatar><User size={18} strokeWidth={1.5} /></CustomerAvatar>
          </Link>

          <div className="flex items-center gap-2 pl-3 ml-1 border-l border-gray-200 dark:border-white/10">
            {mounted && (
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-1.5 text-gray-800 dark:text-white hover:opacity-60 transition-opacity"
                title="Theme Toggle"
              >
                {theme === 'dark' ? <Sun size={17} strokeWidth={1.5} /> : <Moon size={17} strokeWidth={1.5} />}
              </button>
            )}
            <a href={langHref} onClick={(event) => navigateStoreLocale(event, locale)} className="hover:opacity-60 transition-opacity p-1" title="Language Toggle">
              <span className="text-xs font-medium">{locale === 'en' ? 'KH' : 'EN'}</span>
            </a>
          </div>
        </div>

      </div>
    </header>

    {/* Sidebar */}
    <StoreSidebarMenu
      isOpen={isSidebarOpen}
      onClose={() => setIsSidebarOpen(false)}
      storeName={storeName}
      storeLogo={logoUrl}
      primaryColor={primaryColor}
      locale={locale}
      slug={slug}
      categories={categories}
      themeStyle={themeStyle}
    />

    {mounted && (
      <StoreSearchModal storeId={storeId}
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        themeStyle={themeStyle}
        slug={slug}
        locale={locale}
        primaryColor={primaryColor}
      />
    )}
    </>
  );
}
