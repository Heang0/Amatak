'use client';

import ProfileSectionHeading from '@/components/store/ProfileSectionHeading';
import { storePath } from '@/lib/storePath';
import { useState, useEffect } from 'react';
import { useCheckoutStore } from '@/components/store/CheckoutStoreProvider';
import { createPortal } from 'react-dom';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useStagedProfileImage } from '@/lib/hooks/useStagedProfileImage';
import { useCartStore } from '@/lib/store/useCartStore';
import StoreCustomerAuth from '@/components/store/StoreCustomerAuth';
import StoreEditProfileModal from '@/components/store/StoreEditProfileModal';
import BakongKHQRModal from '@/components/payment/BakongKHQRModal';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogOut, Package, Clock, CheckCircle2, Truck, XCircle, Camera, Edit2, Hash, Link2, Activity, CreditCard, Tag, Percent, MapPin, Calendar, FileText, RefreshCcw, X, Plus, Star, Bookmark } from 'lucide-react';
import ProfileLocationSelect, { geoData, savedLocation } from '@/components/store/ProfileLocationSelect';
import { useResolvedThemeStyle, getContrastTextColor, appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';
import { getProfileTabClass, getProfileTabsContainerClass } from '@/lib/profileThemeStyles';
import ProductCard from '@/components/store/ProductCard';


const getThemeClasses = (themeStyle: string, primaryColor: string) => {
  switch (themeStyle) {
    case 'neo-brutalism':
      return {
        bg: 'bg-[#f4f4f4] dark:bg-[#111] font-sans text-black dark:text-white',
        container: 'max-w-7xl',
        header: 'py-8 border-b-[4px] border-black dark:border-white mb-8',
        title: 'text-3xl sm:text-4xl font-black uppercase tracking-tight text-black dark:text-white',
        card: 'bg-white dark:bg-black border-[4px] border-black dark:border-white p-6 md:p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,1)]',
        input: 'w-full px-4 py-3 bg-white dark:bg-black border-[3px] border-black dark:border-white focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-bold text-black dark:text-white',
        label: 'block text-sm font-black uppercase mb-2 text-black dark:text-white',
        buttonPrimary: 'w-full py-3.5 px-4 font-black uppercase text-center transition-all mt-4 border-[4px] border-black text-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[6px] active:translate-y-[6px] active:shadow-none bg-white hover:bg-gray-100',
        buttonSecondary: 'inline-block font-black px-6 py-2.5 text-sm uppercase transition-all border-[3px] border-black text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none bg-white',
        buttonDanger: 'inline-block font-black px-6 py-2.5 text-sm uppercase transition-all border-[3px] border-black text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none bg-[#f87171] hover:bg-red-500',
        tableHeader: 'bg-white dark:bg-black border-b-[4px] border-black dark:border-white',
        tableCell: 'px-4 py-4 text-sm font-bold border-b-[3px] border-black/20 dark:border-white/20',
        navTab: 'flex items-center gap-3 w-full p-4 border-[3px] border-black dark:border-white font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none mb-3',
      };

    case 'skincare-clean':
      return {
        bg: 'bg-[#FAF9F6] dark:bg-[#0C0C0C] font-sans text-[#333] dark:text-[#E5E5E5]',
        container: 'max-w-5xl',
        header: 'py-8 border-b border-[#E5E5E5] dark:border-[#222] mb-8 text-center',
        title: 'text-2xl sm:text-3xl font-light uppercase tracking-widest text-[#222] dark:text-[#FFF]',
        card: 'bg-white dark:bg-[#111] border border-[#E5E5E5] dark:border-[#222] p-8 md:p-10',
        input: 'w-full px-0 py-3 bg-transparent border-b border-[#CCC] dark:border-[#444] focus:border-[#000] dark:focus:border-[#FFF] focus:outline-none text-[#222] dark:text-[#FFF] placeholder-[#999]',
        label: 'block text-xs font-medium uppercase tracking-widest text-[#888] mb-1',
        buttonPrimary: 'w-full py-4 px-4 font-medium uppercase tracking-widest transition-opacity mt-6 text-white dark:text-black bg-black dark:bg-white hover:opacity-80',
        buttonSecondary: 'inline-block font-medium px-6 py-3 text-xs uppercase tracking-widest transition-all border border-[#CCC] dark:border-[#444] text-[#333] dark:text-[#DDD] hover:bg-[#F9F9F9] dark:hover:bg-[#222]',
        buttonDanger: 'inline-block font-medium px-6 py-3 text-xs uppercase tracking-widest transition-all text-[#D00] border border-[#D00] hover:bg-[#FFF0F0] dark:hover:bg-[#311]',
        tableHeader: 'border-b border-[#E5E5E5] dark:border-[#222]',
        tableCell: 'px-4 py-5 text-sm font-light border-b border-[#F0F0F0] dark:border-[#1A1A1A]',
        navTab: 'flex items-center gap-3 w-full p-4 text-[#555] dark:text-[#AAA] font-medium tracking-widest uppercase hover:text-[#000] dark:hover:text-[#FFF] hover:bg-[#F2F0EB] dark:hover:bg-[#1A1A1A] rounded-xl mb-2',
      };
    case 'soft-rounded':
      return {
        bg: 'bg-white dark:bg-[#0D0F14] font-sans text-gray-900 dark:text-white',
        container: 'max-w-6xl',
        header: 'py-6 border-b border-gray-200/80 dark:border-white/10 mb-8',
        title: 'text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white',
        card: 'bg-white dark:bg-white/[0.03] border border-gray-200/80 dark:border-white/10 p-6 md:p-8 rounded-[18px]',
        input: 'w-full px-4 py-3 bg-gray-50 dark:bg-white/[0.04] border border-gray-200 dark:border-white/15 rounded-xl focus:border-current focus:outline-none text-gray-900 dark:text-white',
        label: 'block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2',
        buttonPrimary: 'w-full py-3.5 px-4 text-sm font-bold text-center transition-opacity mt-4 text-white dark:text-gray-900 bg-gray-900 dark:bg-white rounded-full hover:opacity-90',
        buttonSecondary: 'inline-block font-semibold px-6 py-2.5 text-sm transition-colors border border-gray-200 dark:border-white/15 text-gray-700 dark:text-white bg-white dark:bg-white/[0.04] rounded-xl hover:bg-gray-50 dark:hover:bg-white/10',
        buttonDanger: 'inline-block font-bold px-6 py-2.5 text-sm transition-colors bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-full hover:bg-rose-100 dark:hover:bg-rose-500/20',
        tableHeader: 'border-b border-gray-200/80 dark:border-white/10',
        tableCell: 'px-4 py-4 text-sm font-medium border-b border-gray-100 dark:border-white/10',
        navTab: 'flex items-center gap-3 w-full p-3.5 text-sm font-semibold text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 rounded-xl mb-2',
      };
    case 'default':
      return {
        bg: 'bg-gray-50 dark:bg-[#111318] font-sans text-gray-900 dark:text-white',
        container: 'max-w-6xl',
        header: 'py-8 border-b border-gray-200 dark:border-white/10 mb-8',
        title: 'text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white',
        card: 'bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 p-6 md:p-8 rounded-3xl shadow-sm',
        input: 'w-full px-4 py-3.5 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-gray-200 dark:focus:ring-white/20 focus:outline-none text-gray-900 dark:text-white',
        label: 'block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2',
        buttonPrimary: 'w-full py-3.5 px-4 font-bold text-center transition-all mt-4 text-white dark:text-gray-900 bg-gray-900 dark:bg-white rounded-2xl shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0',
        buttonSecondary: 'inline-block font-bold px-6 py-2.5 text-sm transition-all border border-gray-200 dark:border-white/10 text-gray-700 dark:text-white bg-white dark:bg-white/10 rounded-xl shadow-sm hover:shadow-md',
        buttonDanger: 'inline-block font-bold px-6 py-2.5 text-sm transition-all bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 rounded-xl hover:bg-red-100 dark:hover:bg-red-500/20',
        tableHeader: 'border-b border-gray-100 dark:border-white/10',
        tableCell: 'px-4 py-4 text-sm font-medium border-b border-gray-100 dark:border-white/10',
        navTab: 'flex items-center gap-3 w-full p-4 font-bold text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 rounded-2xl mb-2',
      };
    case 'fashion-editorial':
    default:
      return {
        bg: 'bg-white dark:bg-[#0E1117] font-sans text-gray-900 dark:text-white',
        container: 'max-w-5xl',
        header: 'py-8 border-b border-gray-100 dark:border-white/[0.08] mb-8',
        title: 'text-xl sm:text-2xl font-black uppercase tracking-widest text-gray-900 dark:text-white',
        card: 'bg-white dark:bg-[#0E1117] border border-gray-200 dark:border-white/[0.08] p-6 md:p-8 rounded-none shadow-sm',
        input: 'w-full px-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 focus:outline-none focus:border-gray-400 dark:focus:border-gray-600 rounded-none text-sm text-gray-900 dark:text-white',
        label: 'block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2',
        buttonPrimary: 'w-full py-3.5 px-4 font-bold text-center transition-all mt-4 text-white dark:text-black bg-black dark:bg-white uppercase tracking-widest rounded-none hover:bg-neutral-800 dark:hover:bg-gray-200',
        buttonSecondary: 'inline-block font-bold px-6 py-2.5 text-xs uppercase tracking-widest transition-all border border-gray-200 dark:border-white/20 text-gray-700 dark:text-white rounded-none hover:bg-gray-50 dark:hover:bg-white/5',
        buttonDanger: 'inline-block font-bold px-6 py-2.5 text-xs uppercase tracking-widest transition-all text-red-600 border border-red-200 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-none',
        tableHeader: 'border-b border-gray-100 dark:border-white/[0.08]',
        tableCell: 'px-4 py-4 text-sm font-medium border-b border-gray-100 dark:border-white/[0.06]',
        navTab: 'flex items-center gap-3 w-full p-4 font-bold text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/5 uppercase tracking-widest rounded-none mb-1 text-sm',
      };
  }
};

export default function ProfilePageDefault({ params }: { params: { slug: string, locale: string, path?: string[] } }) {
  const user = useCustomerAuthStore((state) => state.customerInfo);
  const setCustomerInfo = useCustomerAuthStore((state) => state.setCustomerInfo);
  const logout = useCustomerAuthStore((state) => state.logout);
  const router = useRouter();
  const addItem = useCartStore((state) => state.addItem);

  const basePath = `/${params.locale}${storePath(params.slug)}`;

  const handleReorder = (order: any) => {
    order.items.forEach((item: any) => {
      addItem({
        productId: item.productId?._id || item.productId,
        title: item.productId?.title || 'Product',
        titleKm: item.productId?.titleKm,
        price: item.price,
        imageUrl: item.productId?.imageUrl,
        quantity: item.quantity,
        selectedVariants: item.selectedVariants || {}
      });
    });
    router.push(appendThemeParams(`${basePath}/checkout`, searchParams));
  };

  const sharedStore = useCheckoutStore();
  const [loading, setLoading] = useState(!sharedStore?._id);
  const [storeId, setStoreId] = useState<string | null>(sharedStore?._id ?? null);
  const [storeName, setStoreName] = useState<string>(sharedStore?.name || '');
  const [primaryColor, setPrimaryColor] = useState(sharedStore?.branding?.primaryColor || '#000000');
  const searchParams = useSearchParams();
  const themeStyle = useResolvedThemeStyle(params.slug);
  const softRounded = themeStyle === 'soft-rounded';
  const t = getThemeClasses(themeStyle, primaryColor);
  const primaryContrast = getContrastTextColor(primaryColor);
  const addressAccent = { backgroundColor: primaryColor, borderColor: primaryColor, color: primaryContrast };
  const [orders, setOrders] = useState<any[]>([]);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const avatarImage = useStagedProfileImage(user?.token, params.locale, profilePic => {
    if (user) setCustomerInfo({ ...user, profilePic });
  });

  // Tabs State
  const [activeTab, setActiveTab] = useState<'orders' | 'address' | 'favorites'>('orders');
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [showPayModal, setShowPayModal] = useState(false);

  // Address Book State
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  // Geo Data & Modal Form State
  const [tempName, setTempName] = useState('');
  const [tempPhone, setTempPhone] = useState('');
  const [tempProvince, setTempProvince] = useState<any>(null);
  const [tempDistrict, setTempDistrict] = useState<any>(null);
  const [tempCommune, setTempCommune] = useState<any>(null);
  const [tempStreet, setTempStreet] = useState('');



  useEffect(() => {
    const controller = new AbortController();

    setOrders([]);
    setSelectedOrder(null);
    setShowPayModal(false);

    const fetchStoreAndOrders = async () => {
      try {
        // 1. Always Fetch Store Details for Branding
        const storeData = sharedStore ?? await (async () => {
          const storeRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${params.slug}`);
          if (!storeRes.ok) throw new Error('Store not found');
          return storeRes.json();
        })();
        setStoreId(storeData._id);
        setStoreName(storeData.name || '');
        setPrimaryColor(searchParams?.get('color') || storeData.branding?.primaryColor || '#000000');

        setLoading(false);

        // 2. Fetch Customer Orders if Logged In
        const session = useCustomerAuthStore.getState();

        if (
          user &&
          session.sessionReady &&
          session.activeStoreId === storeData._id &&
          session.customerInfo?.token === user.token &&
          !controller.signal.aborted
        ) {
          const ordersRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders/customer?storeId=${encodeURIComponent(storeData._id)}`, {
            signal: controller.signal,
            cache: 'no-store',
            headers: { Authorization: `Bearer ${user.token}` }
          });
          if (ordersRes.ok) {
            const ordersData = await ordersRes.json();
            // 3. Filter paid orders specifically for THIS store
            const storeOrders = ordersData.filter((order: any) =>
              order.storeId && order.storeId._id === storeData._id && order.paymentStatus === 'PAID'
            );
            const current = useCustomerAuthStore.getState();

            if (
              !controller.signal.aborted &&
              current.sessionReady &&
              current.activeStoreId === storeData._id &&
              current.customerInfo?.token === user.token
            ) {
              setOrders(storeOrders);
            }
          }
        }
      } catch (err) {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
        console.error(err);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchStoreAndOrders();

    return () => controller.abort();
  }, [params.slug, user, sharedStore]);

  // Sync selected order with URL Path
  useEffect(() => {
    const isOrderHistoryRoute = params.path?.[0] === 'order-history';
    const orderIdFromPath = isOrderHistoryRoute ? params.path?.[1] : null;

    if (orderIdFromPath && orders.length > 0) {
      const targetOrder = orders.find(o => o._id === orderIdFromPath);
      if (targetOrder) {
        setSelectedOrder(targetOrder);
      }
    } else if (!orderIdFromPath) {
      setSelectedOrder(null);
    }
  }, [params.path, orders]);

  const handleSelectOrder = (order: any) => {
    router.push(appendThemeParams(`${basePath}/profile/order-history/${order._id}`, searchParams));
  };

  const handleBackToOrders = () => {
    router.push(appendThemeParams(`${basePath}/profile`, searchParams));
  };

  const handleLogout = () => {
    logout();
    window.location.assign(appendThemeParams(basePath, searchParams));
  };

  const handleDeleteAddress = async (id: string) => {
    if (!confirm(params.locale === 'km' ? 'តើអ្នកពិតជាចង់លុបអាសយដ្ឋាននេះមែនទេ?' : 'Are you sure you want to delete this address?')) return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/addresses/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      if (!res.ok) throw new Error('Failed to delete');
      const updatedAddresses = await res.json();
      setCustomerInfo({ ...user!, addresses: updatedAddresses });
    } catch (err) {
      console.error(err);
      alert('Failed to delete address');
    }
  };

  const handleSetDefaultAddress = async (id: string) => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/addresses/${id}/default`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      if (!res.ok) throw new Error('Failed to set default');
      const updatedAddresses = await res.json();
      setCustomerInfo({ ...user!, addresses: updatedAddresses });
    } catch (err) {
      console.error(err);
      alert('Failed to set default address');
    }
  };

  const handleSaveModalAddress = async () => {
    if (!tempName || !tempPhone || !tempProvince || !tempDistrict || !tempCommune || !tempStreet) {
      alert(params.locale === 'km' ? 'សូមបំពេញព័ត៌មានឲ្យបានគ្រប់គ្រាន់' : 'Please fill all required fields');
      return;
    }
    setIsSavingAddress(true);
    
    const addressString = `${tempStreet}, ${tempCommune.label}, ${tempDistrict.label}, ${tempProvince.label}`;
    
    try {
      const endpoint = editingAddressId 
        ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/addresses/${editingAddressId}`
        : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/addresses`;
        
      const method = editingAddressId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}` 
        },
        body: JSON.stringify({
          recipientName: tempName,
          phoneNumber: tempPhone,
          addressString
        })
      });

      if (!res.ok) throw new Error('Failed to save address');
      const updatedAddresses = await res.json();
      
      setCustomerInfo({ ...user!, addresses: updatedAddresses });
      setIsAddressModalOpen(false);
    } catch (err) {
      console.error(err);
      alert('Failed to save address');
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleEditAddress = (addr: any) => {
    setEditingAddressId(addr._id);
    setTempName(addr.recipientName || '');
    setTempPhone(addr.phoneNumber || '');
    
    const location = savedLocation(addr.addressString || '', params.locale);
    setTempStreet(location.street);
    setTempProvince(location.province);
    setTempDistrict(location.district);
    setTempCommune(location.commune);
    setIsAddressModalOpen(true);
  };



  const getStatusText = (status: string) => {
    if (params.locale !== 'km') return status;
    switch (status) {
      case 'PENDING': return 'រង់ចាំ';
      case 'PROCESSING': return 'កំពុងរៀបចំ';
      case 'SHIPPED': return 'កំពុងដឹកជញ្ជូន';
      case 'DELIVERED': return 'បានដឹកជញ្ជូន';
      case 'CANCELLED': return 'បានលុបចោល';
      case 'FAILED': return 'បរាជ័យ';
      default: return status;
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex justify-center py-20 min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 dark:border-white"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
        <StoreCustomerAuth
          primaryColor={primaryColor}
          themeStyle={themeStyle}
          isKm={params.locale === 'km'}
        />
      </div>
    );
  }


  const avatarClass = `w-20 h-20 bg-stone-100 dark:bg-stone-900 rounded-full flex items-center justify-center text-2xl font-bold text-gray-900 dark:text-white shrink-0 overflow-hidden ${t.card.includes('border-[4px]') ? 'border-[4px] border-black dark:border-white' : 'border border-gray-200 dark:border-white/[0.08]'} relative group cursor-pointer`;

  return (
    <div className={`w-full max-w-none mx-auto px-3 py-4 sm:py-6 space-y-6 pb-32 ${t.bg}`}>
      {/* Profile Header */}
      <div className={`flex flex-col gap-3 max-md:!pt-2 max-md:!pb-0 max-md:!border-b-0 max-md:!mb-2 md:flex-row md:items-center md:justify-between md:gap-6 ${t.header}`}>
        <div className="flex min-w-0 items-center gap-3 md:gap-5">
          <label className="relative cursor-pointer group block w-fit">
            <div className={avatarClass}>
              {avatarImage.previewUrl || user.profilePic ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarImage.previewUrl || user.profilePic} referrerPolicy="no-referrer" alt="Profile" className="w-full h-full object-cover group-hover:opacity-80 transition-opacity" />
              ) : (
                user.name?.charAt(0).toUpperCase() || 'U'
              )}

              {/* Loading Overlay */}
              {avatarImage.saving && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10">
                  <div className="animate-spin rounded-none h-5 w-5 border-2 border-white border-t-transparent"></div>
                </div>
              )}
            </div>

            {/* Persistent Camera Badge */}
            <div className="absolute bottom-0 right-0 w-6 h-6 rounded-none flex items-center justify-center bg-white dark:bg-black shadow-xs border border-gray-200 dark:border-white/20 z-20 transition-transform group-hover:scale-110">
              <Camera className="w-3.5 h-3.5 text-gray-700 dark:text-gray-300" />
            </div>

            <input type="file" accept="image/*" className="hidden" onChange={avatarImage.selectImage} disabled={avatarImage.saving} />
          </label>

          <div className="min-w-0 max-md:[overflow-wrap:anywhere]">
            <h1 className={t.title}>{user.name}</h1>
            <p className={`text-gray-500 dark:text-gray-400 mt-0.5 mb-2 ${softRounded ? 'text-sm' : 'text-xs'}`}>{user.email}</p>
            <button
              onClick={() => setIsEditModalOpen(true)}
              className={`mt-1 flex items-center gap-1.5 w-fit ${softRounded ? 'text-sm' : 'text-xs'} ${t.buttonSecondary}`}
              style={softRounded ? { color: primaryColor } : undefined}
            >
              <Edit2 size={13} />
              {params.locale === 'km' ? 'កែប្រែគណនី' : 'Edit Profile'}
            </button>
            {avatarImage.previewUrl && <button type="button" onClick={() => void avatarImage.saveImage()} disabled={avatarImage.saving} className={`mt-2 ${t.buttonSecondary}`}>
              {avatarImage.saving ? (params.locale === 'km' ? 'កំពុងរក្សាទុក…' : 'Saving…') : (params.locale === 'km' ? 'រក្សាទុករូបភាព' : 'Save photo')}
            </button>}
          </div>
        </div>

        <button
          onClick={handleLogout}
          className={`flex items-center gap-2 px-4 py-2 w-full max-md:!flex max-md:min-h-11 md:w-auto justify-center transition-all ${softRounded ? 'text-sm' : 'text-xs'} ${t.buttonDanger}`}
        >
          <LogOut size={16} />
          {params.locale === 'km' ? 'ចាកចេញ' : 'Sign Out'}
        </button>
      </div>

      {/* Tabs */}
      <div className={getProfileTabsContainerClass(themeStyle)}>
        <button
          onClick={() => setActiveTab('orders')}
          className={getProfileTabClass(themeStyle, activeTab === 'orders', params.locale === 'km')}
          style={softRounded && activeTab === 'orders' ? { backgroundColor: primaryColor, color: primaryContrast } : undefined}
          aria-pressed={activeTab === 'orders'}>
          {params.locale === 'km' ? 'ប្រវត្តិការបញ្ជាទិញ' : 'Order History'}
        </button>
        <button
          onClick={() => setActiveTab('address')}
          className={getProfileTabClass(themeStyle, activeTab === 'address', params.locale === 'km')}
          style={softRounded && activeTab === 'address' ? { backgroundColor: primaryColor, color: primaryContrast } : undefined}
          aria-pressed={activeTab === 'address'}>
          {params.locale === 'km' ? 'អាសយដ្ឋាន' : 'Address'}
        </button>
        <button
          onClick={() => setActiveTab('favorites')}
          className={getProfileTabClass(themeStyle, activeTab === 'favorites', params.locale === 'km')}
          style={softRounded && activeTab === 'favorites' ? { backgroundColor: primaryColor, color: primaryContrast } : undefined}
          aria-pressed={activeTab === 'favorites'}>
          {params.locale === 'km' ? 'សំណព្វ' : 'Favorites'}
        </button>
      </div>

      {activeTab === 'orders' ? (
        <div className="space-y-6">
          {!selectedOrder && <ProfileSectionHeading title={params.locale === 'km' ? 'ប្រវត្តិការបញ្ជាទិញ' : 'Order History'} />}
          {orders.length === 0 ? (
            <div className={`text-center py-16 ${t.card}`}>
              <Package className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">{params.locale === 'km' ? 'មិនមានការបញ្ជាទិញនៅឡើយទេ' : 'No Orders Yet'}</h3>
              <p className="text-gray-500 dark:text-gray-400 mb-6 text-sm">{params.locale === 'km' ? 'អ្នកមិនទាន់បានបញ្ជាទិញអ្វីនៅហាងនេះទេ' : "You haven't placed any orders at this store."}</p>
              <Link
                href={appendThemeParams(basePath, searchParams)}
                className={`inline-block font-bold px-8 py-3 transition-all text-white ${t.buttonPrimary}`}
                style={{ backgroundColor: primaryColor || '#000' }}
              >
                {params.locale === 'km' ? 'ចាប់ផ្តើមទិញទំនិញ' : 'Start Shopping'}
              </Link>
            </div>
          ) : (
            selectedOrder ? (
              <div className={t.card}>

                <div className="flex items-center justify-between gap-2 sm:gap-4 mb-8">
                  <button
                    onClick={handleBackToOrders}
                    className={`flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-6 py-2 sm:py-2.5 text-sm font-bold text-white transition-all shrink-0 ${themeStyle === 'neo-brutalism'
                        ? 'border-[2px] border-black dark:border-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
                        : 'rounded-xl shadow-md hover:scale-[1.02] active:scale-[0.98]'
                      }`}
                    style={{ backgroundColor: primaryColor || '#000' }}
                  >
                    ← <span className="hidden min-[380px]:inline">{params.locale === 'km' ? 'ត្រលប់ក្រោយ' : 'Back'}</span>
                  </button>

                  <div className="flex gap-2 sm:gap-4 shrink-0">
                    {selectedOrder.paymentStatus === 'PENDING' ? (
                      selectedOrder.qrString && (
                        <button
                          onClick={() => setShowPayModal(true)}
                          className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-2 sm:py-2.5 text-sm font-bold text-white transition-all ${themeStyle === 'neo-brutalism'
                              ? 'border-[2px] border-black dark:border-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none bg-blue-600'
                              : 'rounded-full shadow-md hover:scale-[1.02] active:scale-[0.98] bg-blue-600'
                            }`}
                        >
                          <CreditCard size={16} className="sm:w-[18px] sm:h-[18px]" />
                          {params.locale === 'km' ? 'បង់ប្រាក់ឥឡូវនេះ' : 'Pay Now'}
                        </button>
                      )
                    ) : (
                      <button
                        onClick={() => handleReorder(selectedOrder)}
                        className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-2 sm:py-2.5 text-sm font-bold text-white transition-all ${themeStyle === 'neo-brutalism'
                            ? 'border-[2px] border-black dark:border-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none bg-green-600'
                            : 'rounded-xl shadow-md hover:scale-[1.02] active:scale-[0.98] bg-green-600'
                          }`}
                      >
                        <RefreshCcw size={16} className="sm:w-[18px] sm:h-[18px]" />
                        {params.locale === 'km' ? 'បញ្ជាទិញម្តងទៀត' : 'Order Again'}
                      </button>
                    )}
                  </div>
                </div>

                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
                  {params.locale === 'km' ? 'ព័ត៌មានការបញ្ជាទិញ' : 'Order Information'}
                </h2>

                <div className="flex flex-col space-y-4 mb-8 border-b border-gray-100 dark:border-gray-800 pb-8">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><Hash size={14} />{params.locale === 'km' ? 'លេខសម្គាល់ប្រតិបត្តិការ' : 'Transaction ID'}</p>
                    <p className="font-semibold text-gray-900 dark:text-white font-mono text-right break-all max-w-[60%]">{selectedOrder._id.substring(0, 10).toUpperCase()}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><Link2 size={14} />{params.locale === 'km' ? 'លេខសម្គាល់ប្រតិបត្តិការ' : 'Transaction ID'}</p>
                    <p className="font-semibold text-gray-900 dark:text-white font-mono text-right break-all max-w-[60%]">{selectedOrder.bakongMd5 ? selectedOrder.bakongMd5.substring(0, 10).toUpperCase() : 'N/A'}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><Activity size={14} />{params.locale === 'km' ? 'ស្ថានភាព' : 'Status'}</p>
                    <p className={`font-bold text-right ${selectedOrder.orderStatus === 'FAILED' ? 'text-red-500' : 'text-green-500'}`}>{getStatusText(selectedOrder.orderStatus)}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><CreditCard size={14} />{params.locale === 'km' ? 'វិធីបង់ប្រាក់' : 'Payment Method'}</p>
                    <div className="flex items-center justify-end">
                      {selectedOrder.paymentMethod === 'bakong_app' ? (
                        <span className="font-semibold text-gray-900 dark:text-white">Bakong App</span>
                      ) : selectedOrder.paymentMethod === 'CASH' ? (
                        <span className="font-semibold text-gray-900 dark:text-white">Cash</span>
                      ) : (
                        <span className="flex items-center justify-center bg-[#E1232E] w-8 h-[18px] rounded px-1 shadow-sm">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src="/logo/KHQR Logo.png" alt="KHQR" className="h-[10px] w-auto object-contain brightness-0 invert" />
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><Tag size={14} />{params.locale === 'km' ? 'តម្លៃផលិតផល' : 'Product Price'}</p>
                    <p className="font-semibold text-gray-900 dark:text-white text-right">${selectedOrder.subtotal?.toFixed(2) || (selectedOrder.totalAmount - (selectedOrder.deliveryFee || 0)).toFixed(2)}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><Percent size={14} />{params.locale === 'km' ? 'បញ្ចុះតម្លៃ' : 'Discount'}</p>
                    <p className="font-semibold text-red-500 text-right">-${selectedOrder.discountApplied?.toFixed(2) || '0.00'}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><Truck size={14} />{params.locale === 'km' ? 'ថ្លៃដឹកជញ្ជូន' : 'Delivery Fee'}</p>
                    <p className="font-semibold text-gray-900 dark:text-white text-right">${selectedOrder.deliveryFee?.toFixed(2) || '0.00'}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-4 mt-2 border-t border-gray-50 dark:border-gray-800/50">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><CreditCard size={14} />{params.locale === 'km' ? 'តម្លៃសរុបទាំងអស់' : 'Grand Total'}</p>
                    <p className="font-bold text-xl text-gray-900 dark:text-white text-right">${selectedOrder.totalAmount?.toFixed(2)}</p>
                  </div>
                  <div className="flex items-start justify-between gap-4 pt-4 border-t border-gray-50 dark:border-gray-800/50">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><FileText size={14} />{params.locale === 'km' ? 'ចំណាំ' : 'Note'}</p>
                    <p className="font-semibold text-gray-900 dark:text-white text-right max-w-[60%]">{selectedOrder.deliveryNote || '-'}</p>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><MapPin size={14} />{params.locale === 'km' ? 'អាសយដ្ឋានដឹកជញ្ជូន' : 'Delivery Address'}</p>
                    <p className="font-semibold text-gray-900 dark:text-white text-right max-w-[60%] line-clamp-3">{selectedOrder.guestInfo?.address || 'N/A'}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 shrink-0"><Calendar size={14} />{params.locale === 'km' ? 'បានបង្កើតនៅថ្ងៃ' : 'Created At'}</p>
                    <p className="font-semibold text-gray-900 dark:text-white text-right">
                      {new Date(selectedOrder.createdAt).toLocaleDateString(params.locale === 'km' ? 'km-KH' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>

                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
                  {params.locale === 'km' ? 'ផលិតផល' : 'Products'}
                </h3>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[600px]">
                    <thead>
                      <tr className="border-b-2 border-gray-200 dark:border-gray-800 text-sm text-gray-500">
                        <th className="py-3 px-4 font-medium">{params.locale === 'km' ? 'ល.រ' : 'N.O'}</th>
                        <th className="py-3 px-4 font-medium">{params.locale === 'km' ? 'រូបភាព' : 'Image'}</th>
                        <th className="py-3 px-4 font-medium">{params.locale === 'km' ? 'ផលិតផល' : 'Product'}</th>
                        <th className="py-3 px-4 font-medium">{params.locale === 'km' ? 'តម្លៃឯកតា' : 'Unit Price'}</th>
                        <th className="py-3 px-4 font-medium text-center">{params.locale === 'km' ? 'បរិមាណ' : 'Quantity'}</th>
                        <th className="py-3 px-4 font-medium text-right">{params.locale === 'km' ? 'តម្លៃ' : 'Price'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.values(selectedOrder.items.reduce((acc: any, item: any) => {
                        const id = item.productId?._id || item.productId;
                        if (!acc[id]) acc[id] = { ...item };
                        else acc[id].quantity += item.quantity;
                        return acc;
                      }, {})).map((item: any, idx: number) => (
                        <tr key={idx} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                          <td className="py-4 px-4 text-sm text-gray-900 dark:text-white">{idx + 1}</td>
                          <td className="py-4 px-4">
                            <div className="w-12 h-12 bg-stone-100 dark:bg-stone-900 rounded-none overflow-hidden border border-gray-200 dark:border-white/[0.08]">
                              {item.productId?.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={item.productId.imageUrl} alt="Product" className="w-full h-full object-cover" />
                              ) : null}
                            </div>
                          </td>
                          <td className="py-4 px-4 font-semibold text-gray-900 dark:text-white line-clamp-2">
                            {params.locale === 'km' && item.productId?.titleKm ? item.productId.titleKm : item.productId?.title || 'Unknown Product'}
                          </td>
                          <td className="py-4 px-4 text-sm text-gray-600 dark:text-gray-300">${item.price?.toFixed(2)}</td>
                          <td className="py-4 px-4 text-center font-bold text-gray-900 dark:text-white">{item.quantity}</td>
                          <td className="py-4 px-4 text-right font-bold text-gray-900 dark:text-white">${(item.price * item.quantity).toFixed(2)}</td>
                        </tr>
                      ))}
                      <tr className="bg-gray-50 dark:bg-gray-900/50">
                        <td colSpan={3} className="py-4 px-4 font-bold text-gray-900 dark:text-white">
                          {params.locale === 'km' ? 'តម្លៃសរុប' : 'Total'}
                        </td>
                        <td className="py-4 px-4 font-bold">${selectedOrder.subtotal?.toFixed(2) || (selectedOrder.totalAmount - (selectedOrder.deliveryFee || 0)).toFixed(2)}</td>
                        <td className="py-4 px-4 text-center font-bold">
                          {selectedOrder.items.reduce((acc: number, item: any) => acc + item.quantity, 0)}
                        </td>
                        <td className="py-4 px-4 text-right font-bold text-black dark:text-white">
                          ${selectedOrder.subtotal?.toFixed(2) || (selectedOrder.totalAmount - (selectedOrder.deliveryFee || 0)).toFixed(2)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden space-y-4">
                  {Object.values(selectedOrder.items.reduce((acc: any, item: any) => {
                    const id = item.productId?._id || item.productId;
                    if (!acc[id]) acc[id] = { ...item };
                    else acc[id].quantity += item.quantity;
                    return acc;
                  }, {})).map((item: any, idx: number) => (
                    <div key={idx} className={`flex gap-4 p-4 ${t.card}`}>
                      <div className={`w-16 h-16 shrink-0 bg-stone-100 dark:bg-stone-900 rounded-none overflow-hidden ${t.card.includes('border-[4px]') ? 'border-[4px] border-black dark:border-white' : 'border border-gray-200 dark:border-white/[0.08]'}`}>
                        {item.productId?.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.productId.imageUrl} alt="Product" className="w-full h-full object-cover" />
                        ) : null}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-gray-900 dark:text-white text-sm line-clamp-2 mb-1">
                          {params.locale === 'km' && item.productId?.titleKm ? item.productId.titleKm : item.productId?.title || 'Unknown Product'}
                        </p>
                        <div className="flex items-center justify-between mt-2">
                          <p className="text-sm text-gray-500">${item.price?.toFixed(2)} <span className="text-xs">x</span> <span className="font-bold text-gray-900 dark:text-white">{item.quantity}</span></p>
                          <p className="font-bold text-gray-900 dark:text-white">${(item.price * item.quantity).toFixed(2)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between p-4 bg-gray-100 dark:bg-[#1A1D27] rounded-none mt-4">
                    <span className="font-bold text-gray-900 dark:text-white">{params.locale === 'km' ? 'តម្លៃសរុប' : 'Total'}</span>
                    <span className="font-bold text-lg text-gray-900 dark:text-white">${selectedOrder.subtotal?.toFixed(2) || (selectedOrder.totalAmount - (selectedOrder.deliveryFee || 0)).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                {/* Desktop Table View */}
                <div className={`hidden lg:block overflow-x-auto ${t.card}`}>
                  <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-800 border-b-2 border-gray-200 dark:border-gray-700">
                        <th className="py-4 px-4 text-sm font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">{params.locale === 'km' ? 'ល.រ' : 'N.O'}</th>
                        <th className="py-4 px-4 text-sm font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">{params.locale === 'km' ? 'លេខសម្គាល់ប្រតិបត្តិការ' : 'Transaction ID'}</th>
                        <th className="py-4 px-4 text-sm font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">{params.locale === 'km' ? 'សរុបរង' : 'Subtotal'}</th>
                        <th className="py-4 px-4 text-sm font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">{params.locale === 'km' ? 'តម្លៃសរុប' : 'Total'}</th>
                        <th className="py-4 px-4 text-sm font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">{params.locale === 'km' ? 'វិធីបង់ប្រាក់' : 'Payment Method'}</th>
                        <th className="py-4 px-4 text-sm font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">{params.locale === 'km' ? 'ស្ថានភាព' : 'Status'}</th>
                        <th className="py-4 px-4 text-sm font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">{params.locale === 'km' ? 'អាសយដ្ឋាន' : 'Address'}</th>
                        <th className="py-4 px-4 text-sm font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">{params.locale === 'km' ? 'បានបង្កើតនៅថ្ងៃ' : 'Created At'}</th>
                        <th className="py-4 px-4 text-sm font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">{params.locale === 'km' ? 'សកម្មភាព' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order, index) => (
                        <tr key={`${order._id}-${index}`} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                          <td className="py-4 px-4 text-sm text-gray-900 dark:text-white">{index + 1}</td>
                           <td className="py-4 px-4 text-sm font-medium cursor-pointer hover:underline" style={{ color: primaryColor || '#000' }} onClick={() => handleSelectOrder(order)}>
                            {order._id.substring(0, 10).toUpperCase()}
                          </td>
                          <td className="py-4 px-4 text-sm text-gray-900 dark:text-white">${order.subtotal?.toFixed(2) || (order.totalAmount - (order.deliveryFee || 0)).toFixed(2)}</td>
                          <td className="py-4 px-4 text-sm font-bold text-gray-900 dark:text-white">${order.totalAmount.toFixed(2)}</td>
                          <td className="py-4 px-4 text-sm text-gray-900 dark:text-white">
                            {order.paymentMethod === 'bakong_app' ? 'Bakong App' : 
                             order.paymentMethod === 'CASH' ? 'Cash' : 
                             <span className="flex items-center">
                               <span className="flex items-center justify-center bg-[#E1232E] w-8 h-[18px] rounded px-1 shadow-sm">
                                 {/* eslint-disable-next-line @next/next/no-img-element */}
                                 <img src="/logo/KHQR Logo.png" alt="KHQR" className="h-[10px] w-auto object-contain brightness-0 invert" />
                               </span>
                             </span>}
                          </td>
                          <td className="py-4 px-4">
                            <span className={`px-2.5 py-1 text-xs font-bold rounded-full ${order.orderStatus === 'FAILED' ? 'bg-red-100 text-red-700' :
                                order.orderStatus === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                                  'bg-green-100 text-green-700'
                              }`}>
                              {getStatusText(order.orderStatus)}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-sm text-gray-500 truncate max-w-[150px]" title={order.guestInfo?.address}>
                            {order.guestInfo?.address || 'N/A'}
                          </td>
                          <td className="py-4 px-4 text-sm text-gray-500 whitespace-nowrap">
                            {new Date(order.createdAt).toLocaleDateString(params.locale === 'km' ? 'km-KH' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-4 px-4 text-sm">
                            <button
                              onClick={() => handleSelectOrder(order)}
                              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View */}
                <div className="lg:hidden p-4 space-y-4">
                  {orders.map((order, index) => (
                    <div key={`${order._id}-${index}`} className={`relative overflow-hidden ${t.card}`}>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-gray-500">#{index + 1}</span>
                          <span className="font-bold cursor-pointer" style={{ color: primaryColor || '#000' }} onClick={() => handleSelectOrder(order)}>
                            {order._id.substring(0, 10).toUpperCase()}
                          </span>
                        </div>
                        <span className={`px-2.5 py-1 text-[10px] font-bold rounded-full uppercase tracking-wider ${order.orderStatus === 'FAILED' ? 'bg-red-100 text-red-700' :
                            order.orderStatus === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                              'bg-green-100 text-green-700'
                          }`}>
                          {getStatusText(order.orderStatus)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">{params.locale === 'km' ? 'បានបង្កើតនៅថ្ងៃ' : 'Date'}</p>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {new Date(order.createdAt).toLocaleDateString(params.locale === 'km' ? 'km-KH' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500 mb-0.5">{params.locale === 'km' ? 'តម្លៃសរុប' : 'Total'}</p>
                          <p className="font-bold text-gray-900 dark:text-white">${order.totalAmount.toFixed(2)}</p>
                        </div>
                      </div>

                      <button
                        onClick={() => handleSelectOrder(order)}
                        className={`w-full py-2.5 text-xs font-bold uppercase tracking-wider text-center transition-all rounded-none ${t.buttonSecondary}`}
                      >
                        {params.locale === 'km' ? 'មើលព័ត៌មានលម្អិត' : 'View Details'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </div>
      ) : activeTab === 'address' ? (
        <div className="space-y-6">
          <ProfileSectionHeading title={params.locale === 'km' ? 'អាសយដ្ឋាន' : 'Saved Addresses'}>
            <button style={addressAccent}
              onClick={() => {
                setEditingAddressId(null);
                setTempName(user?.name || '');
                setTempPhone(user?.phone || '');
                setTempProvince(null);
                setTempDistrict(null);
                setTempCommune(null);
                setTempStreet('');
                setIsAddressModalOpen(true);
              }}
              className={`${t.buttonSecondary} !inline-flex !h-11 !w-auto shrink-0 items-center justify-center gap-1.5 !px-3 sm:!px-4 !py-0`}
              >
              <Plus size={14} />
              {params.locale === 'km' ? 'បន្ថែមអាសយដ្ឋាន' : 'Add Address'}
            </button>
          </ProfileSectionHeading>

          <div className="grid gap-4 sm:grid-cols-2">
            {user?.addresses && user.addresses.length > 0 ? user.addresses.map((addr: any, idx: number) => (
              <div key={`${addr._id}-${idx}`} className={`relative ${t.card} !p-4 sm:!p-5 flex flex-col`}
                   style={addr.isDefault ? { borderColor: primaryColor, boxShadow: `0 0 0 1px ${primaryColor}` } : undefined}>

                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-gray-900 dark:text-white text-sm truncate">
                    {addr.recipientName}
                  </p>
                  {addr.isDefault && (
                    <span
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-bold rounded-lg"
                      style={addressAccent}
                    >
                      <Star size={10} fill="currentColor" />
                      {params.locale === 'km' ? 'លំនាំដើម' : 'Default'}
                    </span>
                  )}
                </div>

                <p className={`${softRounded ? 'text-sm' : 'text-xs'} text-gray-500 dark:text-gray-400 font-mono mt-1`}>
                  {addr.phoneNumber}
                </p>
                <p className={`${softRounded ? 'text-sm' : 'text-xs'} text-gray-600 dark:text-gray-300 mt-1.5 leading-relaxed`}>
                  {addr.addressString}
                </p>

                <div className={`flex flex-wrap items-center gap-2 mt-3.5 pt-3 border-t border-gray-100 dark:border-white/[0.06] font-semibold ${softRounded ? 'text-xs' : 'text-xs'}`}>
                  <button
                    style={{ borderColor: primaryColor }}
                    onClick={() => handleEditAddress(addr)}
                    className={`${t.buttonSecondary} !px-3 !py-1.5 !text-xs`}
                  >
                    {params.locale === 'km' ? 'កែប្រែ' : 'Edit'}
                  </button>
                  <button
                    onClick={() => handleDeleteAddress(addr._id)}
                    className={`${t.buttonDanger} !px-3 !py-1.5 !text-xs`}
                  >
                    {params.locale === 'km' ? 'លុប' : 'Delete'}
                  </button>
                  {!addr.isDefault && (
                    <button
                      style={addressAccent}
                      onClick={() => handleSetDefaultAddress(addr._id)}
                      className={`${t.buttonSecondary} !px-3 !py-1.5 !text-xs ml-auto`}
                    >
                      {params.locale === 'km' ? 'កំណត់ជាលំនាំដើម' : 'Set as Default'}
                    </button>
                  )}
                </div>
              </div>
            )) : (
              <div className={`col-span-2 text-center py-12 ${t.card}`}>
                <MapPin className="w-8 h-8 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
                <p className={`text-gray-500 dark:text-gray-400 font-medium uppercase tracking-wider ${softRounded ? 'text-sm' : 'text-xs'}`}>
                  {params.locale === 'km' ? 'អ្នកមិនទាន់មានអាសយដ្ឋានណាមួយនៅឡើយទេ។' : 'You do not have any saved addresses yet.'}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'favorites' ? (
        <div className="space-y-6">
          <ProfileSectionHeading title={params.locale === 'km' ? 'សំណព្វ' : 'Favorites'} />

          {!user?.favorites || user.favorites.length === 0 ? (
            <div className={`text-center py-16 ${t.card}`}>
              <Bookmark className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">{params.locale === 'km' ? 'អ្នកមិនទាន់មានផលិតផលចូលចិត្តទេ' : 'No Favorites Yet'}</h3>
              <p className="text-gray-500 dark:text-gray-400 mb-6 text-sm">{params.locale === 'km' ? 'អ្នកមិនទាន់បានរក្សាទុកផលិតផលណាមួយជាសំណព្វទេ' : "You haven't saved any products to your favorites yet."}</p>
              <Link
                href={appendThemeParams(`/${params.locale}${storePath(params.slug)}`, searchParams)}
                className={`inline-block font-bold px-6 py-2.5 text-xs uppercase tracking-widest transition-all hover:opacity-80 ${themeStyle === 'soft-rounded' ? 'rounded-full' : 'rounded-none'}`}
                style={{ backgroundColor: primaryColor || '#000', color: getContrastTextColor(primaryColor || '#000') }}
              >
                {params.locale === 'km' ? 'ស្វែងរកផលិតផល' : 'Browse Products'}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {user.favorites
                .filter((product: any) => product && typeof product === 'object' && product._id)
                .map((product: any, idx: number) => {
                  const isCurrentStore = typeof product.storeId === 'object'
                    ? product.storeId?.slug === params.slug
                    : product.storeId === storeId;

                  const normalizedProduct =
                    product.stock === undefined ? { ...product, stock: 99 } : product;

                  return (
                    <div key={`${product._id}-${idx}`} className="relative">
                      {!isCurrentStore && typeof product.storeId === 'object' && product.storeId?.name && (
                        <span
                          className={`absolute top-2.5 left-2.5 z-20 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-black/80 text-white ${
                            themeStyle === 'soft-rounded' ? 'rounded-full' : 'rounded-none'
                          }`}
                        >
                          {product.storeId.name}
                        </span>
                      )}
                      <ProductCard
                        product={normalizedProduct}
                        primaryColor={primaryColor}
                        themeStyle={themeStyle}
                        onAddToCart={() => {}}
                      />
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      ) : null}      <StoreEditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        primaryColor={primaryColor}
        themeStyle={themeStyle}
        isKm={params.locale === 'km'}
      />

      {isAddressModalOpen && typeof window !== 'undefined' && createPortal(
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs ${params.locale === 'km' ? 'font-khmer' : ''}`}>
          <div className="w-full max-w-lg bg-white dark:bg-[#111318] max-h-[90vh] flex flex-col rounded-none border border-gray-200 dark:border-white/[0.1] shadow-2xl relative">

            <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {params.locale === 'km' ? 'អាសយដ្ឋានដឹកជញ្ជូន' : 'Shipping Address'}
              </h2>
              <button
                onClick={() => setIsAddressModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="px-5 py-3.5 space-y-3 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-bold leading-5 text-gray-700 dark:text-gray-300 mb-1">{params.locale === 'km' ? 'ឈ្មោះពេញ / Full Name' : 'Full Name'}</label>
                <input
                  type="text"
                  value={tempName}
                  onChange={e => setTempName(e.target.value)}
                  className={`${t.input} !h-10 !py-1.5 !text-sm`}
                  placeholder={params.locale === 'km' ? 'បញ្ចូលឈ្មោះរបស់អ្នក' : 'Enter your name'}
                />
              </div>

              <div>
                <label className="block text-xs font-bold leading-5 text-gray-700 dark:text-gray-300 mb-1">{params.locale === 'km' ? 'លេខទូរស័ព្ទ / Phone Number' : 'Phone Number'}</label>
                <input
                  type="tel"
                  value={tempPhone}
                  onChange={e => setTempPhone(e.target.value)}
                  className={`${t.input} !h-10 !py-1.5 !text-sm`}
                  placeholder="012 345 678"
                />
              </div>

              <div>
                <label className="block text-xs font-bold leading-5 text-gray-700 dark:text-gray-300 mb-1">{params.locale === 'km' ? 'ខេត្ត ក្រុង / Province' : 'Province'}</label>
                <ProfileLocationSelect
                  options={geoData.map(p => ({ value: p.code, label: params.locale === 'km' ? p.name_km : p.name_en }))}
                  value={tempProvince}
                  onChange={(val) => {
                    setTempProvince(val);
                    setTempDistrict(null);
                    setTempCommune(null);
                  }}
                  placeholder={params.locale === 'km' ? 'ជ្រើសរើសខេត្ត ក្រុង' : 'Select Province'}
                />
              </div>

              {tempProvince && (
                <div>
                  <label className="block text-xs font-bold leading-5 text-gray-700 dark:text-gray-300 mb-1">{params.locale === 'km' ? 'ស្រុក ខណ្ឌ / District' : 'District'}</label>
                  <ProfileLocationSelect
                    options={geoData.find(p => p.code === tempProvince.value)?.districts.map((d: any) => ({ value: d.code, label: params.locale === 'km' ? d.name_km : d.name_en })) || []}
                    value={tempDistrict}
                    onChange={(val) => {
                      setTempDistrict(val);
                      setTempCommune(null);
                    }}
                    placeholder={params.locale === 'km' ? 'ជ្រើសរើសស្រុក ខណ្ឌ' : 'Select District'}
                  />
                </div>
              )}

              {tempDistrict && (
                <div>
                  <label className="block text-xs font-bold leading-5 text-gray-700 dark:text-gray-300 mb-1">{params.locale === 'km' ? 'ឃុំ សង្កាត់ / Commune' : 'Commune'}</label>
                  <ProfileLocationSelect
                    options={geoData.find(p => p.code === tempProvince.value)?.districts.find((d: any) => d.code === tempDistrict.value)?.communes.map((c: any) => ({ value: c.code, label: params.locale === 'km' ? c.name_km : c.name_en })) || []}
                    value={tempCommune}
                    onChange={setTempCommune}
                    placeholder={params.locale === 'km' ? 'ជ្រើសរើសឃុំ សង្កាត់' : 'Select Commune'}
                  />
                </div>
              )}

              {tempCommune && (
                <div>
                  <label className="block text-xs font-bold leading-5 text-gray-700 dark:text-gray-300 mb-1">{params.locale === 'km' ? 'លេខផ្ទះ ផ្លូវ / House No, Street' : 'House No, Street'}</label>
                  <input
                    type="text"
                    value={tempStreet}
                    onChange={e => setTempStreet(e.target.value)}
                    placeholder={params.locale === 'km' ? 'ឧ. ផ្ទះលេខ 12, ផ្លូវ 123' : 'Ex. House 12, Street 123'}
                    className={`${t.input} !h-10 !py-1.5 !text-sm`}
                  />
                </div>
              )}

              <button
                onClick={handleSaveModalAddress}
                disabled={isSavingAddress || !tempName || !tempPhone || !tempProvince || !tempDistrict || !tempCommune || !tempStreet}
                className={t.buttonPrimary}
                style={addressAccent}
              >
                {isSavingAddress ? (params.locale === 'km' ? 'កំពុងរក្សាទុក...' : 'Saving...') : (params.locale === 'km' ? 'បញ្ជាក់អាសយដ្ឋាន' : 'Confirm Address')}
              </button>
            </div>
          </div>
        </div>,
        document.getElementById('store-dialogs') || document.body
      )}
    
      {showPayModal && selectedOrder && selectedOrder.qrString && (
        <BakongKHQRModal
          qrString={selectedOrder.qrString}
          amount={selectedOrder.totalAmount}
          currency={selectedOrder.currency}
          merchantName={storeName || "Amatak Merchant"}
          isPaid={selectedOrder.paymentStatus == "PAID"}
          locale={params.locale}
          onClose={() => setShowPayModal(false)}
        />
      )}
</div>
  );
}
