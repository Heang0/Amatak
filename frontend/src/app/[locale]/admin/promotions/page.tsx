'use client';

import { use } from 'react';
import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { AdminDataToolbar, AdminToolbarIconButton } from '@/components/dashboard/AdminDataToolbar';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Tag, Plus, Trash2, Edit2, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { clearAdminCache, getMyStore, getCachedAdminData, setCachedAdminData } from '@/lib/cache/adminCache';

export default function AdminPromotionsPage({ params: route }: { params: Promise<{ locale: string }> }) {
  const params = use(route);
 const isKm = params.locale === 'km';
 const user = useAuthStore(state => state.user);
 const initialPromoCache = user?._id ? getCachedAdminData<any[]>(`promos:${user._id}`) : null;
 const [promos, setPromos] = useState<any[]>(initialPromoCache || []);
 const [loading, setLoading] = useState(!initialPromoCache);
 const [searchQuery, setSearchQuery] = useState('');
 const [refreshKey, setRefreshKey] = useState(0);
 const [refreshing, setRefreshing] = useState(false);
 const [showModal, setShowModal] = useState(false);
 const [error, setError] = useState('');
 const [editingPromoId, setEditingPromoId] = useState<string | null>(null);

 // Form State
 const [code, setCode] = useState('');
 const [discountType, setDiscountType] = useState('PERCENTAGE');
 const [discountValue, setDiscountValue] = useState('');
 const [minPurchase, setMinPurchase] = useState('');
 const [usageLimit, setUsageLimit] = useState('');
 const [validUntil, setValidUntil] = useState('');

 const [storeId, setStoreId] = useState<string | null>(null);
 const [featured, setFeatured] = useState<string | null>(null);
 const [savingBanner, setSavingBanner] = useState(false);

 async function featurePromo(id: string) {
  if (!storeId || !user || savingBanner) return;
  setSavingBanner(true);
  const bannerPromoId = featured === id ? null : id;
  try {
   const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${storeId}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ branding: { bannerPromoId } }),
   });
   if (!response.ok) throw new Error();
   clearAdminCache();
   setFeatured(bannerPromoId);
  } catch {
   alert(isKm ? 'មិនអាចកែ Banner បានទេ។ សូមសាកល្បងម្ដងទៀត។' : 'Could not update the banner. Please retry.');
  } finally {
   setSavingBanner(false);
  }
 }

 const fetchPromos = async (currentStoreId: string) => {
  const cacheKey = user?._id ? `promos:${user._id}` : '';
  try {
   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/promos/store/${currentStoreId}`, {
   cache: 'no-store',
   headers: { Authorization: `Bearer ${user?.token}` }
   });
   const data = await res.json();
   if (res.ok) {
    setPromos(data);
    if (cacheKey) setCachedAdminData(cacheKey, data);
   }
  } catch (err) {
   console.error(err);
  } finally {
   setLoading(false);
  }
 };

 useEffect(() => {
  if (!user?.token || !user?._id) return;
  const loadPromos = async () => {
   const cacheKey = `promos:${user._id}`;
   const cached = getCachedAdminData<any[]>(cacheKey);
   if (cached) {
    setPromos(cached);
    setLoading(false);
   }
   try {
    const myStore = await getMyStore(user.token, user._id);
    if (myStore) {
     setStoreId(myStore._id);
     setFeatured(myStore.branding?.bannerPromoId ?? null);
     await fetchPromos(myStore._id);
    } else {
     setLoading(false);
    }
   } catch {
    setLoading(false);
   } finally {
    setRefreshing(false);
   }
  };
  void loadPromos();
 }, [user, refreshKey]);

 const handleSubmit = async (e: React.FormEvent) => {
 e.preventDefault();
 setError('');

 if (!storeId) {
  setError('Store ID not found');
  return;
 }

 try {
  const url = editingPromoId 
  ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/promos/${editingPromoId}`
  : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/promos`;
  
  const method = editingPromoId ? 'PUT' : 'POST';

  const res = await fetch(url, {
  method,
  headers: {
   'Content-Type': 'application/json',
   Authorization: `Bearer ${user?.token}`
  },
  body: JSON.stringify({
   storeId,
   code,
   discountType,
   discountValue: Number(discountValue),
   minPurchase: minPurchase ? Number(minPurchase) : 0,
   usageLimit: usageLimit ? Number(usageLimit) : null,
   // Keep the code valid through the selected day in Cambodia.
   validUntil: validUntil ? new Date(`${validUntil}T23:59:59.999+07:00`).toISOString() : null,
  })
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
   const message = res.status >= 500 || !data
    ? (isKm ? 'មិនអាចរក្សាទុកកូដបញ្ចុះតម្លៃបានទេ។ សូមសាកល្បងម្ដងទៀត។' : 'Could not save the promo code. Please try again.')
    : data.message;
   throw new Error(data?.requestId ? `${message} (${data.requestId})` : message);
  }

  if (editingPromoId) {
  setPromos(promos.map(p => p._id === editingPromoId ? data : p));
  } else {
  setPromos([data, ...promos]);
  }
  setShowModal(false);
  resetForm();
 } catch (err: any) {
  setError(err.message);
 }
 };

 const togglePromo = async (id: string) => {
 try {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/promos/${id}/toggle`, {
  method: 'PUT',
  headers: { Authorization: `Bearer ${user?.token}` }
  });
  if (res.ok) {
  setPromos(promos.map(p => p._id === id ? { ...p, isActive: !p.isActive } : p));
  }
 } catch (err) {
  console.error(err);
 }
 };

 const deletePromo = async (id: string) => {
 if (!confirm('Are you sure you want to delete this promo code?')) return;
 try {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/promos/${id}`, {
  method: 'DELETE',
  headers: { Authorization: `Bearer ${user?.token}` }
  });
  if (res.ok) {
  setPromos(promos.filter(p => p._id !== id));
  }
 } catch (err) {
  console.error(err);
 }
 };

 const resetForm = () => {
 setCode('');
 setDiscountType('PERCENTAGE');
 setDiscountValue('');
 setMinPurchase('');
 setUsageLimit('');
 setValidUntil('');
 setError('');
 setEditingPromoId(null);
 };

 const filteredPromos = promos.filter(promo => promo.code?.toLowerCase().includes(searchQuery.trim().toLowerCase()));

 const handleEditPromo = (promo: any) => {
 setEditingPromoId(promo._id);
 setCode(promo.code);
 setDiscountType(promo.discountType);
 setDiscountValue(promo.discountValue.toString());
 setMinPurchase(promo.minPurchase > 0 ? promo.minPurchase.toString() : '');
 setUsageLimit(promo.usageLimit ? promo.usageLimit.toString() : '');
 setValidUntil(promo.validUntil ? new Date(promo.validUntil).toISOString().split('T')[0] : '');
 setShowModal(true);
 };

 if (loading) return <div className="p-8">Loading...</div>;

 return (
 <div className="space-y-4">
  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-2">
  <div>
   <AdminPageTitle>{isKm ? 'លេខកូដបញ្ចុះតម្លៃ' : 'Promo Codes'}</AdminPageTitle>
   <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{isKm ? 'បង្កើតលេខកូដបញ្ចុះតម្លៃសម្រាប់អតិថិជនរបស់អ្នក។' : 'Create discount codes for your customers.'}</p>
  </div>
  <button 
   onClick={() => { resetForm(); setShowModal(true); }}
   className="h-10 px-5 bg-[#F97316] hover:bg-orange-600 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm shadow-orange-500/20 whitespace-nowrap shrink-0"
  >
   <Plus size={18} /> {isKm ? 'បង្កើតលេខកូដថ្មី' : 'New Promo Code'}
  </button>
  </div>

  <AdminDataToolbar
   search={{
    value: searchQuery,
    onChange: setSearchQuery,
    placeholder: isKm ? 'ស្វែងរកលេខកូដ...' : 'Search promo codes...',
    ariaLabel: isKm ? 'ស្វែងរកលេខកូដបញ្ចុះតម្លៃ' : 'Search promo codes',
   }}
   actions={
    <>
     <AdminToolbarIconButton
      label={isKm ? 'ផ្ទុកឡើងវិញ' : 'Refresh'}
      loading={refreshing}
      onClick={() => { setRefreshing(true); setRefreshKey(key => key + 1); }}
     >
      <RefreshCw size={14} />
     </AdminToolbarIconButton>
    </>
   }
  />

  <div className="bg-white dark:bg-[#121212] dark:border dark:border-white/10 rounded-xl border border-none border-none overflow-x-auto">
  <div className="flex flex-wrap gap-4 p-4 text-sm">
    <b>{isKm?'ចំនួនប្រើសរុប':'Total uses'} · {promos.reduce((n,p)=>n+Number(p.usedCount||0),0)}</b>
    {promos.filter(p=>p.isActive && p.validUntil && Date.parse(p.validUntil)<=Date.now()+7*86400000).map(p=>
      <span key={p._id} className="text-amber-800 dark:text-amber-300">{p.code} · {Date.parse(p.validUntil)<=Date.now() ?
        (isKm?'ផុតកំណត់':'Expired') : (isKm?'ជិតផុតកំណត់':'Expires soon')+' '+format(new Date(p.validUntil),'dd MMM')}</span>)}
  </div>
  <table className="w-full text-left border-collapse">
   <thead>
   <tr className="bg-gray-50 dark:bg-[#080808] border-b border-none border-none">
    <th className="p-4 text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">{isKm ? 'លេខកូដ' : 'Code'}</th>
    <th className="p-4 text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">{isKm ? 'បញ្ចុះតម្លៃ' : 'Discount'}</th>
    <th className="p-4 text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">{isKm ? 'ស្ថានភាព' : 'Status'}</th>
    <th className="p-4 text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">{isKm ? 'ចំនួនប្រើប្រាស់' : 'Usage'}</th>
    <th className="p-4 text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">{isKm ? 'ផុតកំណត់' : 'Valid Until'}</th>
    <th className="p-4 text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider text-right">{isKm ? 'សកម្មភាព' : 'Actions'}</th>
   </tr>
   </thead>
   <tbody className="divide-y divide-gray-100 dark:divide-white/10">
   {filteredPromos.length === 0 ? (
    <tr>
    <td colSpan={6} className="p-8 text-center text-gray-600 dark:text-gray-400">{promos.length ? (isKm ? 'រកមិនឃើញលេខកូដទេ។' : 'No promo codes match your search.') : (isKm ? 'មិនមានលេខកូដបញ្ចុះតម្លៃទេ។ សូមបង្កើតមួយ!' : 'No promo codes found. Create one above!')}</td>
    </tr>
   ) : filteredPromos.map((promo) => (
    <tr key={promo._id} className="hover:bg-gray-50 dark:hover:bg-gray-900/20 transition-colors">
    <td className="p-4">
     <div className="flex items-center gap-2">
     <Tag size={16} className="text-gray-600 dark:text-gray-400" />
     <span className="font-bold text-gray-900 dark:text-white tracking-widest">{promo.code}</span>
     </div>
     <button type="button" className="mt-1 py-2 text-xs font-medium underline disabled:opacity-40"
       disabled={!storeId || savingBanner || (featured !== promo._id && (!promo.isActive ||
         (promo.validUntil && Date.parse(promo.validUntil) <= Date.now()) ||
         (promo.usageLimit && promo.usedCount >= promo.usageLimit)))}
       aria-pressed={featured === promo._id} onClick={() => featurePromo(promo._id)}>
       {featured === promo._id ? (isKm ? 'ដកចេញពី Banner' : 'Remove from banner') : (isKm ? 'បង្ហាញលើ Banner' : 'Show on banner')}
     </button>
    </td>
    <td className="p-4 font-medium text-green-600 dark:text-green-400">
     {promo.discountType === 'PERCENTAGE' ? `${promo.discountValue}% ${isKm ? 'បញ្ចុះ' : 'OFF'}` : `$${promo.discountValue} ${isKm ? 'បញ្ចុះ' : 'OFF'}`}
     {promo.minPurchase > 0 && <span className="block text-xs text-gray-600 dark:text-gray-400 mt-0.5">{isKm ? 'ចំណាយអប្បបរមា: $' : 'Min: $'}{promo.minPurchase}</span>}
    </td>
    <td className="p-4">
     <button 
     onClick={() => togglePromo(promo._id)}
     className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold ${ promo.isActive ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-600 dark:text-gray-400 dark:bg-gray-800 ' }`}
     >
     {promo.isActive ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
     {promo.isActive ? (isKm ? 'ដំណើរការ' : 'ACTIVE') : (isKm ? 'ផ្អាក' : 'INACTIVE')}
     </button>
    </td>
    <td className="p-4 text-sm text-gray-600 dark:text-gray-400">
     {promo.usageLimit>0 && <progress aria-label={promo.code} className="block h-2 w-20 accent-emerald-600" max={promo.usageLimit} value={promo.usedCount || 0}/>}
     {promo.usedCount} {promo.usageLimit ? `/ ${promo.usageLimit}` : (isKm ? 'ដង' : 'uses')}
    </td>
    <td className="p-4 text-sm text-gray-600 dark:text-gray-400">
     {promo.validUntil ? format(new Date(promo.validUntil), 'MMM dd, yyyy') : (isKm ? 'មិនផុតកំណត់' : 'No Expiry')}
    </td>
    <td className="p-4 text-right">
     <div className="flex items-center justify-end gap-1">
     <button onClick={() => handleEditPromo(promo)} className="p-1.5 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-colors">
      <Edit2 size={16} />
     </button>
     <button onClick={() => deletePromo(promo._id)} className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors">
      <Trash2 size={16} />
     </button>
     </div>
    </td>
    </tr>
   ))}
   </tbody>
  </table>
  </div>

  {showModal && typeof window !== 'undefined' && createPortal(
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50">
   <div className="bg-white dark:bg-[#121212] dark:border dark:border-white/10 w-full max-w-md rounded-xl shadow-sm dark:shadow-none max-h-[95vh] overflow-y-auto flex flex-col">
   <div className="p-6 border-b border-none border-none flex items-center justify-between">
    <h2 className="text-xl font-bold">{editingPromoId ? (isKm ? 'កែប្រែលេខកូដ' : 'Update Promo Code') : (isKm ? 'បង្កើតលេខកូដថ្មី' : 'Create Promo Code')}</h2>
    <button onClick={() => { setShowModal(false); resetForm(); }} className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:text-white dark:hover:text-white"><XCircle size={20} /></button>
   </div>
   
   <form onSubmit={handleSubmit} className="p-6 space-y-4">
    {error && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-sm">{error}</div>}
    
    <div>
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{isKm ? 'លេខកូដ (ឧទាហរណ៍: SUMMER20)' : 'Code (e.g., SUMMER20)'}</label>
    <input type="text" value={code} onChange={e => setCode(e.target.value)} required className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-black dark:bg-gray-900 uppercase" />
    </div>

    <div className="grid grid-cols-2 gap-4">
    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{isKm ? 'ប្រភេទបញ្ចុះតម្លៃ' : 'Discount Type'}</label>
     <select value={discountType} onChange={e => setDiscountType(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-black dark:bg-gray-900">
     <option value="PERCENTAGE">{isKm ? 'ភាគរយ (%)' : 'Percentage (%)'}</option>
     <option value="FIXED">{isKm ? 'ចំនួនទឹកប្រាក់ ($)' : 'Fixed Amount ($)'}</option>
     </select>
    </div>
    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{isKm ? 'តម្លៃ' : 'Value'}</label>
     <input type="number" step="0.01" min="0" value={discountValue} onChange={e => setDiscountValue(e.target.value)} required className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-black dark:bg-gray-900" />
    </div>
    </div>

    <div className="grid grid-cols-2 gap-4">
    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{isKm ? 'ចំណាយអប្បបរមា ($)' : 'Min. Purchase ($)'}</label>
     <input type="number" step="0.01" min="0" value={minPurchase} onChange={e => setMinPurchase(e.target.value)} placeholder={isKm ? '0 សម្រាប់មិនមានកំណត់' : '0 for no min'} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-black dark:bg-gray-900" />
    </div>
    <div>
     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{isKm ? 'ចំនួនកំណត់ប្រើប្រាស់' : 'Usage Limit'}</label>
     <input type="number" min="1" value={usageLimit} onChange={e => setUsageLimit(e.target.value)} placeholder={isKm ? 'ទុកចំហសម្រាប់ប្រើប្រាស់គ្មានកំណត់' : 'Leave blank for unlimited'} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-black dark:bg-gray-900" />
    </div>
    </div>

    <div>
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{isKm ? 'ថ្ងៃផុតកំណត់ (ស្រេចចិត្ត)' : 'Expiry Date (Optional)'}</label>
    <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-black dark:bg-gray-900" />
    </div>

    <button type="submit" className="w-full py-2.5 bg-[#F97316] hover:bg-orange-600 text-white rounded-xl font-bold transition-all shadow-md shadow-orange-500/20 mt-4 rounded-xl">
    {editingPromoId ? (isKm ? 'រក្សាទុក' : 'Save Changes') : (isKm ? 'បង្កើតលេខកូដ' : 'Create Code')}
    </button>
   </form>
   </div>
  </div>,
  document.getElementById('app-root') || document.body
  )}
 </div>
 );
}
