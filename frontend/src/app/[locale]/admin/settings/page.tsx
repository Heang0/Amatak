'use client';
import { MerchantPanel } from '@/components/dashboard/MerchantPanels';
import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { passwordError, passwordHint } from '@/lib/passwordPolicy';
import { socialUrl, storeSocials } from '@/lib/storeSocials';

import TelegramIcon from '@/components/ui/TelegramIcon';
import TelegramGroup from './TelegramGroup';
import { QRCodeSVG } from 'qrcode.react';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useRouter } from '@/navigation';
import { useBaseDomain, storeUrl as buildStoreUrl } from '@/lib/hooks/useBaseDomain';
import { slugFromName } from '@/components/dashboard/StoreUrlField';
import { getMyStore } from '@/lib/cache/adminCache';
import { User, Store as StoreIcon, Palette, CreditCard, Copy, Check, Save, X, ScrollText } from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import { getStoreBannerUrls } from '@/lib/storeBanners';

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
 facebookUrl?: string;
 tiktokUrl?: string;
 };
}

type StagedImage = {
 file: File;
 previewUrl: string;
};

function AdminToast({ message, visible }: { message: string; visible: boolean }) {
 return (
 <div
  className={`fixed top-4 left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-max md:max-w-sm z-[200] flex items-center gap-2 bg-gray-900 dark:bg-white text-white px-5 py-3 rounded-xl shadow-sm dark:shadow-none text-sm font-medium transition-all duration-300 ${ visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none' }`}
 >
  <Check size={16} strokeWidth={2.5} className="shrink-0" />
  <span className="truncate">{message}</span>
 </div>
 );
}

