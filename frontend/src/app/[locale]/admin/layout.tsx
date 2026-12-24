'use client';

import { useEffect } from 'react';
import { useRouter } from '@/navigation';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import './mobile.css';
import { LayoutDashboard, Settings, Package, ShoppingCart, ArrowUpCircle, Layers, Tags, Users, Box, BarChart3, ScrollText, Send } from 'lucide-react';

import { useTranslations, useLocale } from 'next-intl';

export default function StoreAdminLayout({
 children,
}: {
 children: React.ReactNode;
}) {
 const router = useRouter();
 const user = useAuthStore((state) => state.user);
 const isHydrated = useAuthStore((state) => state._hasHydrated);
 const t = useTranslations('Dashboard');
 const locale = useLocale();



 useEffect(() => {
 if (isHydrated) {
  if (!user || user.role !== 'store_admin') {
  router.push('/login');
  }
 }
 }, [user, router, isHydrated]);

 if (!isHydrated || !user || user.role !== 'store_admin') {
 return (
  <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#080808]">
  <div className="animate-spin rounded-xl h-8 w-8 border-t-2 border-b-2 border-[#F97316]"></div>
  </div>
 );
 }

 const sidebarItems = [
 { label: t('dashboard'), href: '/admin', icon: <LayoutDashboard size={20} /> },
 { label: locale === 'km' ? 'របាយការណ៍' : 'Reports', href: '/admin/reports', icon: <BarChart3 size={20} /> },
 { label: locale === 'km' ? 'អតិថិជន' : 'Customers', href: '/admin/customers', icon: <Users size={20} /> },
 { label: locale === 'km' ? 'អ្នកចូលមើល Telegram' : 'Telegram Visitors', href: '/admin/telegram-visitors', icon: <Send size={20} /> },
 { label: t('categories'), href: '/admin/categories', icon: <Layers size={20} /> },
 { label: t('manage_products'), href: '/admin/products', icon: <Package size={20} /> },
 { label: locale === 'km' ? 'ស្តុក' : 'Inventory', href: '/admin/inventory', icon: <Box size={20} /> },
 { label: locale === 'km' ? 'ប្រូម៉ូសិន' : 'Promotions', href: '/admin/promotions', icon: <Tags size={20} /> },
 { label: t('order_tracking'), href: '/admin/orders', icon: <ShoppingCart size={20} /> },
 { label: locale === 'km' ? 'កំណត់ហេតុ' : 'Audit log', href: '/admin/audit', icon: <ScrollText size={20} /> },
 { label: t('upgrade_plan'), href: '/admin/upgrade', icon: <ArrowUpCircle size={20} /> },
 { label: t('settings'), href: '/admin/settings', icon: <Settings size={20} /> },
 ];

 return (
 <DashboardLayout contentClassName="merchant-content" shellClassName="merchant-admin-shell" mobileAppNavigation sidebarItems={sidebarItems} title={t('merchant_panel')}>
  {children}
 </DashboardLayout>
 );
}
