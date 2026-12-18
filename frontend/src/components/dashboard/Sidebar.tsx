'use client';

import { Link, usePathname, useRouter } from '@/navigation';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { X, LogOut, Activity, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { getMyStore } from '@/lib/cache/adminCache';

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
  const [storeLogo, setStoreLogo] = useState<string | null>(null);
  const [storeName, setStoreName] = useState<string | null>(null);
  const [localPendingHref, setLocalPendingHref] = useState<string | null>(null);
  const pendingHref = controlledPendingHref !== undefined ? controlledPendingHref : localPendingHref;

  useEffect(() => {
    setLocalPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    const timer = setTimeout(() => {
      items.forEach((item) => {
        if (item.href && item.href !== pathname) {
          try {
            router.prefetch(item.href);
          } catch {
            // silent
          }
        }
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [items, pathname, router]);

  useEffect(() => {
    const fetchStoreLogo = async () => {
      if (user?.token && user?.role === 'store_admin') {
        const myStore = await getMyStore(user.token, user._id);
        if (myStore?.branding?.logoUrl) setStoreLogo(myStore.branding.logoUrl);
        if (myStore?.name) setStoreName(myStore.name);
      }
    };
    fetchStoreLogo();
    window.addEventListener('storeUpdated', fetchStoreLogo);
    return () => window.removeEventListener('storeUpdated', fetchStoreLogo);
  }, [user]);

  const handleLogout = () => {
    const isSuperadmin = user?.role === 'superadmin';
    logout();
    if (isSuperadmin) {
      router.push('/superadmin/login');
    } else {
      router.push('/admin/login');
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
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Modern Sleek Charcoal Sidebar */}
      <aside 
        className={`fixed lg:static inset-y-0 left-0 z-50 w-full sm:w-[280px] lg:w-[248px] h-full bg-[#111622] text-white flex flex-col justify-between shrink-0 select-none transform transition-transform duration-200 ease-out border-r border-white/[0.06] overflow-hidden ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Top: Brand Header + Primary Nav */}
        <div className="flex flex-col min-h-0 flex-1">
          <div className="h-14 flex items-center justify-between px-4 border-b border-white/[0.06] shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-none bg-gradient-to-tr from-[#E84C3D] to-red-500 flex items-center justify-center text-white shadow-md shadow-red-500/20 shrink-0 overflow-hidden ring-1 ring-white/20">
                {storeLogo ? (
                  <img src={storeLogo} alt="Logo" className="w-full h-full object-cover" />
                ) : (
                  <Activity size={16} strokeWidth={2.5} />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-white truncate tracking-tight leading-tight">
                  {storeName || title || 'Amatak'}
                </p>
                <p className="text-[10px] text-gray-400 font-semibold tracking-wider uppercase truncate leading-tight">
                  {user?.role === 'superadmin' ? (isKm ? 'អ្នកគ្រប់គ្រងជាន់ខ្ពស់' : 'Super Admin') : (isKm ? 'ផ្ទាំងគ្រប់គ្រងហាង' : 'Merchant Hub')}
                </p>
              </div>
            </div>
            <button 
              onClick={onClose} 
              className="lg:hidden p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-none transition-colors"
              title="Close sidebar"
            >
              <X size={18} />
            </button>
          </div>

          {/* Primary Navigation Items */}
          <nav className="px-3 py-2 space-y-0.5 flex-1">
            {mainItems.map((item) => {
              const currentPath = pendingHref || pathname;
              const isActive = currentPath === item.href || (item.href !== '/admin' && item.href !== '/superadmin' && currentPath?.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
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
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-none text-[13px] font-semibold transition-colors duration-100 ${
                    isActive
                      ? "bg-white text-gray-900 shadow-md shadow-black/10 font-bold"
                      : "text-gray-400 hover:text-white hover:bg-white/[0.06]"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className={`shrink-0 transition-colors [&_svg]:w-[17px] [&_svg]:h-[17px] ${isActive ? 'text-gray-900' : 'text-gray-400'}`}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {pendingHref === item.href && pathname !== item.href && (
                    <Loader2 size={14} className="shrink-0 animate-spin text-gray-900" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Secondary Items + Logout */}
        <div className="px-3 py-2.5 border-t border-white/[0.06] space-y-0.5 shrink-0">
          {/* Secondary Nav (Settings, Upgrade, etc.) */}
          {bottomItems.length > 0 && (
            <div className="space-y-0.5 pb-1">
              {bottomItems.map((item) => {
                const currentPath = pendingHref || pathname;
                const isActive = currentPath === item.href || (item.href !== '/admin' && item.href !== '/superadmin' && currentPath?.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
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
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-none text-[13px] font-semibold transition-colors duration-100 ${
                      isActive
                        ? "bg-white text-gray-900 shadow-md shadow-black/10 font-bold"
                        : "text-gray-400 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className={`shrink-0 transition-colors [&_svg]:w-[17px] [&_svg]:h-[17px] ${isActive ? 'text-gray-900' : 'text-gray-400'}`}>
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {pendingHref === item.href && pathname !== item.href && (
                      <Loader2 size={14} className="shrink-0 animate-spin text-gray-900" />
                    )}
                  </Link>
                );
              })}
            </div>
          )}

          {/* Clean Logout Button */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-none text-[13px] font-semibold text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors group"
          >
            <LogOut size={17} className="shrink-0 transition-transform group-hover:-translate-x-0.5" />
            <span>{isKm ? 'ចាកចេញ' : 'Log out'}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
