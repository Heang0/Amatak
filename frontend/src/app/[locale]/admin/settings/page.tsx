'use client';

import TelegramGroup from './TelegramGroup';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useState, useEffect } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useBaseDomain, storeUrl as buildStoreUrl } from '@/lib/hooks/useBaseDomain';
import { getMyStore } from '@/lib/cache/adminCache';
import { User, Store as StoreIcon, Palette, CreditCard, Send, Copy, Check, Save, X } from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { getStoreBannerUrls } from '@/lib/storeBanners';
// @ts-ignore
import TelegramLoginButton from 'react-telegram-login';

interface Store {
 _id: string;
 name: string;
 slug: string;
 customDomain?: string;
 category?: string;
 paymentSettings?: {
 currency?: string;
 khpayPaywayLink?: string;
 khpayMerchantId?: string;
 cutluyPaymentLink?: string;
 hasCutluyApiKey?: boolean;
 };
 deliverySettings?: {
 standardDeliveryFee?: number;
 isFreeDeliveryEnabled?: boolean;
 freeDeliveryThreshold?: number;
 };
 plan?: {
 planId?: {
  name: string;
 } | string;
 };
 branding: {
 logoUrl?: string;
 bannerUrl?: string;
 bannerUrls?: string[];
 primaryColor?: string;
 themeStyle?: string;
 };
 contact?: {
 phone?: string;
 address?: string;
 telegramUsername?: string;
 };
}

function AdminToast({ message, visible }: { message: string; visible: boolean }) {
 return (
 <div
  className={`fixed top-4 left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-max md:max-w-sm z-[200] flex items-center gap-2 bg-gray-900 dark:bg-white text-white px-5 py-3 rounded-none shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none text-sm font-medium transition-all duration-300 ${ visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none' }`}
 >
  <Check size={16} strokeWidth={2.5} className="shrink-0" />
  <span className="truncate">{message}</span>
 </div>
 );
}

