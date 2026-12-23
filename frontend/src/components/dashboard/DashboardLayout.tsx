'use client';

import { useState, useEffect } from 'react';
import { Sidebar, SidebarItem } from './Sidebar';
import { Topbar } from './Topbar';
import { Link, usePathname } from '@/navigation';
import { MoreHorizontal } from 'lucide-react';
import { useLocale } from 'next-intl';

interface DashboardLayoutProps {
  contentClassName?: string;
  shellClassName?: string;
  mobileAppNavigation?: boolean;
  children: React.ReactNode;
  sidebarItems: SidebarItem[];
  title: string;
}

export function DashboardLayout({ children, sidebarItems, title, contentClassName = '', shellClassName = '', mobileAppNavigation = false }: DashboardLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const pathname = usePathname();
  const isKm = useLocale() === 'km';

  useEffect(() => {
    setNavigatingTo(null);
  }, [pathname]);

  useEffect(() => {
    if (!navigatingTo) return;
    const timer = setTimeout(() => setNavigatingTo(null), 6000);
    return () => clearTimeout(timer);
  }, [navigatingTo]);

  const isNavigating = Boolean(navigatingTo && navigatingTo !== pathname);
  const mobileTabHrefs = ['/admin', '/admin/orders', '/admin/products', '/admin/settings'];
  const mobileTabItems = mobileTabHrefs
    .map(href => sidebarItems.find(item => item.href === href))
    .filter((item): item is SidebarItem => Boolean(item));
  const isMobileTabActive = (href: string) =>
    pathname === href || (href !== '/admin' && Boolean(pathname?.startsWith(href)));
  const isMoreActive = !mobileTabItems.some(item => isMobileTabActive(item.href));
  const mobileShortLabel = (href: string) => {
    if (isKm) {
      return {
        '/admin': 'ទំព័រដើម',
        '/admin/orders': 'ការបញ្ជាទិញ',
        '/admin/products': 'ផលិតផល',
        '/admin/settings': 'កំណត់',
      }[href] || '';
    }
    return {
      '/admin': 'Home',
      '/admin/orders': 'Orders',
      '/admin/products': 'Products',
      '/admin/settings': 'Settings',
    }[href] || '';
  };

  return (
    <div className={`h-screen supports-[height:100dvh]:h-dvh print:!h-auto bg-slate-50/70 dark:bg-[#0E1117] print:bg-white flex print:block overflow-hidden print:overflow-visible font-sans ${shellClassName}`}>
      {/* Sidebar */}
      <div className="print:hidden h-full shrink-0 flex">
        <Sidebar 
          items={sidebarItems} 
          title={title}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          pendingHref={navigatingTo}
          onNavigateStart={(href) => setNavigatingTo(href)}
        />
      </div>

      {/* Main Content Area */}
      <div className="relative flex-1 flex flex-col min-w-0 overflow-hidden print:overflow-visible">
        {isNavigating && (
          <div className="print:hidden absolute top-0 left-0 right-0 h-[3px] z-50 overflow-hidden bg-[#F97316]/15">
            <div className="h-full w-1/2 bg-[#F97316] animate-pulse" />
          </div>
        )}
        <div className="print:hidden">
          <Topbar 
            pageTitle={title} 
            onMenuClick={() => setIsSidebarOpen(true)} 
            showMenuButton={!mobileAppNavigation}
          />
        </div>
        
        <main className="flex-1 overflow-y-auto print:overflow-visible">
          <div className={`${contentClassName} w-full max-w-[1500px] mx-auto px-4 sm:px-5 lg:px-6 py-4 print:p-0 transition-opacity duration-100 ${isNavigating ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}>
            {children}
          </div>
        </main>
      </div>
      {mobileAppNavigation && (
        <nav
          aria-label={isKm ? 'ការរុករកចម្បង' : 'Main navigation'}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white pb-[env(safe-area-inset-bottom)] text-slate-500 shadow-lg shadow-black/5 dark:border-white/[0.08] dark:bg-[#111622] lg:hidden"
        >
          <div className="grid min-h-14 grid-cols-5">
            {mobileTabItems.map(item => {
              const isActive = isMobileTabActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    if (pathname !== item.href) setNavigatingTo(item.href);
                    setIsSidebarOpen(false);
                  }}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-1 text-[10px] font-medium transition-colors ${isActive ? 'text-[#F97316]' : 'text-slate-500 dark:text-slate-400'}`}
                >
                  <span className="[&_svg]:size-[18px]">{item.icon}</span>
                  <span className="max-w-full truncate !text-[10px]">{mobileShortLabel(item.href)}</span>
                </Link>
              );
            })}
            <button
              type="button"
              aria-label={isKm ? 'ច្រើនទៀត' : 'More'}
              aria-expanded={isSidebarOpen}
              onClick={() => setIsSidebarOpen(true)}
              className={`flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-1 text-[10px] font-medium transition-colors ${isMoreActive ? 'text-[#F97316]' : 'text-slate-500 dark:text-slate-400'}`}
            >
              <MoreHorizontal size={18} />
              <span className="!text-[10px]">{isKm ? 'ច្រើនទៀត' : 'More'}</span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
