'use client';

import { useTheme } from 'next-themes';
import { Menu, Moon, Sun, User as UserIcon, LogOut, Settings as SettingsIcon, ChevronDown, Search, Bell, Package, Tag, ShoppingCart, Loader2, CheckCheck, ShoppingBag, AlertTriangle } from 'lucide-react';
import { useEffect, useState, useRef, useMemo } from 'react';
import { Link, usePathname, useRouter } from '@/navigation';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useLocale } from 'next-intl';
import { useDebounce } from '@/hooks/useDebounce';
import { StoreLogo, useMerchantBrand } from './StoreLogo';

interface TopbarProps {
  onMenuClick: () => void;
  pageTitle: string;
  showMenuButton?: boolean;
}

interface NotificationItem {
  id: string;
  type: 'order' | 'stock' | 'plan' | 'store' | 'user';
  title: string;
  message: string;
  time: string;
  status?: string;
  paymentStatus?: string;
  link: string;
}

export function Topbar({ onMenuClick, showMenuButton = true }: TopbarProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  
  const user = useAuthStore((state) => state.user);
  const brand = useMerchantBrand();
  const logout = useAuthStore((state) => state.logout);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const locale = useLocale();
  const isKm = locale === 'km';

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [completedQuery, setCompletedQuery] = useState('');
  const [searchFailed, setSearchFailed] = useState(false);
  const isSearching = !!searchQuery.trim() && searchQuery !== completedQuery;
  const [searchResults, setSearchResults] = useState<{ products: any[], categories: any[], orders: any[] }>({ products: [], categories: [], orders: [] });
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Dynamic Notifications State
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const [notifFilter, setNotifFilter] = useState<'all' | 'order' | 'alert'>('all');

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // Load read notification IDs from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('amatak_read_notifications');
      if (saved) setReadNotificationIds(JSON.parse(saved));
    } catch {}
  }, []);

  // Fetch real notifications
  const fetchNotifications = async () => {
    if (!user?.token || document.hidden) return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/notifications`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  };

  useEffect(() => {
    setMounted(true);
    fetchNotifications();

    document.addEventListener('visibilitychange', fetchNotifications);
    const interval = setInterval(fetchNotifications, 60000);
    window.addEventListener('storeUpdated', fetchNotifications);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', fetchNotifications);
      window.removeEventListener('storeUpdated', fetchNotifications);
    };
  }, [user]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchResults(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const fetchSearchResults = async () => {
      if (!debouncedSearchQuery.trim()) {
        setCompletedQuery('');
        setSearchResults({ products: [], categories: [], orders: [] });
        return;
      }

      setCompletedQuery('');
      setSearchFailed(false);
      try {
        const token = useAuthStore.getState().user?.token;
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/search?q=${encodeURIComponent(debouncedSearchQuery)}`, {
          signal: controller.signal,
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        const data = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok || !data.success) throw new Error('Search failed');
        setSearchResults(data.data);
      } catch {
        if (!controller.signal.aborted) setSearchFailed(true);
      } finally {
        if (!controller.signal.aborted) setCompletedQuery(debouncedSearchQuery);
      }
    };

    fetchSearchResults();
    return () => controller.abort();
  }, [debouncedSearchQuery]);

  const handleSearchResultClick = (path: string) => {
    setShowSearchResults(false);
    setSearchQuery('');
    router.push(path);
  };

  // Notification Helpers
  const unreadCount = useMemo(() => {
    return notifications.filter(n => !readNotificationIds.includes(n.id)).length;
  }, [notifications, readNotificationIds]);

  const markAllAsRead = () => {
    const allIds = notifications.map(n => n.id);
    setReadNotificationIds(allIds);
    try {
      localStorage.setItem('amatak_read_notifications', JSON.stringify(allIds));
    } catch {}
  };

  const markOneAsRead = (id: string, link: string) => {
    if (!readNotificationIds.includes(id)) {
      const updated = [...readNotificationIds, id];
      setReadNotificationIds(updated);
      try {
        localStorage.setItem('amatak_read_notifications', JSON.stringify(updated));
      } catch {}
    }
    setIsNotifOpen(false);
    router.push(link);
  };

  const filteredNotifications = useMemo(() => {
    return notifications.filter(n => {
      if (notifFilter === 'order') return n.type === 'order';
      if (notifFilter === 'alert') return n.type !== 'order';
      return true;
    });
  }, [notifications, notifFilter]);

  const formatTimeAgo = (dateString: string) => {
    const diffMs = Date.now() - new Date(dateString).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return isKm ? 'ទើបតែឥឡូវ' : 'Just now';
    if (diffMins < 60) return `${diffMins}m ${isKm ? 'មុន' : 'ago'}`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ${isKm ? 'មុន' : 'ago'}`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ${isKm ? 'មុន' : 'ago'}`;
  };

  return (
    <header className="h-12 bg-white dark:bg-[#111622] border-b border-slate-200/80 dark:border-white/[0.06] z-30 flex items-center shrink-0 relative transition-colors">
      <div className="w-full min-w-0 max-w-[1500px] mx-auto px-3 sm:px-5 lg:px-6 flex flex-nowrap items-center justify-between py-1 gap-2 sm:gap-3">
        
        {/* Left: Mobile hamburger + Global Search */}
        <div className="contents md:flex md:items-center md:gap-3 md:min-w-0 md:flex-1">
          {!showMenuButton && (
            <div className="flex shrink-0 items-center lg:hidden">
              <StoreLogo src={brand?.logo} name={brand?.name} size={28} />
            </div>
          )}
          {showMenuButton && <button
            onClick={onMenuClick}
            aria-label={isKm ? "ម៉ឺនុយ" : "Menu"}
            className="lg:hidden grid size-8 shrink-0 place-items-center text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/[0.06] transition-colors rounded-md"
          >
            <Menu size={18} />
          </button>}
          
          <div ref={searchRef} className="relative order-none w-full min-w-0 max-w-md md:flex-1">
            <label className="flex items-center gap-2 h-8 px-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] rounded-md w-full text-gray-600 dark:text-gray-400 focus-within:border-gray-400 dark:focus-within:border-white/20 focus-within:ring-2 focus-within:ring-gray-200 dark:focus-within:ring-white/5 transition-colors">
              <Search size={14} className="text-gray-400 shrink-0" />
              <input 
                type="text"
                aria-label={isKm ? "ស្វែងរកផលិតផល ឬការបញ្ជាទិញ" : "Search products or orders"}
                placeholder={locale === 'km' ? 'ស្វែងរកផលិតផល ឬការបញ្ជាទិញ...' : 'Search anything...'}
                className="bg-transparent border-none outline-none min-w-0 w-full flex-1 h-full py-0 leading-5 text-base lg:text-xs text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 font-medium"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setShowSearchResults(true); }}
                onKeyDown={e => { if (e.key === "Escape") setShowSearchResults(false); }}
                onFocus={() => setShowSearchResults(true)}
              />
              {isSearching && <Loader2 size={14} className="shrink-0 animate-spin text-gray-400" />}
            </label>

            {/* Dropdown Results */}
            {showSearchResults && !isSearching && searchQuery.trim() !== '' && (
              <div className="absolute top-full mt-2 left-0 w-full bg-white dark:bg-[#161922] rounded-xl shadow-2xl border border-gray-200/80 dark:border-white/[0.08] overflow-hidden z-50">
                <div className="max-h-[min(60dvh,calc(100dvh-9rem))] overflow-y-auto overscroll-contain py-2 [overflow-wrap:anywhere]">
                  {searchFailed ? <p role="status" className="p-4 text-sm">{isKm ? 'មិនអាចស្វែងរកបាន។ សូមព្យាយាមម្ដងទៀត។' : 'Search failed. Please try again.'}</p> : <>
                  {/* Products */}
                  {searchResults.products.length > 0 && (
                    <div className="mb-2">
                      <div className="px-4 py-1.5 text-xs font-bold text-gray-400 uppercase tracking-wider">Products</div>
                      {searchResults.products.map(p => (
                        <button key={p._id} onClick={() => handleSearchResultClick(`/admin/products`)} className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-3 transition-colors">
                          <Package size={16} className="text-gray-400" />
                          <div className="flex-1 truncate">
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{p.name?.en || p.name}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">SKU: {p.sku || 'N/A'} • ${p.price}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Orders */}
                  {searchResults.orders.length > 0 && (
                    <div className="mb-2">
                      <div className="px-4 py-1.5 text-xs font-bold text-gray-400 uppercase tracking-wider">Orders</div>
                      {searchResults.orders.map(o => (
                        <button key={o._id} onClick={() => handleSearchResultClick(`/admin/orders`)} className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-3 transition-colors">
                          <ShoppingCart size={16} className="text-gray-400" />
                          <div className="flex-1 truncate">
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">Order #{o.orderId || o._id?.substring(0, 8)}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">{o.customerInfo?.name || 'Guest'} • ${o.totalAmount}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Categories */}
                  {searchResults.categories.length > 0 && (
                    <div className="mb-2">
                      <div className="px-4 py-1.5 text-xs font-bold text-gray-400 uppercase tracking-wider">Categories</div>
                      {searchResults.categories.map(c => (
                        <button key={c._id} onClick={() => handleSearchResultClick(`/admin/categories`)} className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-3 transition-colors">
                          <Tag size={16} className="text-gray-400" />
                          <div className="flex-1 truncate">
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{c.name?.en || c.name}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {!isSearching && searchResults.products.length === 0 && searchResults.orders.length === 0 && searchResults.categories.length === 0 && (
                    <div className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                      No results found for &quot;{searchQuery}&quot;
                    </div>
                  )}
                  </>}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Floating action icons + Notification Center + Profile Pill */}
        <div className="flex shrink-0 items-center gap-2 xl:gap-4">
          
          {/* REAL DYNAMIC NOTIFICATION CENTER */}
          <div className="xl:relative" ref={notifRef}>
            <button
              onClick={() => setIsNotifOpen(!isNotifOpen)}
              className="w-10 h-10 rounded-xl bg-gray-50 dark:bg-white/[0.04] border border-gray-200 dark:border-white/[0.08] flex items-center justify-center text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/[0.08] transition-colors relative"
              title="Notifications"
              aria-expanded={isNotifOpen}
              aria-controls={isNotifOpen ? "admin-notifications" : undefined}
            >
              <Bell size={18} />
              
              {/* Dynamic Unread Badge */}
              {unreadCount > 0 && (
                <span className="min-w-4 h-4 px-1 rounded-xl bg-[#F97316] text-white text-[10px] font-black flex items-center justify-center absolute -top-1 -right-1 shadow-md shadow-orange-500/30 animate-pulse">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Floating Notification Drawer Dropdown */}
            {isNotifOpen && (
              <div id="admin-notifications" className="absolute top-full inset-x-3 mx-auto sm:ml-auto sm:mr-0 sm:right-8 sm:w-96 xl:left-auto xl:right-0 xl:mt-3 flex flex-col max-h-[calc(100dvh-5rem-env(safe-area-inset-bottom))] bg-white dark:bg-[#13161F] border border-gray-200/90 dark:border-white/[0.08] rounded-xl shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                
                {/* Header */}
                <div className="shrink-0 p-3 sm:p-4 border-b border-gray-200/80 dark:border-white/[0.06] flex flex-wrap gap-2 items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                      {isKm ? 'ការជូនដំណឹង' : 'Notifications'}
                    </h3>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-xl text-[10px] font-bold bg-[#F97316]/10 text-[#F97316] dark:bg-[#F97316]/10 dark:text-[#F97316]">
                        {unreadCount} {isKm ? 'ថ្មី' : 'new'}
                      </span>
                    )}
                  </div>

                  {unreadCount > 0 && (
                    <button
                      onClick={markAllAsRead}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors rounded-xl"
                    >
                      <CheckCheck size={13} />
                      <span>{isKm ? 'អានទាំងអស់' : 'Mark all read'}</span>
                    </button>
                  )}
                </div>

                {/* Filter Tabs */}
                <div className="flex shrink-0 items-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 bg-gray-50/70 dark:bg-[#171B26] border-b border-gray-200/80 dark:border-white/[0.04] text-xs font-bold">
                  <button
                    onClick={() => setNotifFilter('all')}
                    className={`flex-1 sm:flex-none px-1 sm:px-3 py-2 sm:py-1 rounded-xl transition-colors ${
                      notifFilter === 'all'
                        ? 'bg-white dark:bg-white text-gray-900 shadow-xs'
                        : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                    }`}
                  >
                    {isKm ? 'ទាំងអស់' : 'All'}
                  </button>
                  <button
                    onClick={() => setNotifFilter('order')}
                    className={`flex-1 sm:flex-none px-1 sm:px-3 py-2 sm:py-1 rounded-xl transition-colors ${
                      notifFilter === 'order'
                        ? 'bg-white dark:bg-white text-gray-900 shadow-xs'
                        : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                    }`}
                  >
                    {isKm ? 'ការបញ្ជាទិញ' : 'Orders'}
                  </button>
                  <button
                    onClick={() => setNotifFilter('alert')}
                    className={`flex-1 sm:flex-none px-1 sm:px-3 py-2 sm:py-1 rounded-xl transition-colors ${
                      notifFilter === 'alert'
                        ? 'bg-white dark:bg-white text-gray-900 shadow-xs'
                        : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                    }`}
                  >
                    {isKm ? 'ការដាស់តឿន' : 'Alerts'}
                  </button>
                </div>

                {/* Notification List */}
                <div className="min-h-0 max-h-[380px] overflow-y-auto overscroll-contain divide-y divide-gray-50 dark:divide-white/[0.03]">
                  {filteredNotifications.map((notif) => {
                    const isUnread = !readNotificationIds.includes(notif.id);

                    return (
                      <div
                        key={notif.id}
                        onClick={() => markOneAsRead(notif.id, notif.link)}
                        className={`p-4 flex items-start gap-3.5 cursor-pointer transition-all hover:bg-gray-50/80 dark:hover:bg-white/[0.03] ${
                          isUnread ? 'bg-red-50/20 dark:bg-red-950/10' : ''
                        }`}
                      >
                        {/* Notification Icon */}
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                          notif.type === 'order'
                            ? (notif.paymentStatus === 'PAID' ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300' : 'bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300')
                            : notif.type === 'stock'
                            ? 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                            : 'bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300'
                        }`}>
                          {notif.type === 'order' && <ShoppingBag size={16} />}
                          {notif.type === 'stock' && <Package size={16} />}
                          {notif.type === 'plan' && <AlertTriangle size={16} />}
                          {notif.type === 'store' && <ShoppingBag size={16} />}
                          {notif.type === 'user' && <UserIcon size={16} />}
                        </div>

                        {/* Text Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <p className={`text-xs font-bold truncate ${isUnread ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'}`}>
                              {notif.title}
                            </p>
                            <span className="text-[10px] font-semibold text-gray-400 shrink-0">
                              {formatTimeAgo(notif.time)}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
                            {notif.message}
                          </p>
                        </div>

                        {/* Unread indicator dot */}
                        {isUnread && (
                          <span className="w-2 h-2 rounded-xl bg-[#F97316] shrink-0 mt-1.5 ring-2 ring-white dark:ring-gray-900" />
                        )}
                      </div>
                    );
                  })}

                  {filteredNotifications.length === 0 && (
                    <div className="py-12 px-4 text-center">
                      <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto text-gray-400 mb-2">
                        <CheckCheck size={20} />
                      </div>
                      <p className="text-xs font-bold text-gray-700 dark:text-gray-300">
                        {isKm ? 'មិនមានការជូនដំណឹងថ្មីទេ' : 'All caught up!'}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {isKm ? 'អ្នកនឹងទទួលបានការជូនដំណឹងនៅពេលមានការបញ្ជាទិញថ្មី' : 'New orders and stock alerts will appear here.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Footer Link */}
                <div className="shrink-0 p-3 border-t border-gray-200/80 dark:border-white/[0.06] bg-gray-50/50 dark:bg-[#171B26] text-center">
                  <Link
                    href="/admin/orders"
                    onClick={() => setIsNotifOpen(false)}
                    className="text-xs font-bold text-[#F97316] hover:underline"
                  >
                    {isKm ? 'មើលការបញ្ជាទិញទាំងអស់' : 'View all orders'} &rarr;
                  </Link>
                </div>

              </div>
            )}
          </div>

          {/* Dark mode toggle */}
          {mounted && (
            <button
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="hidden h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-gray-400 dark:hover:bg-white/[0.08] dark:hover:text-white sm:flex"
              aria-label="Toggle Dark Mode"
            >
              {resolvedTheme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          )}

          {/* Language toggle */}
          <Link
            href={pathname}
            locale={locale === 'en' ? 'km' : 'en'}
            className="flex h-10 w-10 shrink-0 items-center justify-center transition-opacity hover:opacity-80"
            title="Toggle Language"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={locale === 'en' ? 'https://flagcdn.com/w40/us.png' : 'https://flagcdn.com/w40/kh.png'}
              alt={locale === 'en' ? 'English' : 'Khmer'}
              className="h-auto w-6"
            />
          </Link>

          {/* User Profile Pill (Avatar + Name + Email) */}
          {user && (
            <div className="relative" ref={dropdownRef}>
              <button 
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center gap-1 rounded-xl border border-gray-200 bg-gray-50 px-1.5 py-1.5 transition-all hover:bg-gray-100 dark:border-white/[0.08] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] sm:gap-3 sm:pl-2 sm:pr-3"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#F97316] to-orange-400 overflow-hidden flex items-center justify-center text-white text-xs font-black shadow-sm ring-1 ring-gray-200 dark:ring-white/10 shrink-0">
                  {user.profilePic ? (
                    <img src={user.profilePic} referrerPolicy="no-referrer" alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    user.name?.charAt(0).toUpperCase() || <UserIcon size={14} />
                  )}
                </div>
                <div className="hidden xl:flex flex-col text-left leading-tight">
                  <span className="text-xs font-bold text-gray-900 dark:text-white truncate max-w-[120px]">{user.name || 'Admin'}</span>
                  <span className="text-[10px] text-gray-500 dark:text-gray-400 truncate max-w-[120px]">{user.email}</span>
                </div>
                <ChevronDown size={14} className={`hidden text-gray-400 transition-transform duration-200 sm:block ${isDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#161922] rounded-xl shadow-2xl border border-gray-200/80 dark:border-white/[0.08] overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-3 border-b border-gray-200/80 dark:border-white/[0.06]">
                    <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{user.name || 'Admin User'}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">{user.email}</p>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <Link 
                      href="/admin/settings" 
                      onClick={() => setIsDropdownOpen(false)}
                      className="flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/[0.05] rounded-xl transition-colors"
                    >
                      <SettingsIcon size={16} className="text-gray-400" />
                      {locale === 'km' ? 'ការកំណត់' : 'Settings'}
                    </Link>
                    <button 
                      onClick={() => {
                        setIsDropdownOpen(false);
                        const isSuperadmin = user?.role === 'superadmin';
                        logout();
                        if (isSuperadmin) {
                          router.push('/superadmin/login');
                        } else {
                          router.push('/login');
                        }
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors"
                    >
                      <LogOut size={16} />
                      {locale === 'km' ? 'ចាកចេញ' : 'Log out'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
