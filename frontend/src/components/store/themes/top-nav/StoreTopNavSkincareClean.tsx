'use client';

import CustomerAvatar from '@/components/store/CustomerAvatar';

import { activeStoreSection, isStorePath, storeNavPath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { usePathname, useSearchParams } from 'next/navigation';
import { navigateStoreLocale } from '@/lib/localeNavigation';
import { useTheme } from 'next-themes';
import { Moon, Sun, Menu, ShoppingBag, Search, Heart, House, LayoutGrid, User, Tags, Shapes, ChevronDown } from 'lucide-react';
import { useEffect, useLayoutEffect, useState, useRef } from 'react';
import Link from 'next/link';
import StoreSidebarMenu from '../../StoreSidebarMenu';
import StoreSearchModal from '../../StoreSearchModal';
import { useCartStore } from '@/lib/store/useCartStore';
import { useFavoriteIds } from '@/lib/hooks/useFavoriteIds';
import Image from 'next/image';

interface Category {
  _id: string;
  name: string;
  slug: string;
  nameKm?: string;
}

export default function StoreTopNavSkincareClean({ storeId, categories, storeName, storeLogo, primaryColor, slug, locale }: {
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
  const favoriteIds = useFavoriteIds();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const favoriteCount = mounted ? favoriteIds.size : 0;
  const [open, setOpen] = useState('');
  const isSidebarOpen = open === 'mobile';
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const themeStyle: string = 'skincare-clean';
  const logoUrl = storeLogo || '';

  const drawerOpen = useCartStore(state => state.isDrawerOpen);
  const items = useCartStore(state => state.items);
  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const setDrawerOpen = useCartStore(state => state.setDrawerOpen);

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

  const homeHref = appendParams(basePath);
  const profileHref = appendParams(`${basePath}/profile`);
  const favoritesHref = appendParams(`${basePath}/favorites`);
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


  const km = locale === 'km';

  const [discounts, setDiscounts] = useState(0);
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const trigger = bar.current?.querySelector<HTMLElement>('[data-open-dropdown] > button');
    const panel = bar.current?.querySelector<HTMLElement>('[data-open-dropdown] > .skin-menu');
    if (!trigger || !panel) return;

    const viewport = window.visualViewport;
    const position = () => {
      const root = document.documentElement;
      const rem = parseFloat(getComputedStyle(root).fontSize);
      const leftEdge = (viewport?.offsetLeft ?? 0) + rem;
      const rightEdge = Math.min(root.clientWidth, (viewport?.offsetLeft ?? 0) + (viewport?.width ?? root.clientWidth)) - rem;
      panel.style.maxWidth = Math.max(0, rightEdge - leftEdge) + 'px';
      // Measure the rendered card without the previous correction after zoom or resize.
      panel.style.marginLeft = '0px';
      const rect = trigger.getBoundingClientRect();
      const card = panel.getBoundingClientRect();
      const centered = rect.left + (rect.width - card.width) / 2;
      const left = Math.max(leftEdge, Math.min(centered, rightEdge - card.width));
      panel.style.marginLeft = (left - card.left) + 'px';
      const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight);
      panel.style.maxHeight = 'min(20rem, ' + Math.max(0, bottom - card.top - rem) + 'px)';
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(bar.current!);
    observer.observe(trigger);
    observer.observe(panel);
    window.addEventListener('resize', position);
    viewport?.addEventListener('resize', position);
    viewport?.addEventListener('scroll', position);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', position);
      viewport?.removeEventListener('resize', position);
      viewport?.removeEventListener('scroll', position);
    };
  }, [open, discounts]);
  useEffect(() => {
    const controller = new AbortController();
    const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    fetch(api + '/api/products/store/' + encodeURIComponent(storeId) + '?limit=1&summary=1&discounted=1', {signal: controller.signal})
      .then(r => r.ok ? r.json() : null)
      .then(data => setDiscounts(data?.products?.[0]?.discountPercentage > 0 ? data.total : 0))
      .catch(() => {});
    return () => controller.abort();
  }, [storeId]);
  useEffect(() => {
    if (!open || open === 'mobile') return;
    const outside = (event: Event) => {
      const panel = bar.current?.querySelector('[data-open-dropdown]');
      if (!panel?.contains(event.target as Node)) setOpen('');
    };
    const breakpoint = window.matchMedia('(min-width: 1024px)');
    const close = () => setOpen('');
    breakpoint.addEventListener('change', close);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      breakpoint.removeEventListener('change', close);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);
  const current = (name: string) => section === name ? 'page' as const : undefined;
  const dropdown = (id: string, label: string, icon: React.ReactNode, content: React.ReactNode) => (
    <div className="relative" data-open-dropdown={open === id || undefined}>
      <button aria-label={label} aria-controls={open === id ? 'skin-dropdown-' + id : undefined} aria-current={id === 'categories' ? current('categories') : undefined} aria-expanded={open === id} onClick={() => setOpen(open === id ? '' : id)}>
        {icon}{id !== 'language' && <>{label}<ChevronDown className="!size-3" /></>}
      </button>
      {open === id && <div id={'skin-dropdown-' + id}
        className={`skin-menu absolute left-1/2 -translate-x-1/2 top-full z-50 mt-2 max-w-[calc(100vw-2rem)] max-h-80 overflow-y-auto overflow-x-hidden overscroll-contain rounded-2xl border border-[var(--line)] bg-[var(--paper)] py-2 text-sm shadow-lg [&_svg]:shrink-0 ${id === 'language' ? 'w-40' : 'w-60'}`}
        onClick={e => { if ((e.target as Element).closest('a,button')) setOpen(''); }}>{content}</div>}
    </div>
  );
  const categoriesLabel = km ? 'ប្រភេទ' : 'Categories';
  return (<>
    <header ref={bar} onKeyDown={e => { if (e.key === 'Escape') {
        bar.current?.querySelector<HTMLButtonElement>('[data-open-dropdown] > button')?.focus();
        setOpen('');
      } }}
      className="skin-nav sticky top-0 z-50 w-full">
      <div className="w-full lg:w-[68%] mx-auto px-3 flex items-center justify-between gap-2 h-16 md:h-20">
      <div className="flex items-center gap-1">
        <button aria-label={km ? 'ម៉ឺនុយ' : 'Menu'} aria-haspopup="dialog" aria-expanded={isSidebarOpen}
          aria-controls={isSidebarOpen ? 'skin-mobile-menu' : undefined} className="size-10 rounded-xl hover:bg-[var(--wash)] lg:!hidden flex items-center justify-center" onClick={() => setOpen('mobile')}><Menu /></button>
        <Link prefetch={false} href={homeHref} aria-label={storeName} className="skin-logo">
          {logoUrl ? <Image width={52} height={52} unoptimized src={getOptimizedImageUrl(logoUrl, 150)} alt={storeName} className="size-full object-contain" /> : storeName.slice(0, 2)}
        </Link>
      </div>
      <nav className="hidden lg:flex items-center gap-3 xl:gap-4 2xl:gap-6 text-sm font-medium lg:max-xl:[&>a>svg]:hidden lg:max-xl:[&>div>button>svg:first-child:not(:last-child)]:hidden">
        <Link aria-current={current('home')} prefetch={route === '' ? false : null} href={homeHref}><House />{km ? 'ទំព័រដើម' : 'Home'}</Link>
        <Link aria-current={current('products')} prefetch={route === '/products' ? false : null} href={appendParams(basePath + '/products')}><LayoutGrid />{km ? 'ផលិតផល' : 'Products'}</Link>
        <Link aria-current={current('promotions')} prefetch={false} href={appendParams(basePath + '/promotions')}><Tags />{km ? 'បញ្ចុះតម្លៃ' : 'Discounts'}{discounts > 0 && <small>{discounts}</small>}</Link>
        {dropdown('categories', categoriesLabel, <Shapes />, <>
          <Link aria-current={route === '/categories' ? 'page' : undefined} href={appendParams(basePath + '/categories')}>{km ? 'ប្រភេទទាំងអស់' : 'All categories'}</Link>
          {categories.map(cat => <Link aria-current={route === '/category/' + cat.slug ? 'page' : undefined} key={cat._id} href={appendParams(basePath + '/category/' + cat.slug)}>{km && cat.nameKm || cat.name}</Link>)}
        </>)}
        {dropdown('more', km ? 'ផ្សេងៗ' : 'More', null, <>
          <Link prefetch={false} href={appendParams(basePath + '/products')}>{km ? 'មកដល់ថ្មី' : 'New arrivals'}</Link>
          <Link href={appendParams(basePath + '/products/best-sellers')}>{km ? 'លក់ដាច់' : 'Best sellers'}</Link>
          <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun /> : <Moon />}{km ? 'ប្តូរពន្លឺ' : 'Toggle theme'}</button>
        </>)}
      </nav>
      <div className="skin-tools flex items-center">
        <button aria-expanded={isSearchOpen} aria-label="Search" onClick={() => setIsSearchOpen(true)}><Search /></button>
        <a
          href={langHref}
          onClick={event => navigateStoreLocale(event, locale)}
          aria-label={km ? 'Switch to English' : 'Switch to Khmer'}
          title={km ? 'Switch to English' : 'Switch to Khmer'}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://flagcdn.com/w40/${km ? 'kh' : 'us'}.png`}
            alt={km ? 'Khmer' : 'English'}
            className="w-5 h-auto rounded-sm shadow-xs"
          />
        </a>
        <Link className="relative" aria-current={current('favorites')} href={favoritesHref} prefetch={false}
          aria-label={`${km ? 'សំណព្វ' : 'Wishlist'} (${favoriteCount})`}>
          <Heart />
          {favoriteCount > 0 && <small>{favoriteCount}</small>}
        </Link>
        <button className="relative" onClick={() => setDrawerOpen(true)} aria-expanded={drawerOpen} aria-current={current('cart')} aria-label="Cart"><ShoppingBag />{mounted && totalItems > 0 && <small>{totalItems}</small>}</button>
        <Link aria-current={current('profile')} href={profileHref} prefetch={false} aria-label="Profile"><CustomerAvatar><User /></CustomerAvatar></Link>
      </div>
      </div>
    </header>
    {/* Sidebar */}
    {isSidebarOpen && <StoreSidebarMenu
      isOpen={isSidebarOpen}
      onClose={() => setOpen('')}
      storeName={storeName}
      storeLogo={logoUrl}
      primaryColor={primaryColor}
      locale={locale}
      slug={slug}
      categories={categories}
      themeStyle={themeStyle}
    />}

    {isSearchOpen && (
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
