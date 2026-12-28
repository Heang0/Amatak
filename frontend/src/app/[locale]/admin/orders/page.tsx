'use client';

import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { AdminDataToolbar, AdminToolbarIconButton } from '@/components/dashboard/AdminDataToolbar';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useTranslations, useLocale } from 'next-intl';
import { ChevronDown, Check, X, Phone, Mail, Package, Truck, MoreHorizontal, ChevronLeft, ChevronRight, Printer, CheckCircle2, MapPin, RefreshCw } from 'lucide-react';
import { getCachedAdminData, setCachedAdminData } from '@/lib/cache/adminCache';
import { ReceiptDocument, ReceiptPreviewModal, type ReceiptData } from '@/components/receipt/ReceiptDocument';

export default function OrderTracking() {
  const user = useAuthStore((state) => state.user);
  const t = useTranslations('AdminOrders');
  const locale = useLocale();
  const isKm = locale === 'km';

  const initialOrdersCache = user?._id ? getCachedAdminData<any>(`orders:${user._id}:page:1`) : null;
  const [orders, setOrders] = useState<any[]>(initialOrdersCache?.orders || []);
  const [loading, setLoading] = useState(!initialOrdersCache);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialOrdersCache?.totalPages || 1);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const details = useRef<HTMLDivElement>(null);
  const lastCard = useRef<HTMLButtonElement | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any>(initialOrdersCache?.orders?.[0] || null);

  // Filter & Search states
  useEffect(() => {
    if (!detailsOpen) return;
    if (!selectedOrder) { setDetailsOpen(false); return; }
    details.current?.focus({preventScroll:true});
    details.current?.scrollIntoView({block:'start'});
  }, [detailsOpen, selectedOrder?._id]);

  function closeDetails() {
    setDetailsOpen(false);
    setSelectedOrder(null);
    requestAnimationFrame(() => lastCard.current?.focus());
  }

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const ordersRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    if (user?.token) fetchOrders(currentPage);
    return () => ordersRequest.current?.abort();
  }, [user, currentPage]);

  const fetchOrders = async (page: number) => {
    ordersRequest.current?.abort();
    const request = new AbortController();
    ordersRequest.current = request;
    const cacheKey = user?._id ? `orders:${user._id}:page:${page}` : '';
    const cached = cacheKey ? getCachedAdminData<any>(cacheKey) : null;
    if (cached) {
      setOrders(cached.orders || []);
      setTotalPages(cached.totalPages || 1);
      if (!selectedOrder && cached.orders?.length > 0) setSelectedOrder(cached.orders[0]);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders/store?page=${page}&limit=12`, {
        signal: request.signal,
        cache: 'no-store',
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      const data = await res.json();
      if (request.signal.aborted) return;
      if (res.ok) {
        setOrders(data.orders || []);
        setTotalPages(data.totalPages || 1);
        if (cacheKey) setCachedAdminData(cacheKey, data);
        setSelectedOrder((old:any)=>data.orders?.find((o:any)=>o._id===old?._id) || data.orders?.[0] || null);
      }
    } catch (err) {
      if (!request.signal.aborted) console.error('Error fetching orders:', err);
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  };

  const isInventoryBlocked = (order: any) =>
    order?.inventoryState != null && order.inventoryState !== 'DEDUCTED';

  const inventoryReviewMessage = isKm
    ? 'ត្រូវពិនិត្យស្តុកទំនិញ មុនពេលបន្តការបញ្ជាទិញ។'
    : 'Inventory must be reviewed before changing this order status.';

  const resolveInventory = async (action: 'retry' | 'fulfilled') => {
    if (updatingStatus || !user?.token || !selectedOrder) return;
    const id = selectedOrder._id;
    const manual = action === 'fulfilled';
    if (manual && !window.confirm(isKm
      ? `បញ្ជាទិញ #${id} បានប្រគល់ទំនិញ និងកត់ត្រាស្តុករួចហើយមែនទេ? ប្រព័ន្ធនឹងបិទការបញ្ជាទិញនេះដោយមិនកាត់ស្តុកបន្ថែម។ មិនអាចប្តូរស្ថានភាពវិញបានទេ។`
      : `Order #${id}: Confirm delivery and stock were already accounted for. This completes the order without further deductions. Status changes will be locked.`)) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders/${id}/resolve-inventory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({ action, confirmed: manual })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.code === 'INSUFFICIENT_STOCK'
          ? (isKm ? 'ស្តុកមិនគ្រប់។ សូមបន្ថែមស្តុក រួចសាកល្បងម្តងទៀត។' : 'Insufficient stock. Restock and retry. No stock changed.')
          : (isKm ? 'សូមពិនិត្យស្ថានភាពការបញ្ជាទិញ និងប្រវត្តិស្តុក។' : 'Check the current order status and inventory history.'));
      } else {
        window.dispatchEvent(new Event('storeUpdated'));
      }
    } catch {
      alert(isKm ? 'សូមផ្ទុកទិន្នន័យឡើងវិញ ដើម្បីពិនិត្យលទ្ធផល។' : 'Connection interrupted. Refresh to verify the result.');
    } finally {
      setCachedAdminData(`orders:${user._id}:page:${currentPage}`, null);
      await fetchOrders(currentPage);
      setUpdatingStatus(false);
    }
  };

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    if (isInventoryBlocked(orders.find(o => o._id === orderId))) {
      alert(inventoryReviewMessage);
      return;
    }
    setUpdatingStatus(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}` 
        },
        body: JSON.stringify({ orderStatus: newStatus })
      });
      if (res.ok) {
        if (newStatus === 'CANCELLED') {
          const remaining = orders.filter(order => order._id !== orderId);
          setOrders(remaining);
          setSelectedOrder(remaining[0] || null);
          if (user) setCachedAdminData(`orders:${user._id}:page:${currentPage}`, null);
          window.dispatchEvent(new Event('storeUpdated'));
          if (!remaining.length && currentPage > 1) setCurrentPage(currentPage - 1);
          else await fetchOrders(currentPage);
          return;
        }
        const updated = orders.map(order => order._id === orderId ? { ...order, orderStatus: newStatus } : order);
        setOrders(updated);
        if (selectedOrder?._id === orderId) {
          setSelectedOrder({ ...selectedOrder, orderStatus: newStatus });
        }
      } else {
        const data = await res.json();
        alert(data.message || 'Failed to update order status');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Filter & Sort Logic
  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      // Status filter
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'PAID' && order.paymentStatus !== 'PAID') return false;
        if (statusFilter !== 'PAID' && order.orderStatus !== statusFilter) return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const customerName = (order.isGuest ? order.guestInfo?.name : order.customerId?.name)?.toLowerCase() || '';
        const orderId = order._id.toLowerCase();
        const phone = (order.isGuest ? order.guestInfo?.phone : order.customerId?.phone)?.toLowerCase() || '';
        return customerName.includes(query) || orderId.includes(query) || phone.includes(query);
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'highest') return b.totalAmount - a.totalAmount;
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(); // newest
    });
  }, [orders, statusFilter, searchQuery, sortBy]);

  const [bulkStatus,setBulkStatus] = useState('');
  const [bulkResult,setBulkResult] = useState('');
  const [invoice,setInvoice] = useState(false);
  useEffect(()=>{setSelectedOrderIds([]);setBulkResult('')},[currentPage,statusFilter,searchQuery]);
  async function applyStatus(){
    const ids = filteredOrders.filter(o=>selectedOrderIds.includes(o._id)).map(o=>o._id);
    if (!ids.length || !bulkStatus || updatingStatus) return;
    if (filteredOrders.some(o => ids.includes(o._id) && isInventoryBlocked(o))) {
      setBulkResult(inventoryReviewMessage);
      return;
    }
    setUpdatingStatus(true);
    const failed:string[]=[];
    for(const id of ids){
      try {
        const res=await fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:5000')+'/api/orders/'+encodeURIComponent(id)+'/status',{
          method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+user?.token},
          body:JSON.stringify({orderStatus:bulkStatus}),
        });
        if(!res.ok) failed.push(id);
      } catch {failed.push(id)}
    }
    setSelectedOrderIds(failed);
    setBulkResult((isKm?'បានកែប្រែ':'Updated')+' '+(ids.length-failed.length)+' / '+ids.length);
    setCachedAdminData('orders:'+user?._id+':page:'+currentPage,null);
    await fetchOrders(currentPage);
    setUpdatingStatus(false);
  }

  const toggleSelectAll = () => {
    const eligible = filteredOrders.filter(o => !isInventoryBlocked(o));
    if (selectedOrderIds.length === eligible.length) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(eligible.map(o => o._id));
    }
  };

  const toggleSelectOrder = (id: string, e: React.SyntheticEvent) => {
    e.stopPropagation();
    if(updatingStatus) return;
    if (isInventoryBlocked(orders.find(o => o._id === id))) {
      alert(inventoryReviewMessage);
      return;
    }
    setSelectedOrderIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const buildReceiptData = (order: any): ReceiptData | null => {
    if (!order) return null;
    const customerName = order.isGuest
      ? order.guestInfo?.name || 'Guest Customer'
      : order.customerId?.name || order.guestInfo?.name || 'Customer';
    const customerAddress = order.guestInfo?.address || order.customerId?.address || '';
    const customerPhone = order.guestInfo?.phone || order.customerId?.phone || '';
    const storeAddress = order.storeId?.contact?.address || '';
    const storePhone = order.storeId?.contact?.phone || '';
    const items = (order.items || []).map((item: any) => {
      const unitPrice = Number(item.price || 0);
      const quantity = Number(item.quantity || 1);
      const variantText = item.selectedVariants
        ? Object.entries(item.selectedVariants)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ')
        : undefined;
      return {
        quantity,
        description:
          (isKm && item.productId?.titleKm ? item.productId.titleKm : item.productId?.title) ||
          item.productId?.name?.en ||
          item.productId?.name ||
          'Product Item',
        variantText: variantText || undefined,
        unitPrice,
        amount: unitPrice * quantity,
      };
    });
    const subtotal =
      typeof order.subtotal === 'number'
        ? order.subtotal
        : items.reduce((sum: number, i: any) => sum + i.amount, 0);

    return {
      receiptNumber: order._id ? order._id.substring(order._id.length - 8).toUpperCase() : '00000000',
      receiptDate: order.createdAt || new Date(),
      companyName: order.storeId?.name || 'Amatak Store',
      companyAddressLine1: storeAddress,
      companyAddressLine2: storePhone || undefined,
      logoUrl: order.storeId?.branding?.logoUrl,
      billedToName: customerName,
      billedToAddressLine1: customerAddress || customerPhone || undefined,
      billedToAddressLine2: customerAddress && customerPhone ? customerPhone : undefined,
      items,
      subtotal,
      discountAmount: Number(order.discountApplied || 0),
      deliveryFee: Number(order.deliveryFee || 0),
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: Number(order.totalAmount ?? subtotal),
      currency: order.paymentCurrency || 'USD',
      notes: 'Thank you for your business.',
    };
  };

  const activeReceiptData = useMemo(() => buildReceiptData(selectedOrder), [selectedOrder, isKm]);

  const money = (value: number, currency = selectedOrder?.paymentCurrency) =>
    new Intl.NumberFormat('en-US', { style:'currency', currency:currency || 'USD',
      maximumFractionDigits:currency === 'KHR' ? 0 : 2 }).format(value);

  // Status Badge Component
  const getStatusBadge = (order: any) => {
    if (order.inventoryState === 'MANUAL_FULFILLED') {
      return <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
        {isKm ? 'បានបញ្ចប់ដោយម្ចាស់ហាង' : 'Completed by owner'}
      </span>;
    }
    if (isInventoryBlocked(order)) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-xl text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          {isKm ? 'ត្រូវពិនិត្យស្តុក' : 'Inventory review required'}
        </span>
      );
    }
    if (order.orderStatus === 'COMPLETED' || order.orderStatus === 'DELIVERED') {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-xl text-xs font-bold bg-[#D1FAE5] dark:bg-emerald-950/40 text-[#047857] dark:text-emerald-300">
          {order.orderStatus === 'DELIVERED' ? (isKm ? 'បានដឹកជញ្ជូន' : 'Delivered') : (isKm ? 'បានបញ្ចប់' : 'Completed')}
        </span>
      );
    }
    if (order.orderStatus === 'SHIPPED') {
      return <span className="bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-200">{isKm?'កំពុងដឹកជញ្ជូន':'Shipped'}</span>;
    }
    if (order.paymentStatus === 'PAID' && !['PROCESSING','CANCELLED'].includes(order.orderStatus)) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-xl text-xs font-bold bg-[#FEF3C7] dark:bg-amber-950/40 text-[#B45309] dark:text-amber-300">
          {isKm ? 'បានបង់ប្រាក់' : 'Paid'}
        </span>
      );
    }
    if (order.orderStatus === 'PROCESSING') {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-xl text-xs font-bold bg-[#FFEDD5] dark:bg-orange-950/40 text-[#C2410C] dark:text-orange-300">
          {isKm ? 'កំពុងរៀបចំ' : 'Processing'}
        </span>
      );
    }
    if (order.orderStatus === 'CANCELLED') {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-xl text-xs font-bold bg-[#FFE4E6] dark:bg-rose-950/40 text-[#BE123C] dark:text-rose-300">
          {isKm ? 'បានបោះបង់' : 'Cancelled'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-xl text-xs font-bold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
        {isKm ? 'រង់ចាំ' : 'Pending'}
      </span>
    );
  };

  return (
    <>
    <div className="space-y-4 print:hidden">
      
      <AdminPageTitle>{isKm ? 'ការបញ្ជាទិញ' : 'Orders'}</AdminPageTitle>
      <AdminDataToolbar
        search={{
          value: searchQuery,
          onChange: setSearchQuery,
          placeholder: isKm ? 'ស្វែងរកឈ្មោះ ឬលេខកូដ...' : 'Search orders...',
          ariaLabel: isKm ? 'ស្វែងរកការបញ្ជាទិញ' : 'Search orders',
        }}
        actions={
          <>
            <AdminToolbarIconButton
              label={isKm ? 'ផ្ទុកឡើងវិញ' : 'Refresh'}
              loading={refreshing}
              onClick={() => {
                setRefreshing(true);
                void fetchOrders(currentPage).finally(() => setRefreshing(false));
              }}
            >
              <RefreshCw size={14} />
            </AdminToolbarIconButton>
          </>
        }
      >
        <div className={`${detailsOpen ? "hidden xl:flex" : "flex"} min-w-0 flex-wrap gap-1.5`}>
          {/* Status Dropdown */}
          <div className="relative">
            <select
              aria-label={isKm?'ស្ថានភាព':'Order status'} value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 min-w-32 appearance-none rounded-md border border-slate-200 bg-white py-1 pl-2 pr-7 text-xs text-slate-700 focus:border-[#F97316] focus:outline-none"
            >
              <option value="ALL">{isKm ? 'ស្ថានភាពទាំងអស់' : 'Any status'}</option>
              <option value="PAID">{isKm ? 'បានបង់ប្រាក់ (Paid)' : 'Paid'}</option>
              <option value="PROCESSING">{isKm ? 'កំពុងរៀបចំ (Processing)' : 'Processing'}</option>
              <option value="SHIPPED">{isKm ? 'កំពុងដឹកជញ្ជូន (Shipped)' : 'Shipped'}</option>
              <option value="DELIVERED">{isKm ? 'បានដឹកជញ្ជូន (Delivered)' : 'Delivered'}</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>

          {/* Sort By Dropdown */}
          <div className="relative">
            <select
              aria-label={isKm?'តម្រៀប':'Sort orders'} value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-8 min-w-32 appearance-none rounded-md border border-slate-200 bg-white py-1 pl-2 pr-7 text-xs text-slate-700 focus:border-[#F97316] focus:outline-none"
            >
              <option value="newest">{isKm ? 'តម្រៀបតាម: ថ្មីបំផុត' : 'Sort by Date'}</option>
              <option value="oldest">{isKm ? 'តម្រៀបតាម: ចាស់បំផុត' : 'Sort by Oldest'}</option>
              <option value="highest">{isKm ? 'តម្រៀបតាម: តម្លៃខ្ពស់' : 'Sort by Highest'}</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>
      </AdminDataToolbar>
      {bulkResult && <p role="status">{bulkResult}</p>}
      {!!selectedOrderIds.length && <div className={`${detailsOpen ? "hidden xl:flex" : "flex"} flex-wrap items-center gap-3 text-sm`}>
        <strong>{selectedOrderIds.length} {isKm?'បានជ្រើស':'selected'}</strong>
        <select className="min-h-11 max-w-full border bg-white p-2 dark:bg-[#13161F]" value={bulkStatus} onChange={e=>setBulkStatus(e.target.value)}>
          <option value="">{isKm?'ជ្រើសរើសស្ថានភាព':'Choose status'}</option>
          {['PROCESSING','SHIPPED','DELIVERED','COMPLETED'].map((s,i)=><option key={s} value={s}>{isKm?['កំពុងរៀបចំ','បានផ្ញើ','បានដឹកជូន','បានបញ្ចប់'][i]:s}</option>)}
        </select>
        <button disabled={updatingStatus || !bulkStatus} onClick={applyStatus} className="bg-[#F97316] px-4 py-2 font-bold text-white disabled:opacity-50 rounded-xl">{isKm?'អនុវត្ត':'Apply'}</button>
      </div>}

      {/* Main Grid: Orders Table (Left) + Detail Slide-over (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        
        {/* Table Container Column */}
        <div className={`min-w-0 ${detailsOpen ? "hidden xl:block" : ""} ${selectedOrder ? 'xl:col-span-8' : 'xl:col-span-12'} transition-all duration-300`}>
          <div className="bg-white dark:bg-[#13161F] border border-gray-200/80 dark:border-white/[0.06] rounded-xl shadow-sm overflow-hidden">
            
            {loading ? (
              <div className="p-16 flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-3 border-red-500/20 border-t-[#F97316] rounded-xl animate-spin" />
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('loading')}</p>
              </div>
            ) : (
              <>
              <div className="divide-y divide-gray-200 text-sm dark:divide-white/10 xl:hidden">
                {filteredOrders.length > 0 && <label className="flex min-h-12 items-center gap-3 px-4 font-semibold">
                  <input type="checkbox" className="h-5 w-5 accent-[#F97316]" checked={filteredOrders.every(o=>selectedOrderIds.includes(o._id))}
                    disabled={updatingStatus} onChange={toggleSelectAll}/>
                  {isKm?'ជ្រើសរើសទាំងអស់':'Select all on page'}
                </label>}
                {filteredOrders.map(order=>{
                  const id=order._id;
                  const customer=order.guestInfo?.name || order.customerId?.name || (isKm?'ភ្ញៀវ':'Guest');
                  return <div key={id} className="flex items-stretch">
                    <label className="flex w-12 shrink-0 items-center justify-center pl-1">
                      <input type="checkbox" className="h-5 w-5 accent-[#F97316]" aria-label={'#'+id.slice(-6)}
                        checked={selectedOrderIds.includes(id)} disabled={updatingStatus}
                        onChange={e=>toggleSelectOrder(id,e)}/>
                    </label>
                    <button type="button" className="min-w-0 flex-1 space-y-2 py-4 pl-1 pr-3 text-left [overflow-wrap:anywhere] rounded-xl"
                      onClick={e=>{lastCard.current=e.currentTarget;setSelectedOrder(order);setDetailsOpen(true)}}>
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <strong>#{id.slice(-6).toUpperCase()}</strong>
                        <span className="text-xs text-gray-500 dark:text-gray-400">{new Date(order.createdAt).toLocaleDateString(isKm?'km-KH':'en-GB')}</span>
                      </span>
                      <span className="block text-base font-medium">{customer}</span>
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        {getStatusBadge(order)}
                        <strong className="flex items-center gap-1 tabular-nums">{money(order.totalAmount, order.paymentCurrency || 'USD')}<ChevronRight size={16}/></strong>
                      </span>
                    </button>
                  </div>;
                })}
                {!filteredOrders.length && <p className="p-5 text-center">{isKm?'មិនមានការបញ្ជាទិញត្រូវនឹងការស្វែងរកទេ':'No orders match your filter.'}</p>}
              </div>
              <div className="hidden overflow-x-auto xl:block">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200/80 dark:border-white/[0.06] text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                      <th className="py-4 pl-6 pr-3 w-10">
                        <button 
                          aria-label={isKm?'ជ្រើសរើសទាំងអស់':'Select all orders on page'}
                          disabled={updatingStatus}
                          onClick={toggleSelectAll}
                          className={`w-4 h-4 rounded-xl border flex items-center justify-center transition-colors ${
                            selectedOrderIds.length > 0 && selectedOrderIds.length === filteredOrders.length
                              ? 'bg-gray-900 dark:bg-white border-gray-900 dark:border-white text-white dark:text-gray-900'
                              : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-transparent'
                          }`}
                        >
                          {selectedOrderIds.length > 0 && <Check size={10} strokeWidth={3} />}
                        </button>
                      </th>
                      <th className="py-4 px-3">{isKm ? 'លេខបញ្ជាទិញ' : 'Order'}</th>
                      <th className="py-4 px-4">{isKm ? 'អតិថិជន' : 'Customer'}</th>
                      <th className="py-4 px-4">{isKm ? 'ស្ថានភាព' : 'Status'}</th>
                      <th className="py-4 px-4">{isKm ? 'សរុប' : 'Total'}</th>
                      <th className="py-4 px-4">{isKm ? 'កាលបរិច្ឆេទ' : 'Date'}</th>
                      <th className="py-4 pr-6 text-right w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-white/[0.03] text-sm font-medium">
                    {filteredOrders.map((order) => {
                      const isSelected = selectedOrder?._id === order._id;
                      const isChecked = selectedOrderIds.includes(order._id);
                      const customerName = order.isGuest ? (order.guestInfo?.name || 'Guest') : (order.customerId?.name || 'Customer');

                      return (
                        <tr
                          key={order._id}
                          onClick={() => setSelectedOrder(order)}
                          className={`cursor-pointer transition-all duration-150 group ${
                            isSelected
                              ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900 shadow-md font-bold'
                              : 'hover:bg-gray-50/80 dark:hover:bg-white/[0.03] text-gray-800 dark:text-gray-200'
                          }`}
                        >
                          {/* Checkbox */}
                          <td className="py-4 pl-6 pr-3" onClick={(e) => toggleSelectOrder(order._id, e)}>
                            <div className={`w-4 h-4 rounded-xl border flex items-center justify-center transition-colors ${
                              isChecked
                                ? (isSelected ? 'bg-white text-gray-900 border-white' : 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 border-gray-900 dark:border-white')
                                : (isSelected ? 'border-white/40' : 'border-gray-300 dark:border-gray-600')
                            }`}>
                              {isChecked && <Check size={10} strokeWidth={3} />}
                            </div>
                          </td>

                          {/* Order ID */}
                          <td className="py-4 px-3 font-mono font-bold text-xs whitespace-nowrap">
                            #{order._id.substring(order._id.length - 6).toUpperCase()}
                          </td>

                          {/* Customer */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                                isSelected 
                                  ? 'bg-white/20 text-white dark:bg-gray-900/20 dark:text-gray-900' 
                                  : 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300'
                              }`}>
                                {customerName.charAt(0).toUpperCase()}
                              </div>
                              <span className="truncate max-w-[140px] font-semibold">{customerName}</span>
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            {getStatusBadge(order)}
                          </td>

                          {/* Total */}
                          <td className="py-4 px-4 font-extrabold whitespace-nowrap">
                            {money(order.totalAmount, order.paymentCurrency || 'USD')}
                          </td>

                          {/* Date */}
                          <td className={`py-4 px-4 text-xs whitespace-nowrap ${isSelected ? 'text-gray-300 dark:text-gray-600' : 'text-gray-500 dark:text-gray-400'}`}>
                            {new Date(order.createdAt).toLocaleDateString(isKm ? 'km-KH' : 'en-US', { month: 'short', day: 'numeric' })}
                          </td>

                          {/* More Action */}
                          <td className="py-4 pr-6 text-right whitespace-nowrap">
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedOrder(order);
                              }}
                              className={`p-1 rounded-xl transition-colors ${
                                isSelected ? 'text-white dark:text-gray-900 hover:bg-white/10' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
                              }`}
                            >
                              <MoreHorizontal size={16} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredOrders.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-16 text-center text-gray-400 dark:text-gray-500 font-medium">
                          {isKm ? 'មិនមានការបញ្ជាទិញត្រូវនឹងការស្វែងរកទេ' : 'No orders match your filter.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              </>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200/80 dark:border-white/[0.06] flex items-center justify-between">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="flex min-h-11 items-center gap-1.5 px-3 sm:px-4 py-2 border border-gray-200 dark:border-white/10 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft size={14} />
                  <span className="sr-only sm:not-sr-only">{t('previous')}</span>
                </button>
                <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                  {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="flex min-h-11 items-center gap-1.5 px-3 sm:px-4 py-2 border border-gray-200 dark:border-white/10 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 disabled:opacity-40 transition-colors"
                >
                  <span className="sr-only sm:not-sr-only">{t('next')}</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Detail Slide-Over Panel (Matching Reference Design!) */}
        {selectedOrder && (
          <div ref={details} tabIndex={-1} className={`${detailsOpen ? "" : "hidden xl:block"} min-w-0 [overflow-wrap:anywhere] xl:col-span-4 bg-white dark:bg-[#13161F] border border-gray-200/80 dark:border-white/[0.06] rounded-xl p-6 shadow-xl xl:sticky xl:top-6 space-y-6 outline-none`}>
            <button className="flex min-h-11 items-center gap-2 text-sm font-bold xl:hidden rounded-xl" onClick={closeDetails}>
              <ChevronLeft size={18}/>{isKm?'ត្រឡប់ទៅបញ្ជីការបញ្ជាទិញ':'Back to orders'}
            </button>
            
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-200/80 dark:border-white/[0.06]">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Order #{selectedOrder._id.substring(selectedOrder._id.length - 6).toUpperCase()}
                </h3>
                <div className="flex items-center gap-2 mt-1">
                  {getStatusBadge(selectedOrder)}
                  <span className="text-xs text-gray-400">
                    {new Date(selectedOrder.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
              <button
                onClick={closeDetails}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors rounded-xl"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Customer Profile Card with Quick Action Buttons */}
            <div className="flex flex-col items-center text-center p-4 bg-gray-50 dark:bg-[#171B26] rounded-xl border border-gray-200/80 dark:border-white/[0.04] space-y-3">
              <div className="w-16 h-16 rounded-xl bg-gradient-to-tr from-amber-400 to-amber-200 text-amber-950 font-black text-xl flex items-center justify-center shadow-md ring-4 ring-white dark:ring-gray-800">
                {(selectedOrder.isGuest ? selectedOrder.guestInfo?.name : selectedOrder.customerId?.name)?.charAt(0).toUpperCase() || 'C'}
              </div>
              <div>
                <h4 className="text-base font-bold text-gray-900 dark:text-white">
                  {selectedOrder.isGuest ? selectedOrder.guestInfo?.name : selectedOrder.customerId?.name || 'Customer'}
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {selectedOrder.isGuest ? selectedOrder.guestInfo?.phone : selectedOrder.customerId?.email || 'N/A'}
                </p>
                {selectedOrder.guestInfo?.address && (
                  <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1 max-w-xs truncate">
                    <MapPin className="w-4 h-4 inline-block mr-1" /> {selectedOrder.guestInfo.address}
                  </p>
                )}
              </div>

              {/* Quick Contact Action Pills (Call / Email / Telegram) */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {(selectedOrder.isGuest ? selectedOrder.guestInfo?.phone : selectedOrder.customerId?.phone) && (
                  <a
                    href={`tel:${selectedOrder.isGuest ? selectedOrder.guestInfo?.phone : selectedOrder.customerId?.phone}`}
                    className="w-9 h-9 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-700 dark:text-gray-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500 transition-colors shadow-xs"
                    title="Call Customer"
                  >
                    <Phone size={15} />
                  </a>
                )}
                {selectedOrder.customerId?.email && (
                  <a
                    href={`mailto:${selectedOrder.customerId?.email}`}
                    className="w-9 h-9 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-500 transition-colors shadow-xs"
                    title="Email Customer"
                  >
                    <Mail size={15} />
                  </a>
                )}
                {selectedOrder.deliveryPartner && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-white/10 text-xs font-bold text-gray-700 dark:text-gray-300">
                    <Truck size={13} className="text-[#F97316]" />
                    <span>{selectedOrder.deliveryPartner}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Order Items List */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                {isKm ? 'ទំនិញដែលបានកុម្ម៉ង់' : 'Order items'} ({selectedOrder.items?.length || 0})
              </h4>
              <div className="space-y-2.5 xl:max-h-56 xl:overflow-y-auto xl:pr-1">
                {selectedOrder.items?.map((item: any, idx: number) => (
                  <div key={idx} className="flex items-center gap-3 p-2.5 rounded-xl bg-gray-50 dark:bg-[#171B26] border border-gray-200/80 dark:border-white/[0.04]">
                    <div className="w-11 h-11 rounded-xl bg-white dark:bg-gray-800 border border-gray-200/60 dark:border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                      {(item.productId?.imageUrl || item.productId?.images?.[0]) ? (
                        <img src={getOptimizedImageUrl(item.productId.imageUrl || item.productId.images[0], 150)} alt="Product" className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <Package size={18} className="text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        {item.productId?.title || item.productId?.titleKm || item.productId?.name?.en || item.productId?.name || 'Product Item'}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        Qty: {item.quantity} {item.selectedVariants ? `• ${Object.values(item.selectedVariants).join(', ')}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-gray-900 dark:text-white">
                      {money(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Pricing Summary */}
            <div className="space-y-2 pt-3 border-t border-gray-200/80 dark:border-white/[0.06] text-xs">
              <div className="flex justify-between text-gray-500 dark:text-gray-400">
                <span>{isKm ? 'តម្លៃសរុបទំនិញ' : 'Subtotal'}</span>
                <span className="font-semibold text-gray-900 dark:text-white">{money(selectedOrder.subtotal ?? selectedOrder.totalAmount)}</span>
              </div>
              {selectedOrder.deliveryFee > 0 && (
                <div className="flex justify-between text-gray-500 dark:text-gray-400">
                  <span>{isKm ? 'ថ្លៃដឹកជញ្ជូន' : 'Delivery Fee'}</span>
                  <span className="font-semibold text-gray-900 dark:text-white">{money(selectedOrder.deliveryFee)}</span>
                </div>
              )}
              {selectedOrder.discountApplied > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>{isKm ? 'បញ្ចុះតម្លៃ' : 'Discount'}</span>
                  <span className="font-bold">-{money(selectedOrder.discountApplied)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold text-gray-900 dark:text-white pt-2 border-t border-gray-200/80 dark:border-white/[0.06]">
                <span>{isKm ? 'សរុបទាំងអស់' : 'Total'}</span>
                <span className="text-[#F97316]">{money(selectedOrder.totalAmount)}</span>
              </div>
            </div>

            {selectedOrder.inventoryState === 'REVIEW_REQUIRED' && (
              <section className="space-y-3 rounded-xl bg-orange-50 p-4 text-sm text-orange-950 dark:bg-orange-950/40 dark:text-orange-100">
                <h3 className="font-bold">{isKm ? 'ពិនិត្យស្តុក' : 'Inventory review'}</h3>
                {selectedOrder.paymentStatus === 'PAID' && selectedOrder.orderStatus === 'PROCESSING' &&
                  selectedOrder.orderSource === 'ONLINE' && selectedOrder.stockDeducted && user?.role === 'store_admin' ? (
                  <>
                    <p>{isKm ? 'សូមបន្ថែមស្តុក រួចកាត់តែចំនួនដែលនៅខ្វះ។ បើបានប្រគល់ទំនិញ និងកត់ត្រាស្តុករួចហើយ សូមបញ្ជាក់ខាងក្រោម។'
                      : 'After restocking, retry to deduct only missing units. Confirm delivery only if you already handed over the goods and accounted for stock.'}</p>
                    <div className="grid gap-2">
                      <button type="button" disabled={updatingStatus} onClick={() => resolveInventory('retry')}
                        className="rounded-xl bg-orange-700 px-3 py-3 font-bold text-white disabled:opacity-50">
                        {isKm ? 'សាកល្បងកាត់ស្តុកម្តងទៀត' : 'Retry stock deduction'}
                      </button>
                      <button type="button" disabled={updatingStatus} onClick={() => resolveInventory('fulfilled')}
                        className="rounded-xl border border-orange-400 px-3 py-3 font-semibold disabled:opacity-50">
                        {isKm ? 'បានប្រគល់ទំនិញរួចហើយ (មិនកាត់ស្តុក)' : 'Already fulfilled · No stock change'}
                      </button>
                    </div>
                  </>
                ) : (
                  <p>{isKm ? 'សូមពិនិត្យការទូទាត់ជាមួយម្ចាស់ហាង មុនពេលប្រគល់ទំនិញ។' : 'Review the payment with the store owner before fulfillment.'}</p>
                )}
              </section>
            )}
            {selectedOrder.inventoryResolution?.at && (
              <p className="text-xs text-gray-600 dark:text-gray-300">
                {selectedOrder.inventoryResolution.action === 'fulfilled'
                  ? (isKm ? 'បានបញ្ជាក់ការប្រគល់ទំនិញ ដោយមិនកាត់ស្តុកបន្ថែម' : 'Delivery confirmed without further deductions')
                  : (isKm ? 'បានកាត់ស្តុកដែលនៅខ្វះ' : 'Missing stock deducted')}
                {' · '}{new Date(selectedOrder.inventoryResolution.at).toLocaleString(isKm ? 'km-KH' : 'en-US')}
              </p>
            )}

            {/* Status Changer & Action Buttons (Matching Reference Design!) */}
            <div className="space-y-3 pt-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  {isKm ? 'ប្តូរស្ថានភាពការបញ្ជាទិញ' : 'Update Status'}
                </label>
                <select
                  value={selectedOrder.orderStatus || 'PENDING'}
                  onChange={(e) => handleStatusChange(selectedOrder._id, e.target.value)}
                  disabled={updatingStatus || isInventoryBlocked(selectedOrder)}
                  className="w-full bg-gray-50 dark:bg-[#171B26] border border-gray-200 dark:border-white/[0.08] text-gray-900 dark:text-white text-xs font-bold px-4 py-3 rounded-xl focus:outline-none cursor-pointer"
                >
                  <option value="PENDING">{isKm ? 'រង់ចាំ (Pending)' : 'Pending'}</option>
                  <option value="PROCESSING">{isKm ? 'កំពុងរៀបចំ (Processing)' : 'Processing'}</option>
                  <option value="SHIPPED">{isKm ? 'កំពុងដឹកជញ្ជូន (Shipped)' : 'Shipped'}</option>
                  <option value="DELIVERED">{isKm ? 'បានដឹកជញ្ជូន (Delivered)' : 'Delivered'}</option>
                  <option value="COMPLETED">{isKm ? 'បានបញ្ចប់ (Completed)' : 'Completed'}</option>
                  <option value="CANCELLED">{isKm ? 'បានបោះបង់ (Cancelled)' : 'Cancelled'}</option>
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3 xl:grid-cols-1">
                <button
                  type="button"
                  onClick={() => {setInvoice(false);setIsReceiptOpen(true)}}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gray-900 hover:bg-black dark:bg-white dark:hover:bg-gray-100 text-white dark:text-gray-900 text-xs font-bold transition-all shadow-sm"
                >
                  <Printer size={14} />
                  <span>{isKm ? 'បោះពុម្ពបង្កាន់ដៃ' : 'Print Receipt'}</span>
                </button>
                <button
                  type="button" onClick={()=>{setInvoice(true);setIsReceiptOpen(true)}}
                  className="border px-3 py-3 text-sm font-bold">
                  {isKm?'បោះពុម្ពវិក្កយបត្រ':'Print invoice'}
                </button>
                <button
                  disabled={updatingStatus || isInventoryBlocked(selectedOrder)}
                  onClick={() => handleStatusChange(selectedOrder._id, 'COMPLETED')}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-500 text-amber-950 text-xs font-bold transition-all shadow-sm"
                >
                  <CheckCircle2 size={14} />
                  <span>{isKm ? 'បញ្ចប់ការលក់' : 'Complete'}</span>
                </button>
              </div>
            </div>

          </div>
        )}

      </div>
    </div>

    <ReceiptPreviewModal
      isOpen={isReceiptOpen}
      onClose={() => setIsReceiptOpen(false)}
      data={activeReceiptData ? {...activeReceiptData,invoice} : null}
    />

    {!isReceiptOpen && activeReceiptData && (
      <div className="hidden print:block bg-white p-0">
        <ReceiptDocument data={activeReceiptData} allowLogoUpload={false} />
      </div>
    )}
    </>
  );
}
