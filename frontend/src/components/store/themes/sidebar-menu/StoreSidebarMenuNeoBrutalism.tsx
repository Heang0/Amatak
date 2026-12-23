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

export default function StoreSidebarMenuNeoBrutalism({ isOpen, onClose, storeName, storeLogo, primaryColor, locale, slug, categories = [] }: {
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
  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col transform transition-transform duration-300 ease-out bg-[#ffeb3b] dark:bg-[#111111] ${
        isOpen ? 'translate-y-0' : 'translate-y-full'
      }`}
    >
      <div className="flex items-center justify-between p-6 border-b-[4px] border-black dark:border-white shrink-0" style={{ backgroundColor: primaryColor || '#ff90e8' }}>
        {storeLogo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={getOptimizedImageUrl(storeLogo, 150)} alt={storeName} className="h-10 w-auto object-contain" />
        ) : (
          <span className="text-2xl font-black text-black dark:text-white uppercase tracking-tighter">{storeName}</span>
        )}
        <button onClick={onClose} className="p-3 bg-white dark:bg-black border-[3px] border-black dark:border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all">
          <X size={24} className="text-black dark:text-white" strokeWidth={3} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto flex flex-col p-6 space-y-6">
        {[
          { label: homeLabel, href: homeHref },
          { label: productsLabel, href: appendParams(`${basePath}/products`) },
          { label: promotionsLabel, href: appendParams(`${basePath}/promotions`) },
        ].map((item, idx) => (
          <Link key={idx} href={item.href} onClick={onClose} className="flex items-center justify-between p-5 border-[3px] border-black dark:border-white shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] dark:shadow-[6px_6px_0px_0px_rgba(255,255,255,1)] active:translate-x-[6px] active:translate-y-[6px] active:shadow-none transition-all" style={{ backgroundColor: primaryColor || '#fff' }}>
            <span className="text-2xl font-black text-black dark:text-white uppercase">{item.label}</span>
            <ArrowRight size={28} className="text-black dark:text-white" strokeWidth={3} />
          </Link>
        ))}

        {categories.length > 0 && (
          <div className="flex flex-col border-[3px] border-black dark:border-white shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] dark:shadow-[6px_6px_0px_0px_rgba(255,255,255,1)] bg-white dark:bg-[#222]">
            <button onClick={() => setIsCategoriesOpen(!isCategoriesOpen)} className="flex items-center justify-between p-5 w-full text-left">
              <span className="text-2xl font-black text-black dark:text-white uppercase">{allCategoriesLabel}</span>
              <ChevronDown size={28} className={`text-black dark:text-white transition-transform duration-300 ${isCategoriesOpen ? 'rotate-180' : ''}`} strokeWidth={3} />
            </button>
            <div className={`flex flex-col border-t-[3px] border-black dark:border-white transition-all overflow-hidden ${isCategoriesOpen ? 'max-h-[800px] opacity-100' : 'max-h-0 opacity-0 border-t-0'}`}>
              {categories.filter(c => !c.parentCategory).map(mainCat => (
                <Link key={mainCat._id} href={appendParams(`${basePath}/category/${mainCat.slug}`)} onClick={onClose} className="p-4 border-b-[2px] border-black/20 dark:border-white/20 last:border-b-0 text-xl font-bold text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 uppercase">
                  {isKm && mainCat.nameKm ? mainCat.nameKm : mainCat.name}
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 mt-6">
          <button type="button" onClick={() => { onClose(); setDrawerOpen(true); }} className="flex flex-col items-center gap-2 p-4 border-[3px] border-black dark:border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all" style={{ backgroundColor: primaryColor || '#f87171' }}>
            <ShoppingBag size={28} className="text-black dark:text-white" strokeWidth={2.5} />
            <span className="text-base font-black text-black dark:text-white uppercase">{cartLabel}</span>
          </button>
          <Link href={favoritesHref} onClick={onClose} className="flex flex-col items-center gap-2 p-4 border-[3px] border-black dark:border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all" style={{ backgroundColor: primaryColor || '#c084fc' }}>
            <Bookmark size={28} className="text-black dark:text-white" strokeWidth={2.5} />
            <span className="text-base font-black text-black dark:text-white uppercase">{favoritesLabel}</span>
          </Link>
        </div>

        <Link href={profileHref} onClick={onClose} className="flex items-center justify-center gap-3 p-5 border-[3px] border-black dark:border-white shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] dark:shadow-[6px_6px_0px_0px_rgba(255,255,255,1)] active:translate-x-[6px] active:translate-y-[6px] active:shadow-none transition-all w-full" style={{ backgroundColor: primaryColor || '#000', color: '#fff' }}>
          <User size={24} strokeWidth={2.5} />
          <span className="text-xl font-black uppercase">{accountLabel}</span>
        </Link>
      </nav>

      <div className="p-6 border-t-[4px] border-black dark:border-white bg-[#ffeb3b] dark:bg-[#111] flex justify-between items-center shrink-0">
         {mounted && (
          <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="flex items-center gap-2 px-4 py-3 bg-white dark:bg-black border-[3px] border-black dark:border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none font-black uppercase text-black dark:text-white transition-all">
            {theme === 'dark' ? <Sun size={20} strokeWidth={3} /> : <Moon size={20} strokeWidth={3} />}
            {theme === 'dark' ? 'LIGHT' : 'DARK'}
          </button>
        )}
        <Link href={langHref} onClick={(event) => navigateStoreLocale(event, locale)} className="p-2 bg-white dark:bg-black border-[3px] border-black dark:border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={locale === 'en' ? 'https://flagcdn.com/w40/kh.png' : 'https://flagcdn.com/w40/us.png'} alt={locale} className="w-8 h-auto" />
        </Link>
      </div>
    </div>
  );
}
