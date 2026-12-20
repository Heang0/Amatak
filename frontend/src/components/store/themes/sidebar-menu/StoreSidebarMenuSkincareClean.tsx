'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { X, Moon, Sun, Bookmark, ChevronDown, ShoppingBag, User, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { navigateStoreLocale } from '@/lib/localeNavigation';

interface Category {
  _id: string;
  name: string;
  slug: string;
  nameKm?: string;
  parentCategory?: string | null;
}

export default function StoreSidebarMenuSkincareClean({ isOpen, onClose, storeName, storeLogo, primaryColor, locale, slug, categories = [] }: {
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
  const cartHref = appendParams(`${basePath}/cart`);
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
  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col transform transition-all duration-500 ease-in-out bg-[#FAF9F6] dark:bg-[#0C0C0C] ${
        isOpen ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0 pointer-events-none'
      }`}
    >
      <div className="flex items-center justify-between px-6 py-5 shrink-0 border-b border-[#E5E5E5] dark:border-[#222]">
        <div className="flex items-center gap-3 min-w-0">
          {storeLogo ? (
            <img src={getOptimizedImageUrl(storeLogo, 150)} alt={storeName} className="h-8 w-auto object-contain shrink-0 mix-blend-multiply dark:mix-blend-normal" />
          ) : (
            <span className="text-xl font-light text-black dark:text-white tracking-widest uppercase">{storeName}</span>
          )}
        </div>
        <button onClick={onClose} className="p-2 text-[#666] dark:text-[#999] hover:text-[#000] dark:hover:text-[#FFF] transition-all">
          <X size={24} strokeWidth={1.5} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto flex flex-col px-8 py-10 space-y-8">
        {[
          { label: homeLabel, href: homeHref },
          { label: productsLabel, href: appendParams(`${basePath}/products`) },
          { label: promotionsLabel, href: appendParams(`${basePath}/promotions`) },
        ].map((item, idx) => (
          <Link key={idx} href={item.href} onClick={onClose} className="group flex items-center justify-between text-2xl font-light text-[#444] dark:text-[#CCC] hover:text-[#000] dark:hover:text-[#FFF] transition-colors">
            <span className="tracking-wide">{item.label}</span>
            <ArrowRight size={18} className="opacity-0 group-hover:opacity-100 transition-opacity" strokeWidth={1} />
          </Link>
        ))}

        {categories.length > 0 && (
          <div className="flex flex-col pt-2">
            <button onClick={() => setIsCategoriesOpen(!isCategoriesOpen)} className="flex items-center justify-between text-2xl font-light text-[#444] dark:text-[#CCC] hover:text-[#000] dark:hover:text-[#FFF] w-full text-left transition-colors">
              <span className="tracking-wide">{allCategoriesLabel}</span>
              <ChevronDown size={20} className={`transition-transform duration-300 ${isCategoriesOpen ? 'rotate-180' : ''}`} strokeWidth={1.5} />
            </button>
            <div className={`flex flex-col transition-all duration-500 ease-in-out ${isCategoriesOpen ? 'max-h-[800px] opacity-100 mt-6 space-y-4' : 'max-h-0 opacity-0'}`}>
              {categories.filter(c => !c.parentCategory).map(mainCat => (
                <Link key={mainCat._id} href={appendParams(`${basePath}/category/${mainCat.slug}`)} onClick={onClose} className="block text-lg font-light text-[#888] dark:text-[#777] hover:text-[#000] dark:hover:text-[#FFF] transition-colors pl-4 border-l border-[#E5E5E5] dark:border-[#333]">
                  {isKm && mainCat.nameKm ? mainCat.nameKm : mainCat.name}
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="pt-8 mt-auto grid grid-cols-2 gap-4 border-t border-[#E5E5E5] dark:border-[#222]">
          <Link href={cartHref} onClick={onClose} className="flex flex-col items-center justify-center gap-3 p-4 hover:bg-[#F2F0EB] dark:hover:bg-[#1A1A1A] rounded-xl transition-all">
            <ShoppingBag size={24} className="text-[#333] dark:text-[#DDD]" strokeWidth={1.5} />
            <span className="text-base sm:text-sm font-light tracking-widest uppercase text-[#555] dark:text-[#BBB]">{cartLabel}</span>
          </Link>
          <Link href={favoritesHref} onClick={onClose} className="flex flex-col items-center justify-center gap-3 p-4 hover:bg-[#F2F0EB] dark:hover:bg-[#1A1A1A] rounded-xl transition-all">
            <Bookmark size={24} className="text-[#333] dark:text-[#DDD]" strokeWidth={1.5} />
            <span className="text-base sm:text-sm font-light tracking-widest uppercase text-[#555] dark:text-[#BBB]">{favoritesLabel}</span>
          </Link>
        </div>

        <Link href={profileHref} onClick={onClose} className="flex items-center justify-center gap-3 p-4 border border-[#DDD] dark:border-[#333] text-[#000] dark:text-[#FFF] hover:bg-[#000] hover:text-[#FFF] dark:hover:bg-[#FFF] dark:hover:text-[#000] rounded-none transition-all w-full" style={{ borderColor: primaryColor || undefined }}>
          <User size={18} strokeWidth={1.5} />
          <span className="text-base font-medium tracking-widest uppercase">{accountLabel}</span>
        </Link>
      </nav>

      <div className="p-6 flex items-center justify-between shrink-0 bg-[#FAF9F6] dark:bg-[#0C0C0C] border-t border-[#E5E5E5] dark:border-[#222]">
        {mounted && (
          <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="flex items-center gap-2 text-[#555] dark:text-[#AAA] hover:text-[#000] dark:hover:text-[#FFF] text-base sm:text-sm font-light tracking-widest uppercase transition-all">
            {theme === 'dark' ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
            <span>{theme === 'dark' ? 'LIGHT' : 'DARK'}</span>
          </button>
        )}
        <Link href={langHref} onClick={(event) => navigateStoreLocale(event, locale)} className="p-2 hover:opacity-70 transition-all">
          <img src={locale === 'en' ? 'https://flagcdn.com/w40/kh.png' : 'https://flagcdn.com/w40/us.png'} alt={locale} className="w-6 h-auto opacity-80" />
        </Link>
      </div>
    </div>
  );
}
