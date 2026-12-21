'use client';

import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { useState, useEffect, useMemo } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useLocale } from 'next-intl';
import { Users, Search, Download, UserCheck, UserX, DollarSign, Phone, Mail, MapPin, X, ShoppingBag, ChevronDown } from 'lucide-react';
import { getMyStore, getCachedAdminData, setCachedAdminData } from '@/lib/cache/adminCache';

interface CustomerOrderSummary {
  currency?: string;
  _id: string;
  totalAmount: number;
  orderStatus: string;
  paymentMethod?: string;
  orderSource?: string;
  itemCount: number;
  createdAt: string;
}

interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  isGuest: boolean;
  totalOrders: number;
  totalSpent: number;
  spentKHR?: number;
  joinedAt: string;
  lastOrderAt?: string;
  recentOrders?: CustomerOrderSummary[];
}

export default function AdminCustomersPage() {
  const user = useAuthStore((state) => state.user);
  const locale = useLocale();
  const isKm = locale === 'km';

  const cacheKey = user?._id ? `customers:${user._id}` : '';
  const [customers, setCustomers] = useState<Customer[]>(() => (cacheKey ? getCachedAdminData<Customer[]>(cacheKey) : null) || []);
  const [loading, setLoading] = useState(() => !(cacheKey && getCachedAdminData(cacheKey)));
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [sortBy, setSortBy] = useState<'spent' | 'orders' | 'recent'>('spent');
  const [visibleCount, setVisibleCount] = useState(50);
  useEffect(() => setVisibleCount(50), [searchQuery, typeFilter, sortBy]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  useEffect(() => {
    if (!user?.token) return;
    const cached = cacheKey ? getCachedAdminData<Customer[]>(cacheKey) : null;
    if (cached) {
      setCustomers(cached);
      setLoading(false);
    }

    const controller = new AbortController();
    const fetchCustomers = async () => {
      try {
        const myStore = await getMyStore(user.token, user._id);
        if (myStore?._id) {
          const customersRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${myStore._id}/customers`, {
            signal: controller.signal, headers: { Authorization: `Bearer ${user.token}` }
          });
          const data = await customersRes.json();
          if (!controller.signal.aborted && customersRes.ok && Array.isArray(data)) {
            setCustomers(data);
            if (cacheKey) setCachedAdminData(cacheKey, data);
          }
        }
      } catch (err) {
        if (!controller.signal.aborted) console.error('Error fetching customers:', err);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchCustomers();
    return () => controller.abort();
  }, [user, cacheKey]);

  const stats = useMemo(() => {
    const total = customers.length;
    const registered = customers.filter((c) => !c.isGuest).length;
    const guests = customers.filter((c) => c.isGuest).length;
    const revenue = customers.reduce((sum, c) => sum + (c.totalSpent || 0), 0);
    return { total, registered, guests, revenue, khr: customers.reduce((n,c)=>n+(c.spentKHR||0),0) };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (typeFilter === 'registered' && c.isGuest) return false;
        if (typeFilter === 'guest' && !c.isGuest) return false;
        if (!query) return true;
        return (
          c.name.toLowerCase().includes(query) ||
          (c.phone && c.phone.toLowerCase().includes(query)) ||
          (c.email && c.email.toLowerCase().includes(query)) ||
          (c.address && c.address.toLowerCase().includes(query))
        );
      })
      .sort((a, b) => {
        if (sortBy === 'orders') return b.totalOrders - a.totalOrders;
        if (sortBy === 'recent') {
          return new Date(b.lastOrderAt || b.joinedAt).getTime() - new Date(a.lastOrderAt || a.joinedAt).getTime();
        }
        return b.totalSpent - a.totalSpent;
      });
  }, [customers, searchQuery, typeFilter, sortBy]);

  const handleExportCSV = () => {
    if (filteredCustomers.length === 0) return;
    const headers = ['Name', 'Type', 'Phone', 'Email', 'Address', 'Total Orders', 'Total Spent ($)', 'KHR', 'Last Order Date'];
    const rows = filteredCustomers.map((c) => [
      `"${(c.name || '').replace(/"/g, '""')}"`,
      c.isGuest ? 'Guest' : 'Registered',
      `"${(c.phone || '').replace(/"/g, '""')}"`,
      `"${(c.email || '').replace(/"/g, '""')}"`,
      `"${(c.address || '').replace(/"/g, '""')}"`,
      c.totalOrders,
      c.totalSpent.toFixed(2), c.spentKHR || 0,
      new Date(c.lastOrderAt || c.joinedAt).toISOString().split('T')[0],
    ].join(','));

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `customers_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center gap-3 bg-white dark:bg-[#111111] border border-gray-100 dark:border-white/10 rounded-none">
        <div className="w-8 h-8 border-2 border-red-500/20 border-t-[#E84C3D] rounded-none animate-spin" />
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
          {isKm ? 'កំពុងទាញយកទិន្នន័យអតិថិជន...' : 'Loading customers...'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <AdminPageTitle>{isKm ? 'ការគ្រប់គ្រងអតិថិជន' : 'Customers'}</AdminPageTitle>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {isKm ? 'អតិថិជនដែលបានទិញទំនិញ និងទូទាត់ប្រាក់រួចរាល់ពីហាងរបស់អ្នក' : 'Buyers with completed paid orders across your online store and POS'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          disabled={filteredCustomers.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#E84C3D] text-white rounded-none text-sm font-bold shadow-sm hover:bg-red-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed self-start sm:self-auto"
        >
          <Download size={16} />
          {isKm ? 'ទាញយក CSV' : 'Export CSV'}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => setTypeFilter('all')}
          className={`text-left bg-white dark:bg-[#111111] p-6 rounded-none border transition-shadow shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none hover:shadow-lg ${
            typeFilter === 'all' ? 'border-[#E84C3D]' : 'border-gray-100 dark:border-white/10'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                {isKm ? 'អតិថិជនសរុប' : 'Total Customers'}
              </p>
              <h3 className="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">{stats.total}</h3>
            </div>
            <div className="p-3 rounded-none bg-red-50 dark:bg-[#E84C3D]/10 text-[#E84C3D]">
              <Users size={22} />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTypeFilter('registered')}
          className={`text-left bg-white dark:bg-[#111111] p-6 rounded-none border transition-shadow shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none hover:shadow-lg ${
            typeFilter === 'registered' ? 'border-blue-500' : 'border-gray-100 dark:border-white/10'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                {isKm ? 'មានគណនី' : 'Registered'}
              </p>
              <h3 className="text-3xl font-extrabold text-blue-600 dark:text-blue-400 tracking-tight">{stats.registered}</h3>
            </div>
            <div className="p-3 rounded-none bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <UserCheck size={22} />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTypeFilter('guest')}
          className={`text-left bg-white dark:bg-[#111111] p-6 rounded-none border transition-shadow shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none hover:shadow-lg ${
            typeFilter === 'guest' ? 'border-amber-500' : 'border-gray-100 dark:border-white/10'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                {isKm ? 'អតិថិជនទូទៅ (Guest)' : 'Guest Buyers'}
              </p>
              <h3 className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 tracking-tight">{stats.guests}</h3>
            </div>
            <div className="p-3 rounded-none bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <UserX size={22} />
            </div>
          </div>
        </button>

        <div className="bg-white dark:bg-[#111111] p-6 rounded-none border border-gray-100 dark:border-white/10 shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                {isKm ? 'ចំណូលពីអតិថិជន' : 'Lifetime Revenue'}
              </p>
              <h3 className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">${stats.revenue.toFixed(2)}{stats.khr>0 && <span className="block text-base">{stats.khr.toLocaleString()} ៛</span>}</h3>
            </div>
            <div className="p-3 rounded-none bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <DollarSign size={22} />
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white dark:bg-[#121212] p-4 border border-gray-100 dark:border-white/10 rounded-none flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none">
        <div className="flex bg-[#F4F7FE] dark:bg-gray-900 rounded-none p-1">
          <button
            type="button"
            onClick={() => setTypeFilter('all')}
            className={`flex-1 sm:flex-none px-4 py-1.5 text-sm font-semibold rounded-none transition-colors ${typeFilter === 'all' ? 'bg-[#E84C3D] text-white' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
          >
            {isKm ? 'ទាំងអស់' : 'All'}
          </button>
          <button
            type="button"
            onClick={() => setTypeFilter('registered')}
            className={`flex-1 sm:flex-none px-4 py-1.5 text-sm font-semibold rounded-none transition-colors ${typeFilter === 'registered' ? 'bg-[#E84C3D] text-white' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
          >
            {isKm ? 'មានគណនី' : 'Registered'}
          </button>
          <button
            type="button"
            onClick={() => setTypeFilter('guest')}
            className={`flex-1 sm:flex-none px-4 py-1.5 text-sm font-semibold rounded-none transition-colors ${typeFilter === 'guest' ? 'bg-[#E84C3D] text-white' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
          >
            {isKm ? 'អតិថិជនទូទៅ' : 'Guest'}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'spent' | 'orders' | 'recent')}
              className="appearance-none w-full sm:w-48 border border-gray-300 dark:border-white/15 bg-[#F4F7FE] dark:bg-gray-900 text-gray-900 dark:text-white text-sm font-semibold pl-4 pr-9 py-2.5 rounded-none outline-none focus:ring-2 focus:ring-[#E84C3D] cursor-pointer"
            >
              <option value="spent">{isKm ? 'ចំណាយច្រើនបំផុត' : 'Highest Spent'}</option>
              <option value="orders">{isKm ? 'កុម្ម៉ង់ច្រើនបំផុត' : 'Most Orders'}</option>
              <option value="recent">{isKm ? 'ទិញថ្មីៗបំផុត' : 'Most Recent'}</option>
            </select>
            <ChevronDown size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder={isKm ? 'ស្វែងរកឈ្មោះ លេខទូរស័ព្ទ អ៊ីមែល...' : 'Search name, phone, email, address...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 dark:border-white/15 rounded-none bg-[#F4F7FE] dark:bg-gray-900 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-[#E84C3D] outline-none"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#121212] border border-gray-100 dark:border-white/10 rounded-none shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-[#F4F7FE]/50 dark:bg-[#080808] border-b border-gray-100 dark:border-white/10">
                <th className="px-6 py-4 text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">
                  {isKm ? 'ឈ្មោះអតិថិជន' : 'Customer'}
                </th>
                <th className="px-6 py-4 text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">
                  {isKm ? 'ទំនាក់ទំនង និងអាសយដ្ឋាន' : 'Contact & Address'}
                </th>
                <th className="px-6 py-4 text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest text-center">
                  {isKm ? 'ចំនួនបញ្ជាទិញ' : 'Orders'}
                </th>
                <th className="px-6 py-4 text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">
                  {isKm ? 'ទិញចុងក្រោយ' : 'Last Order'}
                </th>
                <th className="px-6 py-4 text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest text-right">
                  {isKm ? 'ទឹកប្រាក់សរុប' : 'Total Spent'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/10">
              {filteredCustomers.slice(0, visibleCount).map((c) => (
                <tr
                  key={c.id}
                  onClick={() => setSelectedCustomer(c)}
                  className="hover:bg-[#F4F7FE]/70 dark:hover:bg-gray-800/30 transition-colors cursor-pointer"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-none bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-700 dark:text-gray-300 font-bold uppercase shrink-0">
                        {c.name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                          <span>{c.name}</span>
                          <span className={`px-1.5 py-0.5 text-[10px] rounded-none uppercase tracking-wider font-bold ${
                            c.isGuest
                              ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400'
                              : 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400'
                          }`}>
                            {c.isGuest ? 'Guest' : 'Member'}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {isKm ? 'តាំងពី ' : 'Since '}
                          {new Date(c.joinedAt).toLocaleDateString(isKm ? 'km-KH' : 'en-US')}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-gray-900 dark:text-white font-medium">{c.phone || '—'}</div>
                    {c.email && <div className="text-xs text-gray-500 dark:text-gray-400">{c.email}</div>}
                    {c.address && <div className="text-xs text-gray-400 dark:text-gray-500 truncate max-w-[220px]">{c.address}</div>}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className="inline-flex items-center justify-center px-3 py-1 bg-[#F4F7FE] dark:bg-gray-800 text-gray-900 dark:text-white rounded-none font-bold">
                      {c.totalOrders}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-gray-600 dark:text-gray-400 whitespace-nowrap">
                    {new Date(c.lastOrderAt || c.joinedAt).toLocaleDateString(isKm ? 'km-KH' : 'en-US')}
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <span className="text-[#E84C3D] font-extrabold text-base">
                      ${c.totalSpent.toFixed(2)}{!!c.spentKHR && <div>{c.spentKHR.toLocaleString()} ៛</div>}
                    </span>
                  </td>
                </tr>
              ))}
              {filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                    <Users size={36} className="mx-auto mb-3 opacity-25" />
                    {isKm ? 'រកមិនឃើញអតិថិជនទេ' : 'No customers found matching your filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {visibleCount < filteredCustomers.length && (
          <button className="w-full border-t py-3 text-sm font-semibold" onClick={() => setVisibleCount(n => n + 50)}>
            {isKm ? 'មើលបន្ថែម' : 'Load more'} ({visibleCount}/{filteredCustomers.length})
          </button>
        )}
      </div>

      {/* Customer Detail Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedCustomer(null)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#111111] border border-gray-200 dark:border-white/10 rounded-none shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-gray-100 dark:border-white/10 flex items-center justify-between bg-[#F4F7FE]/60 dark:bg-[#080808]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-none bg-[#E84C3D] text-white font-extrabold flex items-center justify-center text-lg uppercase">
                  {selectedCustomer.name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">{selectedCustomer.name}</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {selectedCustomer.totalOrders} {isKm ? 'ការបញ្ជាទិញ' : 'orders'} • ${selectedCustomer.totalSpent.toFixed(2)}{!!selectedCustomer.spentKHR && " + "+selectedCustomer.spentKHR.toLocaleString()+" ៛"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="p-2 text-gray-400 hover:text-gray-900 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="p-3 bg-[#F4F7FE]/70 dark:bg-gray-900/60 border border-gray-100 dark:border-white/5 rounded-none">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1 flex items-center gap-1.5">
                    <Phone size={12} /> {isKm ? 'លេខទូរស័ព្ទ' : 'Phone'}
                  </div>
                  <div className="font-semibold text-gray-900 dark:text-white">
                    {selectedCustomer.phone ? (
                      <a href={`tel:${selectedCustomer.phone}`} className="hover:text-[#E84C3D] underline-offset-2 hover:underline">
                        {selectedCustomer.phone}
                      </a>
                    ) : '—'}
                  </div>
                </div>

                <div className="p-3 bg-[#F4F7FE]/70 dark:bg-gray-900/60 border border-gray-100 dark:border-white/5 rounded-none">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1 flex items-center gap-1.5">
                    <Mail size={12} /> {isKm ? 'អ៊ីមែល' : 'Email'}
                  </div>
                  <div className="font-semibold text-gray-900 dark:text-white truncate">
                    {selectedCustomer.email ? (
                      <a href={`mailto:${selectedCustomer.email}`} className="hover:text-[#E84C3D] underline-offset-2 hover:underline">
                        {selectedCustomer.email}
                      </a>
                    ) : '—'}
                  </div>
                </div>

                {selectedCustomer.address && (
                  <div className="sm:col-span-2 p-3 bg-[#F4F7FE]/70 dark:bg-gray-900/60 border border-gray-100 dark:border-white/5 rounded-none">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1 flex items-center gap-1.5">
                      <MapPin size={12} /> {isKm ? 'អាសយដ្ឋានដឹកជញ្ជូន' : 'Delivery Address'}
                    </div>
                    <div className="font-medium text-gray-900 dark:text-white">{selectedCustomer.address}</div>
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-3 flex items-center gap-2">
                  <ShoppingBag size={14} /> {isKm ? 'ប្រវត្តិការទិញ' : 'Purchase history'}
                </h4>
                <div className="space-y-2">
                  {(selectedCustomer.recentOrders || []).length === 0 ? (
                    <p className="text-xs text-gray-400">{isKm ? 'មិនមានប្រវត្តិការបញ្ជាទិញទេ' : 'No order history available.'}</p>
                  ) : (
                    selectedCustomer.recentOrders!.map((ord) => (
                      <div
                        key={ord._id}
                        className="flex items-center justify-between p-3 border border-gray-100 dark:border-white/10 bg-white dark:bg-[#080808] rounded-none text-xs"
                      >
                        <div>
                          <div className="font-bold text-gray-900 dark:text-white font-mono">
                            #{ord._id.slice(-6).toUpperCase()}
                            <span className="ml-2 px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-sans text-[10px]">
                              {ord.orderSource || 'ONLINE'}
                            </span>
                          </div>
                          <div className="text-gray-500 dark:text-gray-400 mt-0.5">
                            {new Date(ord.createdAt).toLocaleString(isKm ? 'km-KH' : 'en-US')} • {ord.itemCount} {isKm ? 'មុខ' : 'items'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-extrabold text-[#E84C3D] text-sm">{ord.currency==='KHR' ? ord.totalAmount.toLocaleString()+' ៛' : '$'+Number(ord.totalAmount || 0).toFixed(2)}</div>
                          <div className="text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400">{ord.orderStatus}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
