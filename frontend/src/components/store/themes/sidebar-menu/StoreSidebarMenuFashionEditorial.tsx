'use client';

import CustomerAvatar from '@/components/store/CustomerAvatar';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { X, Moon, Sun, ChevronDown, Heart, ShoppingBag, User } from 'lucide-react';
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
  const homeLabel = isKm ? 'ទំព័រដើម' : 'Home';
  const productsLabel = isKm ? 'ផលិតផល' : 'Shop all';
  const promotionsLabel = isKm ? 'ប្រូម៉ូសិន' : 'Promotions';
  const allCategoriesLabel = isKm ? 'ប្រភេទទាំងអស់' : 'Categories';
  const cartLabel = isKm ? 'កន្ត្រក' : 'Shopping bag';
  const accountLabel = isKm ? 'គណនី' : 'My account';
  const favoritesLabel = isKm ? 'ចំណូលចិត្ត' : 'Saved items';


  const langHref = (() => {
    let base = `/${locale === 'en' ? 'km' : 'en'}`;
    if (pathname && pathname.startsWith(`/${locale}`)) {
      base = pathname.replace(`/${locale}`, `/${locale === 'en' ? 'km' : 'en'}`);
    }
    return appendParams(base);
  })();

  if (!isOpen) return null;

  const menuLink = "flex min-h-12 items-center justify-between text-base font-normal text-neutral-900 dark:text-white hover:opacity-60 transition-opacity";

  const secondaryLink = "flex min-h-11 items-center gap-3 text-sm font-normal text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white";

  return (
    <div className="fixed inset-0 z-[100]">
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className="absolute inset-0 bg-black/35"
      />

      <aside
        className="relative flex h-[100dvh] w-full max-w-[360px] flex-col bg-white dark:bg-neutral-950 shadow-xl"
        aria-label="Store menu"
        onKeyDown={event => {
          if (event.key === 'Escape') onClose();
        }}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-5">
          {storeLogo ? (
            <img
              src={getOptimizedImageUrl(storeLogo, 150)}
              alt={storeName}
              className="h-8 max-w-[180px] object-contain"
            />
          ) : (
            <span className="truncate text-lg font-medium tracking-widest">
              {storeName}
            </span>
          )}

          <button
            type="button"
            aria-label="Close menu"
            onClick={onClose}
            className="grid size-11 place-items-center"
            autoFocus
          >
            <X size={24} strokeWidth={1.4} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <nav>
            <Link href={homeHref} onClick={onClose} className={menuLink}>
              {homeLabel}
            </Link>

            <Link
              href={appendParams(`${basePath}/products`)}
              onClick={onClose}
              className={menuLink}
            >
              {productsLabel}
            </Link>

            {categories.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => setIsCategoriesOpen(value => !value)}
                  aria-expanded={isCategoriesOpen}
                  aria-controls="fashion-menu-categories"
                  className={`${menuLink} w-full`}
                >
                  {allCategoriesLabel}
                  <ChevronDown
                    size={17}
                    strokeWidth={1.5}
                    className={isCategoriesOpen ? 'rotate-180' : ''}
                  />
                </button>

                {isCategoriesOpen && (
                  <div id="fashion-menu-categories" className="mb-3 ml-3 border-l border-neutral-200 dark:border-neutral-800 pl-4">
                    {categories.filter(c => !c.parentCategory).map(category => (
                      <Link
                        key={category._id}
                        href={appendParams(`${basePath}/category/${category.slug}`)}
                        onClick={onClose}
                        className="flex min-h-10 items-center text-sm text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white"
                      >
                        {isKm && category.nameKm ? category.nameKm : category.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            <Link
              href={appendParams(`${basePath}/promotions`)}
              onClick={onClose}
              className={menuLink}
            >
              {promotionsLabel}
            </Link>
          </nav>

          <nav className="mt-5 border-t border-neutral-200 dark:border-neutral-800 pt-4">

            <Link href={favoritesHref} onClick={onClose} className={secondaryLink}>
              <Heart size={19} strokeWidth={1.5} />
              {favoritesLabel}
            </Link>

            <button
              type="button"
              onClick={() => {
                onClose();
                setDrawerOpen(true);
              }}
              className={secondaryLink}
            >
              <ShoppingBag size={19} strokeWidth={1.5} />
              {cartLabel}
            </button>

            <Link href={profileHref} onClick={onClose} className={secondaryLink}>
              <CustomerAvatar size={19}>
                <User size={19} strokeWidth={1.5} />
              </CustomerAvatar>
              {accountLabel}
            </Link>
          </nav>
        </div>

        <div
          className="flex min-h-16 shrink-0 items-center justify-between border-t border-neutral-200 dark:border-neutral-800 px-5 py-3"
          style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))' }}
        >
          {mounted && (
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="flex min-h-11 items-center gap-2 text-sm"
            >
              {theme === 'dark' ? (
                <Sun size={17} strokeWidth={1.5} />
              ) : (
                <Moon size={17} strokeWidth={1.5} />
              )}

              {theme === 'dark'
                ? (isKm ? 'ពន្លឺ' : 'Light mode')
                : (isKm ? 'ងងឹត' : 'Dark mode')}
            </button>
          )}

          <Link
            href={langHref}
            onClick={event => navigateStoreLocale(event, locale)}
            className="flex min-h-11 items-center text-sm font-medium"
          >
            <span className={isKm ? 'text-neutral-400' : ''}>EN</span>
            <span className="mx-2 text-neutral-300">/</span>
            <span className={!isKm ? 'text-neutral-400' : ''}>KH</span>
          </Link>
        </div>
      </aside>
    </div>
  );
}