export default function AdminSettings() {
 const user = useAuthStore((state) => state.user);
 const router = useRouter();
 const setUser = useAuthStore((state) => state.setUser);
 const baseDomain = useBaseDomain();
 const t = useTranslations('AdminSettings');
 const locale = useLocale();
 const isKm = locale === 'km';
 
 const [activeTab, setActiveTab] = useState<'profile' | 'store' | 'theme' | 'payment' | 'telegram' | 'audit'>('profile');
 const [auditSection, setAuditSection] = useState<'all' | 'sessions' | 'stock'>('all');
 const [auditDays, setAuditDays] = useState<'all' | 'today' | '7' | '30'>('all');
 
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
 const [draftName, setDraftName] = useState('');
 const [preview, setPreview] = useState<{base: string; slug: string} | null>(null);
 const storeId = storeData?._id;
 const draftBase = slugFromName(draftName);
 const changingUrl = !!storeData && !!draftBase && draftBase !== slugFromName(storeData.name);
 const previewSlug = changingUrl && preview?.base === draftBase ? preview.slug : '';

 useEffect(() => {
  if (!changingUrl || !storeId || !user?.token) return;
  const controller = new AbortController();
  const timer = setTimeout(async () => {
   try {
    const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    const query = new URLSearchParams({ slug: draftBase, storeId });
    const response = await fetch(api + '/api/stores/slug/availability?' + query, {
     signal: controller.signal, cache: 'no-store', headers: { Authorization: 'Bearer ' + user.token },
    });
    if (!response.ok) throw new Error();
    const result = await response.json();
    if (!controller.signal.aborted) setPreview({base: draftBase, slug: result.slug});
   } catch {
    if (!controller.signal.aborted) setPreview({base: draftBase, slug: ''});
   }
  }, 300);
  return () => { clearTimeout(timer); controller.abort(); };
 }, [changingUrl, draftBase, storeId, user?.token]);

 const [storeLoading, setStoreLoading] = useState(true);
 
 const [loading, setLoading] = useState(false);
 const [successMsg, setSuccessMsg] = useState('');
 const [copied, setCopied] = useState(false);
 
 const [profileUploaded, setProfileUploaded] = useState(false);
 const [logoUploaded, setLogoUploaded] = useState(false);
 const [pendingProfileImage, setPendingProfileImage] = useState<StagedImage | null>(null);
 const [pendingStoreLogo, setPendingStoreLogo] = useState<StagedImage | null>(null);
 const [pendingBannerImages, setPendingBannerImages] = useState<Record<number, StagedImage | null>>({});
 const previewUrls = useRef(new Set<string>());

 useEffect(() => () => {
  previewUrls.current.forEach(url => URL.revokeObjectURL(url));
  previewUrls.current.clear();
 }, []);

 const stageImage = (file: File): StagedImage => {
  const previewUrl = URL.createObjectURL(file);
  previewUrls.current.add(previewUrl);
  return { file, previewUrl };
 };

 const discardPreview = (image: StagedImage | null) => {
  if (!image) return;
  URL.revokeObjectURL(image.previewUrl);
  previewUrls.current.delete(image.previewUrl);
 };

 const uploadImage = async (file: File, type: 'profile' | 'storeLogo' | 'banner') => {
  const uploadData = new FormData();
  uploadData.append('image', file);
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/upload?type=${type}`, {
   method: 'POST',
   headers: { Authorization: `Bearer ${user?.token}` },
   body: uploadData,
  });
  const data = await res.json() as { url?: unknown; message?: string };
  if (!res.ok || typeof data.url !== 'string') {
   throw new Error(data.message || 'Image upload failed');
  }
  return data.url;
 };


  const getStoreUrl = () => storeData ? buildStoreUrl(baseDomain, storeData.slug) : '';

  const handleCopyUrl = () => {
    if (!storeData) return;
    const url = getStoreUrl();
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadStoreQr = () => {
    const svg = document.querySelector<SVGSVGElement>('#store-url-qr svg');
    if (!svg) return;
    const source = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 640;
      const context = canvas.getContext('2d');
      if (!context) return;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `${storeData?.slug || 'store'}-qr.png`;
      link.click();
    };
    image.src = objectUrl;
  };

 useEffect(() => {
 const fetchStore = async () => {
  if (!user?.token || !user?._id) {
   setStoreLoading(false);
   return;
  }
  setStoreLoading(true);
  try {
   const myStore = await getMyStore(user.token, user._id);
   if (myStore) {
    setStoreData(myStore);
    setDraftName(myStore.name);
   } else {
    setStoreData(null);
   }
  } catch (err) {
   console.error('Error fetching store', err);
   setStoreData(null);
  } finally {
   setStoreLoading(false);
  }
 };
 if (user?.token) fetchStore();
 }, [user]);

 const handleProfileSubmit = async (e: React.FormEvent) => {
 e.preventDefault();
 const issue = profileData.password && passwordError(profileData.password, isKm);
 if (issue) { alert(issue); return; }
 setLoading(true);
 setSuccessMsg('');
 try {
  const profilePic = pendingProfileImage
   ? await uploadImage(pendingProfileImage.file, 'profile')
   : profileData.profilePic;
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/profile`, {
  method: 'PUT',
  headers: {
   'Content-Type': 'application/json',
   Authorization: `Bearer ${user?.token}`
  },
  body: JSON.stringify({ ...profileData, profilePic })
  });
  const data = await res.json();
  if (res.ok) {
  setSuccessMsg(t('profile_success'));
  if (profileData.password) {
    useAuthStore.getState().logout();
    return;
  }
  setUser({ ...user, ...data, token: user?.token } as any);
  setProfileData(prev => ({ ...prev, profilePic: data.profilePic || profilePic }));
  discardPreview(pendingProfileImage);
  setPendingProfileImage(null);
  setProfileUploaded(false);
  setTimeout(() => setSuccessMsg(''), 3000);
  } else {
  throw new Error(data.message || 'Failed to update profile');
  }
 } catch (err) {
  console.error(err);
  alert(err instanceof Error ? err.message : 'Failed to update profile');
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
  const payment = activeTab === 'payment';
  let branding = storeData.branding;
  if (activeTab === 'theme' && (pendingStoreLogo || Object.keys(pendingBannerImages).length > 0)) {
    const logoUrl = pendingStoreLogo
     ? await uploadImage(pendingStoreLogo.file, 'storeLogo')
     : branding.logoUrl;
    const currentBanners = getStoreBannerUrls(branding);
    const bannerUrls = await Promise.all([0, 1, 2].map(async index => {
     if (!Object.prototype.hasOwnProperty.call(pendingBannerImages, index)) return currentBanners[index] || '';
     const pendingImage = pendingBannerImages[index];
     return pendingImage ? uploadImage(pendingImage.file, 'banner') : '';
    }));
    branding = {
     ...branding,
     ...(logoUrl !== undefined ? { logoUrl } : {}),
     bannerUrls: bannerUrls.filter(Boolean),
     bannerUrl: bannerUrls.find(Boolean) || '',
    };
  }
  const body = payment ? {
    cutluyPaymentLink: storeData.paymentSettings?.cutluyPaymentLink || '',
    currency: storeData.paymentSettings?.currency || 'USD',
  } : activeTab === 'theme' ? { branding } : {
    ...(activeTab === 'store' && draftName.trim() !== storeData.name ? { name: draftName.trim() } : {}),
    category: storeData.category || 'General Retail',
    contact: storeData.contact,
    deliverySettings: storeData.deliverySettings,
  };
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const res = await fetch(base + '/api/stores/' + storeData._id + (payment ? '/payment-settings' : ''), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + user?.token },
    body: JSON.stringify(body),
  });
  const updated = await res.json();
  if (!res.ok) throw new Error(updated.message || 'Failed to update settings');
  if (payment) {
    setStoreData(prev => prev ? { ...prev, paymentSettings: updated.paymentSettings } : prev);
  }
  if (activeTab === 'theme') {
    setStoreData(prev => prev ? { ...prev, branding: updated.branding || branding } : prev);
    discardPreview(pendingStoreLogo);
    setPendingStoreLogo(null);
    Object.values(pendingBannerImages).forEach(discardPreview);
    setPendingBannerImages({});
    setLogoUploaded(false);
  }
  if (activeTab === 'store') {
    setStoreData(prev => prev ? { ...prev, name: updated.name, slug: updated.slug } : prev);
    setDraftName(updated.name);
    setPreview(null);
    setCopied(false);
  }
  setSuccessMsg(t('store_success'));
  window.dispatchEvent(new CustomEvent('storeUpdated'));
  setTimeout(() => setSuccessMsg(''), 3000);
 } catch (err) {
  console.error(err);
  alert(err instanceof Error ? err.message : 'Failed to update store settings');
 } finally {
  setLoading(false);
 }
 };

 const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'profile' | 'storeLogo' | 'banner', bannerIndex?: number) => {
  const file = e.target.files?.[0];
  if (!file) return;
  e.currentTarget.value = '';
  const staged = stageImage(file);
  if (type === 'profile') {
   discardPreview(pendingProfileImage);
   setPendingProfileImage(staged);
   setProfileUploaded(true);
  } else if (type === 'storeLogo') {
   discardPreview(pendingStoreLogo);
   setPendingStoreLogo(staged);
   setLogoUploaded(true);
  } else if (bannerIndex !== undefined) {
   discardPreview(pendingBannerImages[bannerIndex] || null);
   setPendingBannerImages({ ...pendingBannerImages, [bannerIndex]: staged });
  }
 };

 const handleRemoveBanner = (bannerIndex: number) => {
  if (!storeData) return;
  const savedBanners = getStoreBannerUrls(storeData.branding);
  const pending = pendingBannerImages[bannerIndex];
  if (!savedBanners[bannerIndex] && pending) {
   discardPreview(pending);
   const next = { ...pendingBannerImages };
   delete next[bannerIndex];
   setPendingBannerImages(next);
   return;
  }
  discardPreview(pending || null);
  setPendingBannerImages({ ...pendingBannerImages, [bannerIndex]: null });
 };

 const isFreePlan = Boolean(storeData && (!storeData.plan?.planId || (storeData.plan?.planId as any)?.name === 'Free' || typeof storeData.plan?.planId === 'string'));
 const storeBannerUrls = storeData ? getStoreBannerUrls(storeData.branding) : [];

 return (
 <>
  <AdminToast message={successMsg} visible={!!successMsg} />
  <div className="space-y-2">
  
  <div className="flex flex-col md:flex-row md:items-start justify-between">
  <div>
   <AdminPageTitle>{t('settings')}</AdminPageTitle>
   <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{isKm ? 'គ្រប់គ្រងការកំណត់ហាង និងគណនីរបស់អ្នក' : 'Manage your store and profile settings'}</p>
  </div>
  </div>

  <nav aria-label={t('settings')} className="grid grid-cols-3 gap-1 sm:grid-cols-6">
   {([
    ['profile', User, isKm ? 'គណនី' : 'Profile'],
    ['store', StoreIcon, isKm ? 'ហាង' : 'Store'],
    ['theme', Palette, isKm ? 'រចនាប័ទ្ម' : 'Theme'],
    ['payment', CreditCard, isKm ? 'ការទូទាត់' : 'Payments'],
    ['telegram', TelegramIcon, 'Telegram'],
    ['audit', ScrollText, isKm ? 'កំណត់ហេតុ' : 'Audit log'],
   ] as const).map(([key, Icon, label]) => (
    <button key={key} type="button" aria-pressed={activeTab === key}
     onClick={() => { setActiveTab(key); setSuccessMsg(''); }}
     className={`rounded-xl flex min-h-12 items-center justify-center gap-2 border px-2 py-3 text-sm font-semibold transition-colors sm:flex-col xl:flex-row ${activeTab === key
      ? 'border-[#F97316] bg-[#F97316]/10 text-[#F97316] dark:bg-[#F97316]/10 dark:text-[#F97316]'
      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400 dark:border-white/10 dark:bg-[#121212] dark:text-gray-300'}`}>
     <Icon size={17} aria-hidden />{label}
    </button>
   ))}
  </nav>
  {activeTab === 'audit' ? (
   <div key="audit-tab" className="grid min-h-64 gap-4">
    <div className="rounded-xl flex flex-col gap-3 border border-gray-200 bg-white p-3 dark:border-white/10 dark:bg-[#121212] sm:flex-row">
     <label className="flex flex-1 items-center gap-2 text-sm font-semibold">
      <span className="shrink-0">{isKm ? 'ប្រភេទកំណត់ហេតុ' : 'Audit type'}</span>
      <select value={auditSection} onChange={(e) => setAuditSection(e.target.value as 'all' | 'sessions' | 'stock')}
       className="min-w-0 flex-1 border border-gray-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-[#080808]">
       <option value="all">{isKm ? 'ទាំងអស់' : 'All'}</option>
       <option value="sessions">{isKm ? 'សកម្មភាពចូលគណនី' : 'Account sessions'}</option>
       <option value="stock">{isKm ? 'ប្រវត្តិកែប្រែស្តុក' : 'Stock adjustments'}</option>
      </select>
     </label>
     <label className="flex flex-1 items-center gap-2 text-sm font-semibold">
      <span className="shrink-0">{isKm ? 'រយៈពេល' : 'Period'}</span>
      <select value={auditDays} onChange={(e) => setAuditDays(e.target.value as 'all' | 'today' | '7' | '30')}
       className="min-w-0 flex-1 border border-gray-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-[#080808]">
       <option value="all">{isKm ? 'ទាំងអស់' : 'All time'}</option>
       <option value="today">{isKm ? 'ថ្ងៃនេះ' : 'Today'}</option>
       <option value="7">{isKm ? '៧ ថ្ងៃចុងក្រោយ' : 'Last 7 days'}</option>
       <option value="30">{isKm ? '៣០ ថ្ងៃចុងក្រោយ' : 'Last 30 days'}</option>
      </select>
     </label>
    </div>
    {(auditSection === 'all' || auditSection === 'sessions') && <MerchantPanel kind="sessions" dayFilter={auditDays} />}
    {(auditSection === 'all' || auditSection === 'stock') && <MerchantPanel kind="stock" dayFilter={auditDays} />}
   </div>
  ) : (
  <div className="rounded-xl min-w-0 bg-white dark:bg-[#121212] dark:border dark:border-white/10 p-4 sm:p-6 lg:p-8 shadow-sm">
  <section hidden={activeTab !== 'telegram'} className="w-full min-w-0 max-w-3xl space-y-5 [overflow-wrap:anywhere]">
    <header>
     <h3 className="text-lg font-bold">{isKm ? 'ការជូនដំណឹងតាម Telegram' : 'Telegram order alerts'}</h3>
     <p className="mt-1 text-sm leading-6 text-gray-600 dark:text-gray-400">
      {isKm ? 'ទទួលដំណឹងនៅពេលអតិថិជនទូទាត់ប្រាក់រួច និងពេលស្ថានភាពការបញ្ជាទិញផ្លាស់ប្ដូរ។' : 'Get a message when a customer pays or an order changes status.'}
     </p>
    </header>
    {storeData && user ? (
     <TelegramGroup active={activeTab === 'telegram'} key={storeData._id} storeId={storeData._id} token={user.token} km={isKm} />
    ) : (
     <p>{isKm ? 'សូមរៀបចំហាងរបស់អ្នកជាមុនសិន។' : 'Set up your store first.'}</p>
    )}
  </section>
  {/* Profile Tab */}
  {activeTab === 'profile' && (
   <form onSubmit={handleProfileSubmit} className="space-y-6">
   <div className="flex items-center gap-3 sm:gap-6">
    <div className="shrink-0">
    <div className="h-16 w-16 sm:h-24 sm:w-24 rounded-xl bg-gray-200 dark:bg-gray-800 flex items-center justify-center overflow-hidden border-2 border-none dark:border-gray-700">
     {pendingProfileImage ? (
     <img src={pendingProfileImage.previewUrl} alt="Profile preview" className="h-full w-full object-cover" />
     ) : profileData.profilePic ? (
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
     <label className="cursor-pointer bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-xl font-medium transition-colors">
      {t('upload_image')}
      <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'profile')} disabled={loading} />
     </label>
     </div>
     {profileUploaded && (
     <p className="text-xs text-amber-700 dark:text-amber-300">{isKm ? 'រូបភាពមើលជាមុន—ចុចរក្សាទុកដើម្បីអនុវត្ត' : 'Preview only — click Save to apply'}</p>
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
    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-[#080808] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none"
    />
   </div>

   <div>
    <label className="block text-sm mb-3">
      {isKm ? 'ពាក្យសម្ងាត់បច្ចុប្បន្ន (សម្រាប់ការផ្លាស់ប្តូរពាក្យសម្ងាត់)' : 'Current password (for password changes)'}
      <input type="password" autoComplete="current-password" required={!!profileData.password}
        className="block w-full mt-2 p-3 border bg-transparent" value={profileData.currentPassword}
        onChange={e=>setProfileData({...profileData,currentPassword:e.target.value})} />
    </label>
    <label className="block text-sm font-medium mb-2">{t('new_password')}</label>
    <p className="mb-2 text-sm">{passwordHint(isKm)}</p>
    <input
    type="password"
    placeholder={t('leave_blank')}
    value={profileData.password}
    onChange={(e) => setProfileData({ ...profileData, password: e.target.value })}
    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-[#080808] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none"
    />
   </div>

   <div className="pt-4 border-t border-none border-none flex items-center space-x-4">
    <button
    type="submit"
    disabled={loading}
    className="bg-[#F97316] text-white px-6 py-3 rounded-xl font-semibold hover:bg-orange-600 transition-colors shadow-sm dark:shadow-none disabled:opacity-50"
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
    <label htmlFor="store-name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('store_name')}</label>
    <input id="store-name" type="text" required maxLength={120} pattern=".*\S.*" value={draftName} disabled={loading}
     onChange={e => setDraftName(e.target.value)}
     className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 dark:border-gray-700 dark:bg-[#080808] dark:text-white" />
    </div>

    <div>
    <label htmlFor="store-slug" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('store_full_url')}</label>
    <div className="rounded-xl flex min-w-0 items-center border border-gray-300 bg-gray-50 text-gray-900 dark:border-gray-700 dark:bg-[#080808] dark:text-white">
     <output id="store-slug" dir="ltr" className="min-w-0 flex-1 select-all py-3 pl-4 pr-2 break-all text-sm [overflow-wrap:anywhere]" aria-live="polite">{changingUrl ? previewSlug ? buildStoreUrl(baseDomain, previewSlug) :
      preview?.base === draftBase ? (isKm ? 'តំណនឹងត្រូវពិនិត្យពេលរក្សាទុក។' : 'The URL will be checked on save.') :
      (isKm ? 'កំពុងពិនិត្យតំណ…' : 'Checking URL…') : getStoreUrl()}</output>
     <button aria-label={isKm ? 'ចម្លងតំណបច្ចុប្បន្ន' : 'Copy current URL'} type="button" hidden={changingUrl} disabled={changingUrl} onClick={handleCopyUrl}
      className="inline-flex disabled:hidden h-12 w-12 shrink-0 items-center justify-center hover:text-[#F97316] rounded-xl">
      {copied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
     </button>
    </div>
    </div>

    {changingUrl && previewSlug !== storeData.slug && (
     <p className="text-sm text-amber-700 dark:text-amber-300">
      {isKm ? 'ពេលរក្សាទុក តំណនិង QR ចាស់នឹងលែងបើកហាងរបស់អ្នក។ សូមចែករំលែកតំណនិង QR ថ្មី។' :
       'Saving changes your store URL. The old link and QR code will stop opening your store. Share the new ones after saving.'}
     </p>
    )}
    {!changingUrl && getStoreUrl() && (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
     <div id="store-url-qr" className="inline-flex w-fit max-w-full rounded-xl border border-gray-200 bg-white p-2 sm:p-3 dark:border-white/10 dark:bg-white">
      <QRCodeSVG value={getStoreUrl()} size={160} level="H" includeMargin className="h-auto max-w-full" />
     </div>
     <div className="min-w-0 max-w-full">
      <p className="font-medium text-gray-900 dark:text-white">{isKm ? 'QR ហាងរបស់អ្នក' : 'Your store QR code'}</p>
      <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">{isKm ? 'ស្កេនដើម្បីបើកទំព័រហាងរបស់អ្នក។' : 'Scan to open your storefront.'}</p>
      <button type="button" onClick={handleDownloadStoreQr} className="mt-3 min-h-11 w-full bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 sm:w-auto rounded-xl">
       {isKm ? 'ទាញយក QR' : 'Download QR'}
      </button>
     </div>
    </div>
    )}

    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
     {isKm ? 'ឈ្មោះដែនផ្ទាល់ខ្លួន (Custom Domain)' : 'Custom Domain'}
     </label>
     <div className="p-4 border border-none border-none rounded-xl bg-gray-50 dark:bg-[#080808]">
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
     className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-[#080808] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none"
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
     className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-[#F97316] bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors"
     placeholder={t('eg_phone')}
     />
    </div>

    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('telegram_username')}</label>
     <input
     type="text"
     value={storeData.contact?.telegramUsername || ''}
     onChange={(e) => setStoreData({ ...storeData, contact: { ...storeData.contact, telegramUsername: e.target.value } })}
     className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-[#F97316] bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors"
     placeholder={t('eg_telegram_username')}
     />
     <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t('telegram_username_help')}</p>
    </div>

    <fieldset className="min-w-0">
     <legend className="text-sm font-semibold">{isKm ? 'បណ្ដាញសង្គម' : 'Social links'}</legend>
     <p className="mt-1 mb-3 text-xs text-gray-500 dark:text-gray-400">
      {isKm ? 'តំណទាំងនេះនឹងបង្ហាញនៅផ្នែកខាងក្រោមនៃហាង។ ទុកចន្លោះទំនេរដើម្បីលាក់។' : 'These links appear in your store footer. Leave a field blank to hide it.'}
     </p>
     <div className="grid gap-4 md:grid-cols-2">
      {storeSocials.map(({ key, label, domain, example }) => (
       <label key={key} className="min-w-0 text-sm font-medium">
        {label}
        <input type="url" dir="ltr" maxLength={512} placeholder={example}
         value={storeData.contact?.[key] || ''}
         onChange={e => {
          const value = e.currentTarget.value;
          e.currentTarget.setCustomValidity(!value || socialUrl(value, domain) ? '' :
           (isKm ? 'សូមបញ្ចូលតំណត្រឹមត្រូវ ដូចជា ' : 'Enter a profile link such as ') + example);
          setStoreData({ ...storeData, contact: { ...storeData.contact, [key]: value } });
         }}
         className="mt-1 block w-full rounded-xl border border-gray-300 bg-white px-4 py-2 font-normal text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
       </label>
      ))}
     </div>
    </fieldset>

    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('store_address')}</label>
     <textarea
     value={storeData.contact?.address || ''}
     onChange={(e) => setStoreData({ ...storeData, contact: { ...storeData.contact, address: e.target.value } })}
     className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-[#F97316] bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors h-24"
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
      className="w-full max-w-xs px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-[#F97316] bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors"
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
      className="w-5 h-5 text-[#F97316] rounded-xl focus:ring-[#F97316]"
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
      className="w-full max-w-xs px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-[#F97316] bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors"
      placeholder={t('eg_50')}
      />
     </div>
     )}
    </div>
    </div>



    <div className="pt-4 border-t border-none border-none flex items-center space-x-4">
    <button
     type="submit"
     disabled={loading}
     className="bg-[#F97316] text-white px-6 py-3 rounded-xl font-semibold hover:bg-orange-600 transition-colors shadow-sm dark:shadow-none disabled:opacity-50"
    >
     {loading ? t('saving') : t('save_store')}
    </button>
    </div>
   </form>
   ) : (
   <div className="py-8 text-center space-y-4">
    <p className="text-gray-600 dark:text-gray-400">{t('setup_store_first')}</p>
    <Link href="/admin/setup" className="inline-flex items-center justify-center bg-[#F97316] px-5 py-3 text-sm font-bold text-white hover:bg-orange-600">
     {isKm ? 'ដំឡើងហាង' : 'Set up store'}
    </Link>
   </div>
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
     <div className="flex items-center space-x-6 bg-gray-50 dark:bg-[#080808] p-6 rounded-xl border-none">
     <div className="shrink-0">
      <div className="h-20 w-20 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center overflow-hidden border-none shadow-sm dark:shadow-none">
      {pendingStoreLogo || storeData.branding?.logoUrl ? (
       <img src={pendingStoreLogo?.previewUrl || getOptimizedImageUrl(storeData.branding.logoUrl || '', 150)} alt="Store Logo" className="h-full w-full object-cover" />
      ) : (
       <StoreIcon className="w-8 h-8 text-gray-600 dark:text-gray-400" />
      )}
      </div>
     </div>
     <div className="flex flex-col space-y-2">
      <label className="cursor-pointer bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm dark:shadow-none w-fit">
      {t('upload_logo')}
      <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'storeLogo')} disabled={loading} />
      </label>
      {logoUploaded && (
      <p className="text-xs text-amber-700 dark:text-amber-300">{isKm ? 'រូបភាពមើលជាមុន—ចុចរក្សាទុកដើម្បីអនុវត្ត' : 'Preview only — click Save to apply'}</p>
      )}
     </div>
     </div>
    </div>

    {/* Banner Section */}
    <div className="flex-1 space-y-4">
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('store_banner')}</label>
     <div className="bg-gray-50 dark:bg-[#080808] p-6 rounded-xl border-none space-y-4">
     <p className="text-xs text-gray-600 dark:text-gray-400">
      {isKm ? 'អាចបង្ហោះបដាបានរហូតដល់ ៣ ហើយវានឹងប្តូរដោយស្វ័យប្រវត្តិ។ ចុចរក្សាទុកដើម្បីអនុវត្តរូបភាពមើលជាមុន។' : 'Upload up to 3 banners. They rotate automatically. Save to apply the previews.'}
     </p>
     <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {[0, 1, 2].map((bannerIndex) => {
       const hasDraft = Object.prototype.hasOwnProperty.call(pendingBannerImages, bannerIndex);
       const pendingImage = pendingBannerImages[bannerIndex];
       const bannerUrl = hasDraft ? pendingImage?.previewUrl : storeBannerUrls[bannerIndex];
       const nextBannerIndex = [0, 1, 2].find(index => {
        if (Object.prototype.hasOwnProperty.call(pendingBannerImages, index)) return !pendingBannerImages[index];
        return !storeBannerUrls[index];
       });
       const bannerUploadDisabled = loading || (!bannerUrl && bannerIndex !== nextBannerIndex);
       return (
        <div key={bannerIndex} className="space-y-2">
         <div className="relative h-20 w-full rounded-xl bg-white dark:bg-gray-800 overflow-hidden border border-gray-200 dark:border-gray-700">
          {bannerUrl ? (
           <img src={pendingImage?.previewUrl || getOptimizedImageUrl(bannerUrl, 800)} alt={`Store Banner ${bannerIndex + 1}`} className="h-full w-full object-cover" />
          ) : (
           <div className="h-full flex items-center justify-center text-xs text-gray-400">
            {isKm ? `បដា ${bannerIndex + 1}` : `Banner ${bannerIndex + 1}`}
           </div>
          )}
          {bannerUrl && (
           <button
            type="button"
            onClick={() => handleRemoveBanner(bannerIndex)}
            disabled={loading}
            aria-label={isKm ? `លុបបដា ${bannerIndex + 1}` : `Remove banner ${bannerIndex + 1}`}
            className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center bg-black/70 text-white disabled:opacity-50"
           >
            <X size={14} />
           </button>
          )}
         </div>
         <label className={`bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 px-3 py-2 rounded-xl text-xs font-medium transition-colors shadow-sm dark:shadow-none block w-fit ${bannerUploadDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
          {bannerUrl ? (isKm ? 'ផ្លាស់ប្តូរ' : 'Replace') : t('upload_banner')}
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
    <div className="bg-gray-50 dark:bg-[#080808] border border-none border-none rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-sm dark:shadow-none">
     <div>
     <h4 className="font-bold text-gray-900 dark:text-white text-lg">{t('theme_customizer_title')}</h4>
     <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{t('theme_customizer_desc')}</p>
     </div>
     <Link href="/admin/settings/theme" className="w-full sm:w-auto text-center px-6 py-2.5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-sm font-bold rounded-xl hover:bg-gray-800 dark:hover:bg-gray-200 transition-all whitespace-nowrap shadow-md">
     {t('customize_theme_btn')}
     </Link>
    </div>
    </div>
    
    <div className="pt-6 border-t border-none border-none flex justify-end">
    <button
     type="submit"
     disabled={loading}
     className="bg-[#F97316] text-white px-6 py-2.5 rounded-xl font-medium hover:bg-orange-600 transition-all shadow-sm shadow-orange-500/20 disabled:opacity-50 flex items-center gap-2 rounded-xl"
    >
     {loading ? (
     <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-xl animate-spin" />
     ) : (
     <Save size={20} />
     )}
     {t('save_store')}
    </button>
    </div>
   </form>
   ) : (
   <div className="py-8 text-center space-y-4">
    <p className="text-gray-600 dark:text-gray-400">{t('setup_store_first')}</p>
    <Link href="/admin/setup" className="inline-flex items-center justify-center bg-[#F97316] px-5 py-3 text-sm font-bold text-white hover:bg-orange-600">
     {isKm ? 'ដំឡើងហាង' : 'Set up store'}
    </Link>
   </div>
   )
  )}

  {/* Payment Settings Tab */}
  {activeTab === 'payment' && (
   storeData ? (
   <form onSubmit={handleStoreSubmit} className="space-y-6">
    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6">{isKm ? 'ការទូទាត់' : 'Payments'}</h3>
    
    <div className="bg-gray-50 dark:bg-[#080808] p-6 rounded-xl border-none space-y-6">
    {isFreePlan && (
     <div className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200 p-4 rounded-xl text-sm border border-yellow-200 dark:border-yellow-800/50 flex items-start gap-3">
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
       <span className="rounded-lg px-2.5 py-0.5 text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
        {isKm ? 'បានភ្ជាប់រួចរាល់' : 'Active & Connected'}
       </span>
      ) : storeData.paymentSettings?.cutluyPaymentLink ? (
       <span className="rounded-lg px-2.5 py-0.5 text-xs font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
        {isKm ? 'កំពុងរង់ចាំ Amatak ភ្ជាប់' : 'Pending Amatak Activation'}
       </span>
      ) : null}
     </div>
     <input
      id="cutluy-payment-link"
      type="url"
      value={storeData.paymentSettings?.cutluyPaymentLink || ''}
      onChange={(e) => setStoreData({ ...storeData, paymentSettings: { ...storeData.paymentSettings, cutluyPaymentLink: e.target.value } })}
      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none disabled:opacity-50 disabled:cursor-not-allowed"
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
     className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#F97316] outline-none disabled:opacity-50 disabled:cursor-not-allowed"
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
     className="bg-[#F97316] text-white px-6 py-2.5 rounded-xl font-medium hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#F97316] transition-all shadow-sm shadow-orange-500/20 disabled:opacity-50 flex items-center gap-2 rounded-xl"
    >
     {loading ? (
     <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-xl animate-spin" />
     ) : (
     <Save size={20} />
     )}
     {t('save_changes')}
    </button>
    </div>
   </form>
   ) : (
    <div className="py-10 text-center">
     {storeLoading ? (
      <p className="text-gray-600 dark:text-gray-400">Loading payment settings...</p>
     ) : (
      <div className="space-y-4">
       <p className="text-gray-600 dark:text-gray-400">{t('setup_store_first')}</p>
       <Link href="/admin/setup" className="inline-flex items-center justify-center bg-[#F97316] px-5 py-3 text-sm font-bold text-white hover:bg-orange-600">
        {isKm ? 'ដំឡើងហាង' : 'Set up store'}
       </Link>
      </div>
     )}
    </div>
   )
  )}
  </div>
 )}
 </div>
 </>
 );
}
