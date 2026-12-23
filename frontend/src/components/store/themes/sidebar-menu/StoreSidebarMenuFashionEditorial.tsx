'use client';

import CustomerAvatar from '@/components/store/CustomerAvatar';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { X, Moon, Sun, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { navigateStoreLocale } from '@/lib/localeNavigation';
import { useCartStore } from '@/lib/store/useCartStore';

interface Category {
  _id: string;
  name: string;
  slug: string;
  nameKm?: string;
  parentCategory?: string | null;
}

export default function StoreSidebarMenuFashionEditorial({ isOpen, onClose, storeName, storeLogo, locale, slug, categories = [] }: {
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
  const setDrawerOpen = useCartStore(state => state.setDrawerOpen);
  const [mounted, setMounted] = useState(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);
  const isKm = locale === 'km';

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  const appendParams = (basePath: string) => {
    if (!searchParams) return basePath;
    const url = new URL(basePath, 'http://localhost');
    searchParams.forEach((val, key) => url.searchParams.set(key, val));
    return url.pathname + url.search;
  };

  const isPathRouting = isStorePath(pathname, slug);
  const basePath = isPathRouting ? `/${locale}${storePath(slug)}` : `/${locale}`;

  const homeHref = appendParams(basePath);
  const profileHref = appendParams(`${basePath}/profile`);
  const favoritesHref = appendParams(`${basePath}/favorites`);
  const homeLabel = isKm ? 'ទំព័រដើម' : 'HOME';
  const productsLabel = isKm ? 'ផលិតផល' : 'COLLECTION';
  const promotionsLabel = isKm ? 'ប្រូម៉ូសិន' : 'OFFERS & PROMOTIONS';
  const allCategoriesLabel = isKm ? 'ប្រភេទទាំងអស់' : 'CATEGORIES';
  const cartLabel = isKm ? 'កន្ត្រក' : 'SHOPPING BAG';
  const accountLabel = isKm ? 'គណនី' : 'ACCOUNT';
  const favoritesLabel = isKm ? 'ចំណូលចិត្ត' : 'SAVED ITEMS';


  const langHref = (() => {
    let base = `/${locale === 'en' ? 'km' : 'en'}`;
    if (pathname && pathname.startsWith(`/${locale}`)) {
      base = pathname.replace(`/${locale}`, `/${locale === 'en' ? 'km' : 'en'}`);
    }
    return appendParams(base);
  })();

  return (
    <div
      className={`fixed inset-0 z-[100] bg-white dark:bg-[#0a0a0a] flex flex-col transform transition-transform duration-500 ease-[cubic-bezier(0.7,0,0.3,1)] ${
        isOpen ? 'translate-y-0' : '-translate-y-full'
      }`}
    >
      <div className="flex justify-between items-center px-6 py-5 border-b border-gray-100 dark:border-white/10 shrink-0">
        {storeLogo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={getOptimizedImageUrl(storeLogo, 150)} alt={storeName} className="h-7 sm:h-8 w-auto object-contain" />
        ) : (
          <span className={`text-base font-extrabold ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} text-black dark:text-white`}>
            {storeName}
          </span>
        )}
        <button onClick={onClose} className="text-black dark:text-white hover:opacity-50 transition-opacity">
          <X size={28} strokeWidth={1} />
        </button>
      </div>

      <div className="flex-1 flex flex-col px-8 pt-10 pb-8 overflow-y-auto">
        {/* Main Links */}
        <nav className="flex flex-col space-y-6">
          <Link href={homeHref} onClick={onClose} className={`text-2xl sm:text-3xl font-light text-black dark:text-white ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} hover:opacity-70 transition-opacity`}>
            {homeLabel}
          </Link>
          <Link href={appendParams(`${basePath}/products`)} onClick={onClose} className={`text-2xl sm:text-3xl font-light text-black dark:text-white ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} hover:opacity-70 transition-opacity`}>
            {productsLabel}
          </Link>
          <Link href={appendParams(`${basePath}/promotions`)} onClick={onClose} className={`text-2xl sm:text-3xl font-light text-black dark:text-white ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} hover:opacity-70 transition-opacity`}>
            {promotionsLabel}
          </Link>
          {/* Categories */}
          {categories.length > 0 && (
            <div className="flex flex-col space-y-4">
              <button
                onClick={() => setIsCategoriesOpen(!isCategoriesOpen)}
                className={`text-2xl sm:text-3xl font-light text-black dark:text-white text-left flex items-center justify-between ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} hover:opacity-70 transition-opacity`}
              >
                {allCategoriesLabel}
                <ChevronDown size={24} className={`transition-transform duration-300 ${isCategoriesOpen ? 'rotate-180' : ''}`} />
              </button>
              <div className={`flex flex-col space-y-4 overflow-hidden transition-all duration-300 ${isCategoriesOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
                {categories.filter(c => !c.parentCategory).map(mainCat => (
                  <Link
                    key={mainCat._id}
                    href={appendParams(`${basePath}/category/${mainCat.slug}`)}
                    onClick={onClose}
                    className={`text-lg sm:text-xl font-light text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white ${isKm ? 'tracking-normal' : 'uppercase tracking-wider'} transition-colors`}
                  >
                    {isKm && mainCat.nameKm ? mainCat.nameKm : mainCat.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </nav>

        <div className="w-full h-px bg-gray-200 dark:bg-white/10 my-8 shrink-0"></div>

        {/* Secondary Links */}
        <nav className="flex flex-col space-y-6 mt-auto">
          <button type="button" onClick={() => { onClose(); setDrawerOpen(true); }} className={`text-left text-base sm:text-sm font-bold text-black dark:text-white ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} hover:opacity-70 transition-opacity`}>
            {cartLabel}
          </button>
          <Link href={favoritesHref} onClick={onClose} className={`text-base sm:text-sm font-bold text-black dark:text-white ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} hover:opacity-70 transition-opacity`}>
            {favoritesLabel}
          </Link>
          <Link href={profileHref} onClick={onClose} className={`inline-flex items-center gap-2 text-base sm:text-sm font-bold text-black dark:text-white ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} hover:opacity-70 transition-opacity`}>
            <CustomerAvatar>{null}</CustomerAvatar>
            {accountLabel}
          </Link>
        </nav>

        {/* Footer Actions */}
        <div className="flex justify-between items-center pt-8 mt-8 border-t border-gray-100 dark:border-white/10 shrink-0">
          {mounted && (
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="text-base sm:text-sm font-bold uppercase tracking-widest text-black dark:text-white flex items-center gap-2 hover:opacity-70 transition-opacity"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              {theme === 'dark' ? 'LIGHT' : 'DARK'}
            </button>
          )}
          <Link href={langHref} onClick={(event) => navigateStoreLocale(event, locale)} className="hover:opacity-60 transition-opacity">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={locale === 'en' ? 'https://flagcdn.com/w40/kh.png' : 'https://flagcdn.com/w40/us.png'} alt={locale} className="w-6 h-auto rounded-none shadow-xs" />
          </Link>
        </div>
      </div>
    </div>
  );
}
