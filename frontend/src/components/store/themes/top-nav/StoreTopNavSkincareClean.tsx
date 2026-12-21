'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { usePathname, useSearchParams } from 'next/navigation';
import { navigateStoreLocale } from '@/lib/localeNavigation';
import { useTheme } from 'next-themes';
import { Moon, Sun, Menu, ShoppingBag, Search, Heart, House, LayoutGrid, User, Tags, Shapes, ChevronDown, Languages } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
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
  const [mounted, setMounted] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const themeStyle: string = 'skincare-clean';
  const logoUrl = storeLogo || '';

  const items = useCartStore(state => state.items);
  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const setDrawerOpen = useCartStore(state => state.setDrawerOpen);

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
  const [open, setOpen] = useState('');
  const bar = useRef<HTMLElement>(null);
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
    const outside = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) setOpen('');
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  const dropdown = (id: string, label: string, icon: React.ReactNode, content: React.ReactNode) => (
    <div className="relative" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(''); }}>
      <button aria-label={label} aria-expanded={open === id} onClick={() => setOpen(open === id ? '' : id)}>
        {icon}{id !== 'language' && <>{label}<ChevronDown className="!size-3" /></>}
      </button>
      {open === id && <div className="skin-menu" onClick={() => setOpen('')}>{content}</div>}
    </div>
  );
  const categoriesLabel = km ? 'ប្រភេទ' : 'Categories';
  return (<>
    <header ref={bar} onKeyDown={e => { if (e.key === 'Escape') setOpen(''); }}
      className="skin-nav sticky top-0 z-50 flex items-center justify-between gap-2 h-16 md:h-20"
      style={{ borderBottomColor: primaryColor }}>
      <div className="flex items-center gap-1">
        <button aria-label="Menu" className="lg:!hidden" onClick={() => setIsSidebarOpen(true)}><Menu /></button>
        <Link href={homeHref} aria-label={storeName} className="skin-logo">
          {logoUrl ? <img src={getOptimizedImageUrl(logoUrl, 150)} alt={storeName} className="size-full object-contain" /> : storeName.slice(0, 2)}
        </Link>
      </div>
      <nav className="hidden lg:flex items-center gap-4 xl:gap-6 text-sm font-medium">
        <Link href={homeHref}><House />{km ? 'ទំព័រដើម' : 'Home'}</Link>
        <Link href={appendParams(basePath + '/products')}><LayoutGrid />{km ? 'ផលិតផល' : 'Products'}</Link>
        <Link href={appendParams(basePath + '/promotions')}><Tags />{km ? 'បញ្ចុះតម្លៃ' : 'Discounts'}{discounts > 0 && <small>{discounts}</small>}</Link>
        {dropdown('categories', categoriesLabel, <Shapes />, <>
          <Link href={appendParams(basePath + '/categories')}>{km ? 'ប្រភេទទាំងអស់' : 'All categories'}</Link>
          {categories.map(cat => <Link key={cat._id} href={appendParams(basePath + '/category/' + cat.slug)}>{km && cat.nameKm || cat.name}</Link>)}
        </>)}
        {dropdown('more', km ? 'ផ្សេងៗ' : 'More', null, <>
          <Link href={appendParams(basePath + '/products?sort=newest')}>{km ? 'មកដល់ថ្មី' : 'New arrivals'}</Link>
          <Link href={appendParams(basePath + '/products?sort=best-seller')}>{km ? 'លក់ដាច់' : 'Best sellers'}</Link>
          <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{mounted && theme === 'dark' ? <Sun /> : <Moon />}{km ? 'ប្តូរពន្លឺ' : 'Toggle theme'}</button>
        </>)}
      </nav>
      <div className="skin-tools flex items-center">
        <button aria-label="Search" onClick={() => setIsSearchOpen(true)}><Search /></button>
        {dropdown('language', 'Language', <Languages />, <>
          <span aria-current="true">{km ? 'ខ្មែរ' : 'English'}</span>
          <a href={langHref} onClick={event => navigateStoreLocale(event, locale)}>{km ? 'English' : 'ខ្មែរ'}</a>
        </>)}
        <Link href={favoritesHref} aria-label="Wishlist"><Heart /></Link>
        <button className="relative" onClick={() => setDrawerOpen(true)} aria-label="Cart"><ShoppingBag />{mounted && totalItems > 0 && <small>{totalItems}</small>}</button>
        <Link href={profileHref} aria-label="Profile"><User /></Link>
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
      <StoreSearchModal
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