export default function AdminSettings() {
 const user = useAuthStore((state) => state.user);
 const setUser = useAuthStore((state) => state.setUser);
 const baseDomain = useBaseDomain();
 const t = useTranslations('AdminSettings');
 const locale = useLocale();
 const isKm = locale === 'km';
 
 const [activeTab, setActiveTab] = useState<'profile' | 'store' | 'theme' | 'payment' | 'telegram'>('profile');
 
 // Profile Form
 const [profileData, setProfileData] = useState({
 name: user?.name || '',
 password: '',
 currentPassword: '',
 profilePic: user?.profilePic || ''
 });

 // Sync profileData when user hydrates from localStorage
 useEffect(() => {
 if (user) {
  setProfileData((prev) => ({
  ...prev,
  name: user.name || prev.name,
  profilePic: user.profilePic || prev.profilePic
  }));
 }
 }, [user]);

 // Store Form
 const [storeData, setStoreData] = useState<Store | null>(null);
 
 const [loading, setLoading] = useState(false);
 const [uploading, setUploading] = useState(false);
 const [successMsg, setSuccessMsg] = useState('');
 const [copied, setCopied] = useState(false);
 
 const [profileUploaded, setProfileUploaded] = useState(false);
 const [logoUploaded, setLogoUploaded] = useState(false);

 const handleTelegramResponse = async (response: any) => {
 try {
  setLoading(true);
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/auth/telegram/link`, {
  method: 'PUT',
  headers: {
   'Content-Type': 'application/json',
   Authorization: `Bearer ${user?.token}`
  },
  body: JSON.stringify(response)
  });
  const data = await res.json();
  if (res.ok) {
  setSuccessMsg('Telegram Account Linked Successfully! You will now receive order notifications.');
  } else {
  alert(data.message || 'Failed to link Telegram');
  }
 } catch (err) {
  console.error(err);
  alert('Error linking Telegram account');
 } finally {
  setLoading(false);
  setTimeout(() => setSuccessMsg(''), 3000);
 }
 };

  const getStoreUrl = () => storeData ? buildStoreUrl(baseDomain, storeData.slug) : '';

  const handleCopyUrl = () => {
    if (!storeData) return;
    const url = getStoreUrl();
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

 useEffect(() => {
 const fetchStore = async () => {
  if (!user?.token || !user?._id) return;
  try {
   const myStore = await getMyStore(user.token, user._id);
   if (myStore) {
    setStoreData(myStore);
   }
  } catch (err) {
   console.error('Error fetching store', err);
  }
 };
 if (user?.token) fetchStore();
 }, [user]);

 const handleProfileSubmit = async (e: React.FormEvent) => {
 e.preventDefault();
 setLoading(true);
 setSuccessMsg('');
 try {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/profile`, {
  method: 'PUT',
  headers: {
   'Content-Type': 'application/json',
   Authorization: `Bearer ${user?.token}`
  },
  body: JSON.stringify(profileData)
  });
  const data = await res.json();
  if (res.ok) {
  setSuccessMsg(t('profile_success'));
  if (profileData.password) {
    useAuthStore.getState().logout();
    return;
  }
  setUser({ ...user, ...data, token: user?.token } as any);
  setProfileUploaded(false);
  setTimeout(() => setSuccessMsg(''), 3000);
  } else {
  alert(data.message || 'Failed to update profile');
  }
 } catch (err) {
  console.error(err);
 } finally {
  setLoading(false);
 }
 };

 const handleStoreSubmit = async (e: React.FormEvent) => {
 e.preventDefault();
 if (!storeData) return;
 setLoading(true);
 setSuccessMsg('');
 try {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${storeData._id}`, {
  method: 'PUT',
  headers: {
   'Content-Type': 'application/json',
   Authorization: `Bearer ${user?.token}`
  },
  body: JSON.stringify({
   name: storeData.name,
   slug: storeData.slug,
   category: storeData.category || 'General Retail',
   branding: storeData.branding,
   contact: storeData.contact,
   deliverySettings: storeData.deliverySettings,
  })
  });
  if (res.ok) {
  // Also update payment settings
  const paymentRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${storeData._id}/payment-settings`, {
   method: 'PUT',
   headers: {
   'Content-Type': 'application/json',
   Authorization: `Bearer ${user?.token}`
   },
   body: JSON.stringify({
   cutluyPaymentLink: storeData.paymentSettings?.cutluyPaymentLink || '',
   khpayPaywayLink: storeData.paymentSettings?.khpayPaywayLink || '',
   khpayMerchantId: storeData.paymentSettings?.khpayMerchantId || '',
   currency: storeData.paymentSettings?.currency || 'USD'
   })
  });
  if (!paymentRes.ok) {
   const data = await paymentRes.json();
   throw new Error(data.message || 'Failed to update payment settings');
  }
  const updatedStoreWithPayment = await paymentRes.json();
  setStoreData((prev) => (prev ? { ...prev, paymentSettings: updatedStoreWithPayment.paymentSettings } : prev));

  setSuccessMsg(t('store_success'));
  setLogoUploaded(false);
  // Dispatch custom event to update Sidebar instantly
  window.dispatchEvent(new CustomEvent('storeUpdated'));
  setTimeout(() => setSuccessMsg(''), 3000);
  } else {
  const data = await res.json();
  alert(data.message || 'Failed to update store');
  }
 } catch (err) {
  console.error(err);
  alert(err instanceof Error ? err.message : 'Failed to update store settings');
 } finally {
  setLoading(false);
 }
 };

 const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'profile' | 'storeLogo' | 'banner', bannerIndex?: number) => {
 const file = e.target.files?.[0];
 if (!file) return;
 e.currentTarget.value = '';

 setUploading(true);
 const uploadData = new FormData();
 uploadData.append('image', file);

 try {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/upload?type=${type}`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${user?.token}` },
  body: uploadData
  });
  const data = await res.json();
  if (res.ok) {
  if (type === 'profile') {
   setProfileData({ ...profileData, profilePic: data.url });
   setProfileUploaded(true);
  } else if (type === 'storeLogo' && storeData) {
   const newBranding = { ...storeData.branding, logoUrl: data.url };
   setStoreData({ ...storeData, branding: newBranding });
   setLogoUploaded(true);
   // Auto-save to DB immediately so it persists on refresh
   await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${storeData._id}`, {
   method: 'PUT',
   headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` },
   body: JSON.stringify({ name: storeData.name, slug: storeData.slug, category: storeData.category, branding: newBranding })
   });
   setSuccessMsg('Logo saved successfully!');
   setTimeout(() => setSuccessMsg(''), 3000);
   window.dispatchEvent(new CustomEvent('storeUpdated'));
  } else if (type === 'banner' && storeData && bannerIndex !== undefined) {
   const currentBanners = getStoreBannerUrls(storeData.branding);
   const bannerUrls = [0, 1, 2].map((index) => currentBanners[index] || '');
   bannerUrls[bannerIndex] = data.url;
   const savedBannerUrls = bannerUrls.filter(Boolean);
   const newBranding = { ...storeData.branding, bannerUrls: savedBannerUrls, bannerUrl: savedBannerUrls[0] || '' };
   const saveRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${storeData._id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` },
    body: JSON.stringify({ name: storeData.name, slug: storeData.slug, category: storeData.category, branding: newBranding })
   });
   if (!saveRes.ok) {
    const saveData = await saveRes.json();
    throw new Error(saveData.message || 'Failed to save banner');
   }
   setStoreData({ ...storeData, branding: newBranding });
   setSuccessMsg('Banner saved successfully!');
   setTimeout(() => setSuccessMsg(''), 3000);
   window.dispatchEvent(new CustomEvent('storeUpdated'));
  }
  } else {
  alert(data.message || 'Image upload failed');
  }
 } catch (err) {
  console.error(err);
  alert(err instanceof Error ? err.message : 'Upload error');
 } finally {
  setUploading(false);
 }
 };

 const handleRemoveBanner = async (bannerIndex: number) => {
  if (!storeData) return;

  const bannerUrls = getStoreBannerUrls(storeData.branding).filter((_, index) => index !== bannerIndex);
  const newBranding = { ...storeData.branding, bannerUrls, bannerUrl: bannerUrls[0] || '' };
  setUploading(true);
  try {
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${storeData._id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` },
    body: JSON.stringify({ name: storeData.name, slug: storeData.slug, category: storeData.category, branding: newBranding })
   });
   if (!res.ok) {
    const data = await res.json();
    throw new Error(data.message || 'Failed to remove banner');
   }
   setStoreData({ ...storeData, branding: newBranding });
   setSuccessMsg('Banner removed successfully!');
   setTimeout(() => setSuccessMsg(''), 3000);
   window.dispatchEvent(new CustomEvent('storeUpdated'));
  } catch (err) {
   console.error(err);
   alert(err instanceof Error ? err.message : 'Failed to remove banner');
  } finally {
   setUploading(false);
  }
 };

 const isFreePlan = Boolean(storeData && (!storeData.plan?.planId || (storeData.plan?.planId as any)?.name === 'Free' || typeof storeData.plan?.planId === 'string'));
 const storeBannerUrls = storeData ? getStoreBannerUrls(storeData.branding) : [];

 return (
 <>
  <AdminToast message={successMsg} visible={!!successMsg} />
  <div className="space-y-6">
  
  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-2">
  <div>
   <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t('settings')}</h2>
   <p className="text-sm text-gray-600 dark:text-gray-400 /40 mt-0.5">{isKm ? 'គ្រប់គ្រងការកំណត់ហាង និងគណនីរបស់អ្នក' : 'Manage your store and profile settings'}</p>
  </div>
  </div>

  <nav aria-label={t('settings')} className="grid grid-cols-2 gap-2 sm:grid-cols-5">
   {([
    ['profile', User, isKm ? 'គណនី' : 'Profile'],
    ['store', StoreIcon, isKm ? 'ហាង' : 'Store'],
    ['theme', Palette, isKm ? 'រចនាប័ទ្ម' : 'Theme'],
    ['payment', CreditCard, isKm ? 'ការទូទាត់' : 'Payments'],
    ['telegram', Send, 'Telegram'],
   ] as const).map(([key, Icon, label]) => (
    <button key={key} type="button" aria-pressed={activeTab === key}
     onClick={() => { setActiveTab(key); setSuccessMsg(''); }}
     className={`flex min-h-12 items-center justify-center gap-2 border px-2 py-3 text-sm font-semibold transition-colors sm:flex-col xl:flex-row ${key === 'telegram' ? 'col-span-2 sm:col-span-1' : ''} ${activeTab === key
      ? 'border-[#E84C3D] bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300'
      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400 dark:border-white/10 dark:bg-[#121212] dark:text-gray-300'}`}>
     <Icon size={17} aria-hidden />{label}
    </button>
   ))}
  </nav>

  <div className="min-w-0 bg-white dark:bg-[#121212] dark:border dark:border-white/10 p-4 sm:p-6 lg:p-8 shadow-sm">
  {activeTab === 'telegram' && (
   <section className="max-w-3xl space-y-5">
    <header>
     <h3 className="text-lg font-bold">{isKm ? 'ការជូនដំណឹងតាម Telegram' : 'Telegram order alerts'}</h3>
     <p className="mt-1 text-sm leading-6 text-gray-600 dark:text-gray-400">
      {isKm ? 'ទទួលដំណឹងនៅពេលអតិថិជនទូទាត់ប្រាក់រួច និងពេលស្ថានភាពការបញ្ជាទិញផ្លាស់ប្ដូរ។' : 'Get a message when a customer pays or an order changes status.'}
     </p>
    </header>
    {storeData && user ? (
     <TelegramGroup key={storeData._id} storeId={storeData._id} token={user.token} km={isKm} />
    ) : (
     <p>{isKm ? 'សូមរៀបចំហាងរបស់អ្នកជាមុនសិន។' : 'Set up your store first.'}</p>
    )}
   </section>
  )}
  {/* Profile Tab */}
  {activeTab === 'profile' && (
   <form onSubmit={handleProfileSubmit} className="space-y-6">
   <div className="flex items-center gap-3 sm:gap-6">
    <div className="shrink-0">
    <div className="h-16 w-16 sm:h-24 sm:w-24 rounded-none bg-gray-200 dark:bg-gray-800 flex items-center justify-center overflow-hidden border-2 border-none dark:border-gray-700">
     {profileData.profilePic ? (
     <img src={getOptimizedImageUrl(profileData.profilePic, 150)} alt="Profile" className="h-full w-full object-cover" />
     ) : (
     <User className="w-10 h-10 text-gray-600 dark:text-gray-400" />
     )}
    </div>
    </div>
    <div>
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('profile_picture')}</label>
    <div className="flex flex-col space-y-2">
     <div className="flex items-center space-x-4">
     <label className="cursor-pointer bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-[#F4F7FE] dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-none font-medium transition-colors">
      {uploading ? t('uploading') : t('upload_image')}
      <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'profile')} disabled={uploading} />
     </label>
     </div>
     {profileUploaded && (
     <p className="text-xs text-green-600 dark:text-green-400">{t('image_uploaded_profile')}</p>
     )}
    </div>
    </div>
   </div>

   <div>
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('full_name')}</label>
    <input
    type="text"
    required
    value={profileData.name}
    onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#080808] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#E84C3D] outline-none"
    />
   </div>

   <div>
    <label className="block text-sm mb-3">
      {isKm ? 'ពាក្យសម្ងាត់បច្ចុប្បន្ន (សម្រាប់ការផ្លាស់ប្តូរពាក្យសម្ងាត់)' : 'Current password (for password changes)'}
      <input type="password" autoComplete="current-password" required={!!profileData.password}
        className="block w-full mt-2 p-3 border bg-transparent" value={profileData.currentPassword}
        onChange={e=>setProfileData({...profileData,currentPassword:e.target.value})} />
    </label>
    <label className="block text-sm font-medium mb-2">{t('new_password')} (12+)</label>
    <input
    type="password"
    placeholder={t('leave_blank')}
    value={profileData.password}
    onChange={(e) => setProfileData({ ...profileData, password: e.target.value })}
    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#080808] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#E84C3D] outline-none"
    />
   </div>

   <div className="pt-4 border-t border-none border-none flex items-center space-x-4">
    <button
    type="submit"
    disabled={loading || uploading}
    className="bg-[#E84C3D] text-white px-6 py-3 rounded-none font-semibold hover:bg-red-600 transition-colors shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none disabled:opacity-50"
    >
    {loading ? t('saving') : t('save_profile')}
    </button>
   </div>
   </form>
  )}

  {/* Store Tab */}
  {activeTab === 'store' && (
   storeData ? (
   <form onSubmit={handleStoreSubmit} className="space-y-6">
    <div>
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('store_name')}</label>
    <input
     type="text"
     required
     value={storeData.name}
     onChange={(e) => {
     const newName = e.target.value;
     const newSlug = newName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
     setStoreData({ ...storeData, name: newName, slug: newSlug });
     }}
     className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#080808] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#E84C3D] outline-none"
    />
    </div>

    <div>
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('store_full_url')}</label>
    <div className="flex">
     <input
     type="text"
     readOnly
     value={getStoreUrl()}
     className="flex-1 px-4 py-3 border border-r-0 rounded-none "
     />
     <button 
     type="button" 
     onClick={handleCopyUrl}
     className="inline-flex items-center px-4 rounded-none "
     >
     {copied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
     </button>
    </div>
    <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">{t('url_warning')}</p>
    </div>

    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
     {isKm ? 'ឈ្មោះដែនផ្ទាល់ខ្លួន (Custom Domain)' : 'Custom Domain'}
     </label>
     <div className="p-4 border border-none border-none rounded-none bg-[#F4F7FE] dark:bg-[#080808]">
     {storeData.customDomain ? (
      <div>
      <p className="text-sm text-gray-900 dark:text-white font-medium">
       {isKm ? 'ហាងរបស់អ្នកត្រូវបានភ្ជាប់ទៅកាន់៖' : 'Your store is connected to:'}
      </p>
      <a href={`http://${storeData.customDomain}`} target="_blank" rel="noreferrer" className="text-blue-600 dark:text-blue-400 font-bold hover:underline">
       {storeData.customDomain}
      </a>
      </div>
     ) : (
      <div>
      <p className="text-sm text-gray-600 dark:text-gray-400">
       {isKm 
       ? <span>តើអ្នកចង់បានឈ្មោះវិបសាយផ្ទាល់ខ្លួនឬទេ (ឧទាហរណ៍៖ <strong>www.yourbrand.com</strong>)?</span>
       : <span>Want your own custom website URL (e.g., <strong>www.yourbrand.com</strong>)?</span>
       }
      </p>
      <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
       {isKm 
       ? 'សូមទំនាក់ទំនងអ្នកគ្រប់គ្រងប្រព័ន្ធដើម្បីទិញ និងភ្ជាប់ឈ្មោះដែនផ្ទាល់ខ្លួនទៅកាន់ហាងរបស់អ្នក!'
       : 'Contact the platform administrator to purchase and connect a custom domain to your store!'}
      </p>
      </div>
     )}
     </div>
    </div>

    <div>
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('store_category')}</label>
    <select 
     value={storeData.category || 'General Retail'} 
     onChange={(e) => setStoreData({ ...storeData, category: e.target.value })} 
     className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-none bg-[#F4F7FE] dark:bg-[#080808] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#E84C3D] outline-none"
    >
     <option value="Clothing">{t('cat_clothing')}</option>
     <option value="Food & Beverage">{t('cat_food')}</option>
     <option value="Electronics">{t('cat_electronics')}</option>
     <option value="Supplements">{t('cat_supplements')}</option>
     <option value="General Retail">{t('cat_general')}</option>
     <option value="Other">{t('cat_other')}</option>
    </select>
    <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">{t('category_warning')}</p>
    </div>

    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('store_phone')}</label>
     <input
     type="text"
     value={storeData.contact?.phone || ''}
     onChange={(e) => setStoreData({ ...storeData, contact: { ...storeData.contact, phone: e.target.value } })}
     className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none focus:ring-2 focus:ring-[#E84C3D] bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors"
     placeholder={t('eg_phone')}
     />
    </div>

    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('telegram_username')}</label>
     <input
     type="text"
     value={storeData.contact?.telegramUsername || ''}
     onChange={(e) => setStoreData({ ...storeData, contact: { ...storeData.contact, telegramUsername: e.target.value } })}
     className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none focus:ring-2 focus:ring-[#E84C3D] bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors"
     placeholder={t('eg_telegram_username')}
     />
     <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t('telegram_username_help')}</p>
    </div>

    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('store_address')}</label>
     <textarea
     value={storeData.contact?.address || ''}
     onChange={(e) => setStoreData({ ...storeData, contact: { ...storeData.contact, address: e.target.value } })}
     className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none focus:ring-2 focus:ring-[#E84C3D] bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors h-24"
     placeholder={t('address_placeholder')}
     />
    </div>

    <div className="pt-6 border-t border-none border-none space-y-6">
    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{t('delivery_settings')}</h3>
    
    <div className="space-y-4">
     <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
      {t('standard_delivery_fee') || 'Standard Delivery Fee ($)'}
     </label>
     <input
      type="number"
      min="0"
      step="0.01"
      value={storeData.deliverySettings?.standardDeliveryFee ?? ''}
      onChange={(e) => setStoreData({ 
      ...storeData, 
      deliverySettings: { ...storeData.deliverySettings, standardDeliveryFee: Number(e.target.value) } 
      })}
      className="w-full max-w-xs px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none focus:ring-2 focus:ring-[#E84C3D] bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors"
      placeholder="e.g. 1.50"
     />
     </div>

     <div className="flex items-center gap-3 mt-6">
     <input 
      type="checkbox" 
      id="freeDelivery" 
      checked={storeData.deliverySettings?.isFreeDeliveryEnabled || false}
      onChange={(e) => setStoreData({ 
      ...storeData, 
      deliverySettings: { ...storeData.deliverySettings, isFreeDeliveryEnabled: e.target.checked } 
      })}
      className="w-5 h-5 text-[#E84C3D] rounded-none focus:ring-[#E84C3D]"
     />
     <label htmlFor="freeDelivery" className="text-sm font-medium text-gray-900 dark:text-white">
      {t('enable_free_delivery')}
     </label>
     </div>
     
     {storeData.deliverySettings?.isFreeDeliveryEnabled && (
     <div className="pl-8">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
      {t('min_purchase_free_delivery')}
      </label>
      <input
      type="number"
      min="0"
      step="0.01"
      value={storeData.deliverySettings?.freeDeliveryThreshold || ''}
      onChange={(e) => setStoreData({ 
       ...storeData, 
       deliverySettings: { ...storeData.deliverySettings, freeDeliveryThreshold: Number(e.target.value) } 
      })}
      className="w-full max-w-xs px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-none focus:ring-2 focus:ring-[#E84C3D] bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors"
      placeholder={t('eg_50')}
      />
     </div>
     )}
    </div>
    </div>



    <div className="pt-4 border-t border-none border-none flex items-center space-x-4">
    <button
     type="submit"
     disabled={loading || uploading}
     className="bg-[#E84C3D] text-white px-6 py-3 rounded-none font-semibold hover:bg-red-600 transition-colors shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none disabled:opacity-50"
    >
     {loading ? t('saving') : t('save_store')}
    </button>
    </div>
   </form>
   ) : (
   <p className="text-gray-600 dark:text-gray-400 py-8 text-center">{t('setup_store_first')}</p>
   )
  )}

  {/* Theme Tab */}
  {activeTab === 'theme' && (
   storeData ? (
   <form onSubmit={handleStoreSubmit} className="space-y-6">
    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6">
    {isKm ? 'ការរចនា Theme និងរូបភាព' : 'Theme & Branding'}
    </h3>
    
    <div className="flex flex-col sm:flex-row gap-8">
    {/* Logo Section */}
    <div className="flex-1 space-y-4">
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('store_logo')}</label>
     <div className="flex items-center space-x-6 bg-[#F4F7FE] dark:bg-[#080808] p-6 rounded-none border-none">
     <div className="shrink-0">
      <div className="h-20 w-20 rounded-none bg-white dark:bg-gray-800 flex items-center justify-center overflow-hidden border-none shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none">
      {storeData.branding?.logoUrl ? (
       <img src={getOptimizedImageUrl(storeData.branding.logoUrl, 150)} alt="Store Logo" className="h-full w-full object-cover" />
      ) : (
       <StoreIcon className="w-8 h-8 text-gray-600 dark:text-gray-400" />
      )}
      </div>
     </div>
     <div className="flex flex-col space-y-2">
      <label className="cursor-pointer bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-[#F4F7FE] dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-none text-sm font-medium transition-colors shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none w-fit">
      {uploading ? t('uploading') : t('upload_logo')}
      <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'storeLogo')} disabled={uploading} />
      </label>
      {logoUploaded && (
      <p className="text-xs text-green-600 dark:text-green-400">{t('image_uploaded_store')}</p>
      )}
     </div>
     </div>
    </div>

    {/* Banner Section */}
    <div className="flex-1 space-y-4">
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('store_banner')}</label>
     <div className="bg-[#F4F7FE] dark:bg-[#080808] p-6 rounded-none border-none space-y-4">
     <p className="text-xs text-gray-600 dark:text-gray-400">
      {isKm ? 'អាចបង្ហោះបដាបានរហូតដល់ ៣ ហើយវានឹងប្តូរដោយស្វ័យប្រវត្តិ។' : 'Upload up to 3 banners. They will rotate automatically.'}
     </p>
     <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {[0, 1, 2].map((bannerIndex) => {
       const bannerUrl = storeBannerUrls[bannerIndex];
       const bannerUploadDisabled = uploading || (!bannerUrl && bannerIndex !== storeBannerUrls.length);
       return (
        <div key={bannerIndex} className="space-y-2">
         <div className="relative h-20 w-full rounded-none bg-white dark:bg-gray-800 overflow-hidden border border-gray-200 dark:border-gray-700">
          {bannerUrl ? (
           <img src={getOptimizedImageUrl(bannerUrl, 800)} alt={`Store Banner ${bannerIndex + 1}`} className="h-full w-full object-cover" />
          ) : (
           <div className="h-full flex items-center justify-center text-xs text-gray-400">
            {isKm ? `បដា ${bannerIndex + 1}` : `Banner ${bannerIndex + 1}`}
           </div>
          )}
          {bannerUrl && (
           <button
            type="button"
            onClick={() => handleRemoveBanner(bannerIndex)}
            disabled={uploading}
            aria-label={isKm ? `លុបបដា ${bannerIndex + 1}` : `Remove banner ${bannerIndex + 1}`}
            className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center bg-black/70 text-white disabled:opacity-50"
           >
            <X size={14} />
           </button>
          )}
         </div>
         <label className={`bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-[#F4F7FE] dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 px-3 py-2 rounded-none text-xs font-medium transition-colors shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none block w-fit ${bannerUploadDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
          {uploading ? t('uploading') : bannerUrl ? (isKm ? 'ផ្លាស់ប្តូរ' : 'Replace') : t('upload_banner')}
          <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'banner', bannerIndex)} disabled={bannerUploadDisabled} />
         </label>
        </div>
       );
      })}
     </div>
     </div>
    </div>
    </div>
    
    <div className="pt-6 border-t border-none border-none">
    <div className="bg-[#F4F7FE] dark:bg-[#080808] border border-none border-none rounded-none p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-[0_18px_40px_rgba(112,144,176,0.12)] dark:shadow-none">
     <div>
     <h4 className="font-bold text-gray-900 dark:text-white text-lg">{t('theme_customizer_title')}</h4>
     <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{t('theme_customizer_desc')}</p>
     </div>
     <Link href="/admin/settings/theme" className="w-full sm:w-auto text-center px-6 py-2.5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-sm font-bold rounded-none hover:bg-gray-800 dark:hover:bg-gray-200 transition-all whitespace-nowrap shadow-md">
     {t('customize_theme_btn')}
     </Link>
    </div>
    </div>
    
    <div className="pt-6 border-t border-none border-none flex justify-end">
    <button
     type="submit"
     disabled={loading || uploading}
     className="bg-[#E84C3D] text-white px-6 py-2.5 rounded-none font-medium hover:bg-red-600 transition-all shadow-sm shadow-red-500/20 disabled:opacity-50 flex items-center gap-2"
    >
     {loading ? (
     <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-none animate-spin" />
     ) : (
     <Save size={20} />
     )}
     {t('save_store')}
    </button>
    </div>
   </form>
   ) : (
   <p className="text-gray-600 dark:text-gray-400 py-8 text-center">{t('setup_store_first')}</p>
   )
  )}

  {/* Payment Settings Tab */}
  {activeTab === 'payment' && (
   storeData ? (
   <form onSubmit={handleStoreSubmit} className="space-y-6">
    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6">{isKm ? 'ការទូទាត់' : 'Payments'}</h3>
    
    <div className="bg-[#F4F7FE] dark:bg-[#080808] p-6 rounded-none border-none space-y-6">
    {isFreePlan && (
     <div className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200 p-4 rounded-none text-sm border border-yellow-200 dark:border-yellow-800/50 flex items-start gap-3">
     <span className="text-xl">⚠️</span>
     <div>
      <p className="font-semibold">{t('upgrade_required')}</p>
      <p className="mt-1">{t('upgrade_desc')}</p>
     </div>
     </div>
    )}

    <div>
     <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
      <label htmlFor="cutluy-payment-link" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
       {isKm ? 'តំណទូទាត់ ABA PayWay' : 'ABA PayWay payment link'}
      </label>
      {storeData.paymentSettings?.hasCutluyApiKey ? (
       <span className="px-2.5 py-0.5 text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
        {isKm ? 'បានភ្ជាប់រួចរាល់' : 'Active & Connected'}
       </span>
      ) : storeData.paymentSettings?.cutluyPaymentLink ? (
       <span className="px-2.5 py-0.5 text-xs font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
        {isKm ? 'កំពុងរង់ចាំ Amatak ភ្ជាប់' : 'Pending Amatak Activation'}
       </span>
      ) : null}
     </div>
     <input
      id="cutluy-payment-link"
      type="url"
      value={storeData.paymentSettings?.cutluyPaymentLink || ''}
      onChange={(e) => setStoreData({ ...storeData, paymentSettings: { ...storeData.paymentSettings, cutluyPaymentLink: e.target.value } })}
      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-none bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#E84C3D] outline-none disabled:opacity-50 disabled:cursor-not-allowed"
      placeholder="https://link.payway.com.kh/…"
      maxLength={2048}
      disabled={isFreePlan}
     />
     <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
      {isKm
       ? 'គ្រាន់តែបិទភ្ជាប់តំណ ABA PayWay របស់ហាងអ្នកនៅទីនេះ ហើយរក្សាទុក — ក្រុមការងារ Amatak នឹងភ្ជាប់ប្រព័ន្ធទូទាត់ជូនអ្នក។'
       : 'Simply paste your shop’s ABA PayWay link here and save — Amatak admin will connect your store payment for you.'}
     </p>
    </div>

    <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('currency')}</label>
     <select
     value={storeData.paymentSettings?.currency || 'USD'}
     onChange={(e) => setStoreData({ ...storeData, paymentSettings: { ...storeData.paymentSettings, currency: e.target.value } })}
     className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-none bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#E84C3D] outline-none disabled:opacity-50 disabled:cursor-not-allowed"
     disabled={isFreePlan}
     >
     <option value="USD">{t('usd_label')}</option>
     <option value="KHR">{t('khr_label')}</option>
     </select>
     <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
      {isKm ? 'អតិថិជនអាចបង់ប្រាក់តាម ABA ឬស្កេន KHQR។ ការទូទាត់ប្រើប្រាក់ដុល្លារអាមេរិក (USD)។' : 'Customers can pay with ABA or scan KHQR. Payments are processed in USD.'}
     </p>
    </div>
    </div>

    <div className="flex justify-end pt-6">
    <button
     type="submit"
     disabled={loading}
     className="bg-[#E84C3D] text-white px-6 py-2.5 rounded-none font-medium hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#E84C3D] transition-all shadow-sm shadow-red-500/20 disabled:opacity-50 flex items-center gap-2"
    >
     {loading ? (
     <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-none animate-spin" />
     ) : (
     <Save size={20} />
     )}
     {t('save_changes')}
    </button>
    </div>
   </form>
   ) : (
   <p className="text-gray-600 dark:text-gray-400">Loading payment settings...</p>
   )
  )}
  </div>
 </div>
 </>
 );
}
