'use client';

import CustomerAvatar from '@/components/store/CustomerAvatar';

import { activeStoreSection, isStorePath, storeNavPath, storePath } from '@/lib/storePath';
import Link from 'next/link';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';
import { Home, User, Search, ShoppingBag, Tag } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import StoreSearchModal from './StoreSearchModal';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

export default function StoreBottomNav({ storeId, locale, primaryColor, slug, initialThemeStyle }: {
  locale: string;
  primaryColor: string;
  storeId: string;
  slug: string;
  initialThemeStyle?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const themeStyle = useResolvedThemeStyle(slug, initialThemeStyle);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const scrollToTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
  };

  const handleItemClick = (e: React.MouseEvent, isItemActive: boolean, customClick?: () => void) => {
    const now = Date.now();
    const isDoubleTap = now - lastTapRef.current < 350;
    lastTapRef.current = now;

    if (customClick) {
      customClick();
      return;
    }

    if (isItemActive) {
      e.preventDefault();
      // If already at or near the top, trigger instant refresh (like Instagram/Twitter app)
      if (typeof window !== 'undefined' && window.scrollY <= 60) {
        scrollToTop();
      } else {
        scrollToTop();
      }
      return;
    }

    if (isDoubleTap) {
      scrollToTop();
    }
  };

  // Hide on cart page; soft-rounded uses the shared bottom navigation.
  if (pathname?.includes('/cart')) return null;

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

  const route = storeNavPath(pathname, slug);
  const section = activeStoreSection(route);
  const isPathRouting = isStorePath(pathname, slug);
  const basePath = isPathRouting ? `/${locale}${storePath(slug)}` : `/${locale}`;

  // Also support paths that don't include the locale in the pathname (dev hosts, rewrites)
  const storePathNoLocale = `${storePath(slug)}`;

  const homeHref = appendParams(basePath);
  const productsHref = appendParams(`${basePath}/products`);
  const promotionsHref = appendParams(`${basePath}/promotions`);
  const profileHref = appendParams(`${basePath}/profile`);

  const t = (en: string, km: string) => locale === 'km' ? km : en;

  const navItems: {
    label: string;
    href?: string;
    onClick?: () => void;
    icon: typeof Home;
    isActive: boolean;
    badge?: number;
  }[] = [
    {
      label: t('Home', 'ទំព័រដើម'),
      href: homeHref,
      icon: Home,
      isActive: pathname === `/${locale}` || pathname === `/${locale}/` || pathname === '/' || pathname === basePath || pathname === `${basePath}/` || pathname === storePathNoLocale || pathname === `${storePathNoLocale}/`,
    },
    {
      label: t('Products', 'ផលិតផល'),
      href: productsHref,
      icon: ShoppingBag,
      // Consider product list and individual product pages as active for Products
      isActive: pathname?.includes('/product') || pathname?.endsWith('/products') || pathname?.endsWith('/products/'),
    },
    {
      label: t('Search', 'ស្វែងរក'),
      onClick: () => setIsSearchOpen(true),
      icon: Search,
      isActive: isSearchOpen,
    },
    {
      label: t('Promotions', 'ប្រូម៉ូសិន'),
      href: promotionsHref,
      icon: Tag,
      isActive: pathname?.endsWith('/promotions') || pathname?.endsWith('/promotions/'),
    },
    {
      label: t('Account', 'គណនី'),
      href: profileHref,
      icon: User,
      isActive: pathname?.includes('/profile'),
    },
  ];

  const soft = themeStyle === 'soft-rounded';
  const skin = themeStyle === 'skincare-clean';
  const fashion = themeStyle === 'fashion-editorial';
  const activeColor = fashion ? previewColor || primaryColor : soft || skin ? primaryColor : undefined;
  const navClass = `fixed bottom-0 z-50 md:hidden select-none touch-manipulation ${skin
    ? 'left-0 right-0 border-t border-gray-200/80 bg-white/95 backdrop-blur-xl dark:border-white/10 dark:bg-[#111318]/95'
    : `left-0 right-0 ${soft
      ? 'rounded-t-[22px] border-t border-gray-200/80 bg-white/95 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0D0F14]/95 dark:shadow-[0_-4px_20px_rgba(0,0,0,0.35)]'
      : 'bg-white/95 dark:bg-[#111318]/95 backdrop-blur-lg border-t border-gray-200/80 dark:border-white/[0.08] shadow-[0_-4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.4)]'}`}`;

  return (
    <>
      <nav 
        className={navClass}
        data-skin-bottom={themeStyle === 'skincare-clean' || undefined}
        onDoubleClick={scrollToTop}
        style={skin
          ? { paddingBottom: 'env(safe-area-inset-bottom, 0px)' }
          : soft
            ? { paddingBottom: 'env(safe-area-inset-bottom, 0px)' }
          : { paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 4px)' }}
      >
        <div className={`grid grid-cols-5 ${soft
          ? 'h-16 w-full px-1 items-stretch'
          : skin
            ? 'h-[52px] w-full max-w-md mx-auto px-2 items-stretch'
            : 'h-14 w-full max-w-md mx-auto px-1 items-stretch'}`}>
          {navItems.map((item) => {
            const target = item.href ? storeNavPath(item.href, slug) : null;
            const isItemActive = skin || fashion
              ? (isSearchOpen ? !!item.onClick : target !== null && activeStoreSection(target) === section)
              : item.isActive;
            const itemClass = `flex flex-col items-center justify-center relative w-full h-full ${skin ? 'py-0' : 'py-1'} text-center transition-all touch-manipulation active:scale-95 select-none ${
              isItemActive 
                ? soft
                  ? 'font-semibold'
                  : skin ? 'font-semibold' : 'text-black dark:text-white font-bold'
                : 'text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white'
            }`;
            const iconContainerClass = `relative flex items-center justify-center ${skin || soft
              ? `h-8 w-10 rounded-full transition-colors ${isItemActive && skin ? 'bg-[var(--wash)]' : ''}`
              : ''}`;
            const activeStyle = isItemActive && activeColor ? { color: activeColor } : undefined;
            const iconContainerStyle = isItemActive && soft && activeColor
              ? { backgroundColor: `color-mix(in srgb, ${activeColor} 16%, transparent)` }
              : undefined;

            return item.onClick ? (
              <button
                key={item.label}
                onClick={(e) => handleItemClick(e, isItemActive, item.onClick)}
                className={itemClass}
                style={activeStyle}
                aria-expanded={isSearchOpen}
                type="button"
              >
                <div className={iconContainerClass} style={iconContainerStyle}>
                  <item.icon size={skin ? 20 : 19} strokeWidth={isItemActive ? 2.3 : 1.6} />
                  {mounted && (item.badge ?? 0) > 0 && (
                    <span className="absolute -top-1.5 -right-3 min-w-[14px] h-3.5 px-0.5 text-[8px] font-bold bg-black text-white dark:bg-white dark:text-black flex items-center justify-center rounded-none shadow-xs">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className={`${skin ? 'text-[9px] mt-0.5' : soft ? 'text-xs mt-0.5' : 'text-[10px] mt-1'} leading-tight max-w-full px-0.5 truncate ${locale === 'km' ? 'tracking-normal font-medium' : soft ? 'font-semibold' : 'uppercase tracking-wider font-semibold'}`}>
                  {item.label}
                </span>
              </button>
            ) : (
              <Link
                key={item.label}
                href={item.href!}
                prefetch={item.href === homeHref || item.href === productsHref || item.href === promotionsHref || item.href === profileHref}
                aria-current={isItemActive ? (route === target ? "page" : "location") : undefined}
                onClick={(e) => handleItemClick(e, route === target)}
                className={itemClass}
                style={activeStyle}
              >
                <div className={iconContainerClass} style={iconContainerStyle}>
                  {item.href === profileHref ? <CustomerAvatar size={20}><item.icon size={skin ? 20 : 19} strokeWidth={isItemActive ? 2.3 : 1.6} /></CustomerAvatar> : <item.icon size={skin ? 20 : 19} strokeWidth={isItemActive ? 2.3 : 1.6} />}
                  {mounted && (item.badge ?? 0) > 0 && (
                    <span className="absolute -top-1.5 -right-3 min-w-[14px] h-3.5 px-0.5 text-[8px] font-bold bg-black text-white dark:bg-white dark:text-black flex items-center justify-center rounded-none shadow-xs">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className={`${skin ? 'text-[9px] mt-0.5' : soft ? 'text-xs mt-0.5' : 'text-[10px] mt-1'} leading-tight max-w-full px-0.5 truncate ${locale === 'km' ? 'tracking-normal font-medium' : soft ? 'font-semibold' : 'uppercase tracking-wider font-semibold'}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {mounted && (
        <StoreSearchModal
          storeId={storeId}
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
          slug={slug}
          locale={locale}
          primaryColor={primaryColor}
        />
      )}
    </>
  );
}
