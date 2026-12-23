'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { X, Moon, Sun, Bookmark, ChevronDown, ShoppingBag, User, ArrowRight } from 'lucide-react';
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

export default function StoreSidebarMenuTechMinimal({ isOpen, onClose, storeName, storeLogo, primaryColor, locale, slug, categories = [] }: {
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

  // 3. ⚡ NEO-BRUTALISM (Bold Urban Pop)


  // 4. 🧴 SKINCARE & BEAUTY (Clean Apothecary)


  // 5. 🛍️ DEFAULT MODERN RETAIL (Smooth Glassmorphism Mobile App)
  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col transform transition-all duration-400 ease-out bg-white/80 dark:bg-[#111318]/80 backdrop-blur-2xl ${
        isOpen ? 'scale-100 opacity-100' : 'scale-[0.98] opacity-0 pointer-events-none'
      }`}
    >
      <div className="flex items-center justify-between px-6 py-5 shrink-0 border-b border-gray-200/50 dark:border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          {storeLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={getOptimizedImageUrl(storeLogo, 150)} alt={storeName} className="h-9 w-auto object-contain shrink-0 drop-shadow-sm" />
          ) : (
            <span className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">{storeName}</span>
          )}
        </div>
        <button onClick={onClose} className="p-2.5 bg-gray-100 dark:bg-white/10 rounded-full hover:bg-gray-200 dark:hover:bg-white/20 active:scale-95 transition-all shadow-sm">
          <X size={20} className="text-gray-900 dark:text-white" strokeWidth={2.5} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto flex flex-col px-6 py-8 space-y-5">
        {[
          { label: homeLabel, href: homeHref },
          { label: productsLabel, href: appendParams(`${basePath}/products`) },
          { label: promotionsLabel, href: appendParams(`${basePath}/promotions`) },
        ].map((item, idx) => (
          <Link key={idx} href={item.href} onClick={onClose} className="flex items-center justify-between p-5 bg-white dark:bg-white/5 rounded-2xl shadow-[0_2px_10px_rgba(0,0,0,0.04)] dark:shadow-none border border-gray-100 dark:border-white/5 hover:scale-[1.02] active:scale-95 transition-all">
            <span className="text-lg font-bold text-gray-900 dark:text-white">{item.label}</span>
            <div className="w-8 h-8 rounded-full bg-gray-50 dark:bg-white/10 flex items-center justify-center">
              <ArrowRight size={16} className="text-gray-600 dark:text-gray-300" strokeWidth={2.5} />
            </div>
          </Link>
        ))}

        {categories.length > 0 && (
          <div className="flex flex-col bg-white dark:bg-white/5 rounded-3xl shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-none border border-gray-100 dark:border-white/5 overflow-hidden transition-all mt-2">
            <button onClick={() => setIsCategoriesOpen(!isCategoriesOpen)} className="flex items-center justify-between p-5 w-full text-left">
              <span className="text-lg font-bold text-gray-900 dark:text-white">{allCategoriesLabel}</span>
              <ChevronDown size={22} className={`text-gray-500 dark:text-gray-400 transition-transform duration-300 ${isCategoriesOpen ? 'rotate-180' : ''}`} strokeWidth={2.5} />
            </button>
            <div className={`flex flex-col transition-all duration-400 ease-in-out ${isCategoriesOpen ? 'max-h-[800px] opacity-100 bg-gray-50/50 dark:bg-black/20' : 'max-h-0 opacity-0'}`}>
              <div className="px-5 pb-4 space-y-1">
                {categories.filter(c => !c.parentCategory).map(mainCat => (
                  <Link key={mainCat._id} href={appendParams(`${basePath}/category/${mainCat.slug}`)} onClick={onClose} className="block p-3.5 font-medium text-gray-600 dark:text-gray-300 hover:bg-white dark:hover:bg-white/10 rounded-xl transition-all">
                    {isKm && mainCat.nameKm ? mainCat.nameKm : mainCat.name}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="pt-4 grid grid-cols-2 gap-4">
          <button type="button" onClick={() => { onClose(); setDrawerOpen(true); }} className="flex flex-col items-center justify-center gap-3 p-5 bg-white dark:bg-white/5 rounded-3xl shadow-[0_2px_10px_rgba(0,0,0,0.04)] dark:shadow-none border border-gray-100 dark:border-white/5 active:scale-95 transition-all">
            <ShoppingBag size={26} className="text-gray-800 dark:text-white" strokeWidth={2} />
            <span className="text-base font-bold text-gray-900 dark:text-white">{cartLabel}</span>
          </button>
          <Link href={favoritesHref} onClick={onClose} className="flex flex-col items-center justify-center gap-3 p-5 bg-white dark:bg-white/5 rounded-3xl shadow-[0_2px_10px_rgba(0,0,0,0.04)] dark:shadow-none border border-gray-100 dark:border-white/5 active:scale-95 transition-all">
            <Bookmark size={26} className="text-gray-800 dark:text-white" strokeWidth={2} />
            <span className="text-base font-bold text-gray-900 dark:text-white">{favoritesLabel}</span>
          </Link>
        </div>

        <Link href={profileHref} onClick={onClose} className="flex items-center justify-center gap-3 p-5 mt-2 bg-gray-900 text-white dark:bg-white dark:text-black rounded-3xl shadow-xl hover:shadow-2xl active:scale-[0.98] transition-all w-full" style={{ backgroundColor: primaryColor || undefined }}>
          <User size={22} strokeWidth={2.5} />
          <span className="text-lg font-bold">{accountLabel}</span>
        </Link>
      </nav>

      <div className="p-6 flex items-center justify-between shrink-0 bg-white/50 dark:bg-black/20 backdrop-blur-md border-t border-gray-200/50 dark:border-white/10">
        {mounted && (
          <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="flex items-center gap-2 px-5 py-2.5 bg-gray-100 dark:bg-white/10 rounded-full text-gray-900 dark:text-white text-base font-bold active:scale-95 transition-all shadow-sm">
            {theme === 'dark' ? <Sun size={18} strokeWidth={2.5} /> : <Moon size={18} strokeWidth={2.5} />}
            <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        )}
        <Link href={langHref} onClick={(event) => navigateStoreLocale(event, locale)} className="p-2.5 rounded-full bg-gray-100 dark:bg-white/10 shadow-sm active:scale-95 transition-all" title={locale === 'en' ? 'Switch to Khmer' : 'Switch to English'}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={locale === 'en' ? 'https://flagcdn.com/w40/kh.png' : 'https://flagcdn.com/w40/us.png'} alt={locale} className="w-6 h-auto rounded-sm drop-shadow-sm" />
        </Link>
      </div>
    </div>
  );
}
