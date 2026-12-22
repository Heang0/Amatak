'use client';

import { Link, usePathname, useRouter } from '@/navigation';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { X, LogOut, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { StoreLogo, useMerchantBrand } from './StoreLogo';

export type SidebarItem = {
  label: string;
  href: string;
  icon: React.ReactNode;
};

interface SidebarProps {
  items: SidebarItem[];
  title: string;
  isOpen: boolean;
  onClose: () => void;
  pendingHref?: string | null;
  onNavigateStart?: (href: string) => void;
}

export function Sidebar({ items, title, isOpen, onClose, pendingHref: controlledPendingHref, onNavigateStart }: SidebarProps) {
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const router = useRouter();
  const locale = useLocale();
  const isKm = locale === 'km';
  const brand = useMerchantBrand();
  const [localPendingHref, setLocalPendingHref] = useState<string | null>(null);
  const pendingHref = controlledPendingHref !== undefined ? controlledPendingHref : localPendingHref;

  useEffect(() => {
    setLocalPendingHref(null);
  }, [pathname]);

  const handleLogout = () => {
    const isSuperadmin = user?.role === 'superadmin';
    logout();
    if (isSuperadmin) {
      router.push('/superadmin/login');
    } else {
      router.push('/login');
    }
  };

  // Separate main items from settings/secondary items
  const mainItems = items.filter(item => !item.href.includes('settings') && !item.href.includes('upgrade'));
  const bottomItems = items.filter(item => item.href.includes('settings') || item.href.includes('upgrade'));

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Modern SaaS Sidebar */}
      <aside 
        aria-label={title}
        className={`fixed lg:static inset-y-0 left-0 z-[61] lg:z-auto w-[min(88vw,300px)] lg:w-[220px] h-full supports-[height:100dvh]:h-dvh bg-white dark:bg-[#111622] text-gray-900 dark:text-white flex flex-col shrink-0 select-none transition-[transform,visibility] duration-200 ease-out border-r border-gray-200/80 dark:border-white/[0.06] pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] ${
          isOpen ? "translate-x-0" : "invisible -translate-x-full lg:visible lg:translate-x-0"
        }`}
      >
        {/* Keep the close control visible while all menu sections scroll together. */}
        <div className="h-16 lg:h-[72px] flex items-center justify-between px-4 lg:px-5 border-b border-gray-200/80 dark:border-white/[0.06] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <StoreLogo src={brand?.logo} name={brand?.name} />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-gray-900 dark:text-white truncate tracking-tight leading-tight">
                {brand?.name || title || 'Amatak'}
              </p>
              <p className="text-[11px] text-gray-500 dark:text-gray-300 font-medium truncate leading-relaxed">
                {user?.role === 'superadmin' ? (isKm ? 'អ្នកគ្រប់គ្រងជាន់ខ្ពស់' : 'Super Admin') : (isKm ? 'ផ្ទាំងគ្រប់គ្រងហាង' : 'Merchant Hub')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden grid size-11 shrink-0 place-items-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-white/10 rounded-xl transition-colors"
            title="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 flex flex-col overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          <nav className="px-3 py-3 space-y-1 grow shrink-0">
            <p className="px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400 dark:text-gray-500">
              {isKm ? 'ការងារ' : 'Workspace'}
            </p>
            {mainItems.map((item) => {
              const currentPath = pendingHref || pathname;
              const isActive = currentPath === item.href || (item.href !== '/admin' && item.href !== '/superadmin' && currentPath?.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onFocus={() => router.prefetch(item.href)}
                  onMouseEnter={() => {
                    try { router.prefetch(item.href); } catch {}
                  }}
                  onClick={() => {
                    if (pathname !== item.href) {
                      setLocalPendingHref(item.href);
                      onNavigateStart?.(item.href);
                    }
                    onClose();
                  }}
                  className={`flex min-h-12 items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors duration-100 lg:min-h-0 lg:py-2.5 ${
                    isActive
                      ? "bg-[#F97316]/10 text-[#F97316] dark:bg-[#F97316]/15 dark:text-[#F97316] font-semibold"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className={`shrink-0 transition-colors [&_svg]:w-[17px] [&_svg]:h-[17px] ${isActive ? 'text-[#F97316] dark:text-[#F97316]' : 'text-gray-500 dark:text-gray-400'}`}>
                      {item.icon}
                    </span>
                    <span className="min-w-0 leading-6 [overflow-wrap:anywhere]">{item.label}</span>
                  </span>
                  {pendingHref === item.href && pathname !== item.href && (
                    <Loader2 size={14} className="shrink-0 animate-spin text-[#F97316]" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Bottom Section: Secondary Items + Logout */}
          <div className="px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-gray-200/80 dark:border-white/[0.06] space-y-1 shrink-0">
            {/* Secondary Nav (Settings, Upgrade, etc.) */}
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400 dark:text-gray-500">
              {isKm ? 'គណនី' : 'Account'}
            </p>
            {bottomItems.length > 0 && (
              <div className="space-y-0.5 pb-1">
                {bottomItems.map((item) => {
                  const currentPath = pendingHref || pathname;
                  const isActive = currentPath === item.href || (item.href !== '/admin' && item.href !== '/superadmin' && currentPath?.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      onFocus={() => router.prefetch(item.href)}
                      onMouseEnter={() => {
                        try { router.prefetch(item.href); } catch {}
                      }}
                      onClick={() => {
                        if (pathname !== item.href) {
                          setLocalPendingHref(item.href);
                          onNavigateStart?.(item.href);
                        }
                        onClose();
                      }}
                      className={`flex min-h-12 items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors duration-100 lg:min-h-0 lg:py-2.5 ${
                        isActive
                          ? "bg-[#F97316]/10 text-[#F97316] dark:bg-[#F97316]/15 dark:text-[#F97316] font-semibold"
                          : "text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-white/[0.06]"
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className={`shrink-0 transition-colors [&_svg]:w-[17px] [&_svg]:h-[17px] ${isActive ? 'text-[#F97316] dark:text-[#F97316]' : 'text-gray-500 dark:text-gray-400'}`}>
                          {item.icon}
                        </span>
                        <span className="min-w-0 leading-6 [overflow-wrap:anywhere]">{item.label}</span>
                      </span>
                      {pendingHref === item.href && pathname !== item.href && (
                        <Loader2 size={14} className="shrink-0 animate-spin text-[#F97316]" />
                      )}
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Clean Logout Button */}
            <button
              onClick={handleLogout}
              className="w-full flex min-h-12 items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:text-red-600 hover:bg-red-50 dark:text-gray-400 dark:hover:text-red-400 dark:hover:bg-red-500/10 transition-colors group lg:min-h-0 lg:py-2.5"
            >
              <LogOut size={17} className="shrink-0 transition-transform group-hover:-translate-x-0.5" />
              <span>{isKm ? 'ចាកចេញ' : 'Log out'}</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
