'use client';

import CustomerAvatar from '@/components/store/CustomerAvatar';

import { activeStoreSection, isStorePath, storeNavPath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import Image from 'next/image';
import { appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';
import { X, Moon, Sun, Heart, ChevronDown, ShoppingBag, User, House, LayoutGrid, Tags, Shapes, Ellipsis } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useRef, useState } from 'react';
import { navigateStoreLocale } from '@/lib/localeNavigation';
import { useCartStore } from '@/lib/store/useCartStore';

interface Category {
  _id: string;
  name: string;
  slug: string;
  nameKm?: string;
  parentCategory?: string | null;
}

export default function StoreSidebarMenuSkincareClean({ isOpen, onClose, storeName, storeLogo, locale, slug, categories = [] }: {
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
  const { resolvedTheme, setTheme } = useTheme();
  const setDrawerOpen = useCartStore(state => state.setDrawerOpen);
  const dark = resolvedTheme === 'dark';
  const modal = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState<'categories' | 'more' | null>(null);
  const categoriesOpen = expanded === 'categories';
  const moreOpen = expanded === 'more';
  const km = locale === 'km';
  const route = storeNavPath(pathname, slug);
  const section = activeStoreSection(route);
  const base = '/' + locale + (isStorePath(pathname, slug) ? storePath(slug) : '');
  const href = (path: string) => appendThemeParams(base + path, searchParams);
  const langPath = pathname.replace(/^\/(en|km)(?=\/|$)/, '') || '/';
  const langHref = (km ? '/en' : '') + langPath + (searchParams.size ? '?' + searchParams.toString() : '');

  useEffect(() => {
    if (!isOpen || !modal.current) return;
    const dialog = modal.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const wide = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (wide.matches) onClose(); };
    wide.addEventListener('change', closeOnDesktop);
    return () => wide.removeEventListener('change', closeOnDesktop);
  }, [isOpen, onClose]);

  useEffect(() => {
    const panel = modal.current;
    if (!expanded || !panel) return;
    const trigger = panel.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');
    if (!trigger) return;
    // Keep the newly opened choices visible when the previous list collapses.
    panel.scrollTop += trigger.getBoundingClientRect().top - panel.getBoundingClientRect().top - 8;
  }, [expanded]);

  if (!isOpen) return null;

  const row = 'flex min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-[var(--wash)]';
  const link = (path: string, label: string, Icon: typeof House) => (
    <Link href={href(path)} onClick={onClose} className={row}
      aria-current={section === activeStoreSection(path) ? (route === path ? 'page' : 'location') : undefined}>
      {path === '/profile' ? <CustomerAvatar><Icon size={19} /></CustomerAvatar> : <Icon size={19} strokeWidth={1.75} />}{label}
    </Link>
  );
  const categoryLink = (path: string, label: string, child = false) => (
    <Link key={path} href={href(path)} onClick={onClose} aria-current={route === path ? 'page' : undefined}
      className={row + ' [overflow-wrap:anywhere]' + (child ? ' pl-7' : '')}>
      {child && <span aria-hidden className="size-1 shrink-0 rounded-full bg-current opacity-50" />}
      {label}
    </Link>
  );
  const name = (category: Category) => km && category.nameKm || category.name;

  return (
    <dialog ref={modal} id="skin-mobile-menu" aria-label={km ? 'ម៉ឺនុយ' : 'Menu'} onCancel={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-x-0 bottom-auto top-[4.5rem] mx-auto w-[calc(100vw-2rem)] max-w-sm max-h-[60vh] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] shadow-xl backdrop:fixed backdrop:inset-0 backdrop:bg-black/25 md:top-[5.5rem]">
      <div className="flex flex-col">
        <div className="flex shrink-0 items-center gap-3 border-b border-[var(--line)] px-4 py-3">
          <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--wash)] text-sm font-bold text-[var(--skin-accent)]">
            {storeLogo ? <Image unoptimized src={getOptimizedImageUrl(storeLogo, 150)} width={40} height={40} alt="" className="size-full object-contain" /> : storeName.slice(0, 2)}
          </div>
          <span className="flex-1 truncate font-semibold">{storeName}</span>
          <button type="button" aria-label={km ? 'បិទម៉ឺនុយ' : 'Close menu'} onClick={onClose}
            className="grid size-10 place-items-center rounded-full bg-[var(--wash)]"><X size={18} /></button>
        </div>
        <nav className="p-2">
          {link('', km ? 'ទំព័រដើម' : 'Home', House)}
          {link('/products', km ? 'ផលិតផល' : 'Products', LayoutGrid)}
          {link('/promotions', km ? 'បញ្ចុះតម្លៃ' : 'Discounts', Tags)}
          {categories.length > 0 && <>
            <button type="button" className={row} aria-controls="skin-menu-categories" aria-expanded={categoriesOpen}
              aria-current={section === 'categories' ? 'location' : undefined} onClick={() => setExpanded(categoriesOpen ? null : 'categories')}>
              <Shapes size={19} strokeWidth={1.75} />{km ? 'ប្រភេទផលិតផល' : 'Categories'}
              <ChevronDown size={16} className={'ml-auto motion-safe:transition-transform ' + (categoriesOpen ? 'rotate-180' : '')} />
            </button>
            <div id="skin-menu-categories" hidden={!categoriesOpen} className="my-1 ml-5 border-l border-[var(--line)] pl-3">
              {categoryLink('/categories', km ? 'ប្រភេទទាំងអស់' : 'All categories')}
              {categories.filter(c => !c.parentCategory).map(parent => (
                <div key={parent._id}>
                  {categoryLink('/category/' + parent.slug, name(parent))}
                  {categories.filter(c => c.parentCategory === parent._id).map(child =>
                    categoryLink('/category/' + child.slug, name(child), true))}
                </div>
              ))}
            </div>
          </>}
          <button type="button" className={row} aria-controls="skin-mobile-more" aria-expanded={moreOpen}
            onClick={() => setExpanded(moreOpen ? null : 'more')}>
            <Ellipsis size={19} />{km ? 'ផ្សេងៗ' : 'More'}
            <ChevronDown size={16} className={'ml-auto motion-safe:transition-transform ' + (moreOpen ? 'rotate-180' : '')} />
          </button>
          <div id="skin-mobile-more" hidden={!moreOpen} className="my-1 ml-5 border-l border-[var(--line)] pl-3">
            <Link className={row} href={href('/products')} onClick={onClose}>{km ? 'មកដល់ថ្មី' : 'New arrivals'}</Link>
            <Link className={row} href={href('/products/best-sellers')} onClick={onClose}>{km ? 'លក់ដាច់' : 'Best sellers'}</Link>
          </div>
          <div className="mx-3 my-2 border-t border-[var(--line)]" />
          {link('/favorites', km ? 'ចំណូលចិត្ត' : 'Favorites', Heart)}
          <button type="button" className={row} onClick={() => { onClose(); setDrawerOpen(true); }}>
            <ShoppingBag size={19} strokeWidth={1.75} />{km ? 'កន្ត្រក' : 'Shopping bag'}
          </button>
          {link('/profile', km ? 'គណនី' : 'Account', User)}
        </nav>
        <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-[var(--line)] p-3 text-sm font-medium">
          <button type="button" onClick={() => setTheme(dark ? 'light' : 'dark')}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--wash)]">
            {dark ? <Sun size={17} /> : <Moon size={17} />}
            {dark ? (km ? 'របៀបភ្លឺ' : 'Light mode') : (km ? 'របៀបងងឹត' : 'Dark mode')}
          </button>
          <Link
            href={langHref}
            onClick={event => navigateStoreLocale(event, locale)}
            aria-label={km ? 'Switch to English' : 'Switch to Khmer'}
            title={km ? 'Switch to English' : 'Switch to Khmer'}
            className="flex min-h-11 items-center justify-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://flagcdn.com/w40/${km ? 'kh' : 'us'}.png`}
              alt={km ? 'Khmer' : 'English'}
              className="w-6 h-auto rounded-sm shadow-xs"
            />
          </Link>
        </div>
      </div>
    </dialog>
  );
}
