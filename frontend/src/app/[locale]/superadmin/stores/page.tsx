'use client';

import { PurchaseAlerts } from '@/components/dashboard/PurchaseAlerts';
import { useState, useEffect } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useBaseDomain, storeUrl as buildStoreUrl } from '@/lib/hooks/useBaseDomain';
import { Store, Globe, ExternalLink, ShieldCheck, ShieldAlert, Edit2, Check, X, KeyRound, Copy } from 'lucide-react';

interface StoreItem {
  _id: string;
  name: string;
  slug: string;
  ownerId: { name: string; email: string };
  plan: {
    planId: { name: string; price: number };
    expiresAt: string;
    isActive: boolean;
  };
  customDomain?: string;
  paymentSettings?: {
    cutluyPaymentLink?: string;
    hasCutluyApiKey?: boolean;
    cutluyApiKeyPreview?: string;
    currency?: string;
  };
  isActive: boolean;
}

export default function StoresManagement() {
  const user = useAuthStore((state) => state.user);
  const baseDomain = useBaseDomain();
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [isDomainModalOpen, setIsDomainModalOpen] = useState(false);
  const [selectedStore, setSelectedStore] = useState<{ id: string; domain: string; name: string } | null>(null);
  const [domainInput, setDomainInput] = useState('');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentStore, setPaymentStore] = useState<StoreItem | null>(null);
  const [paymentLinkInput, setPaymentLinkInput] = useState('');
  const [cutluyKeyInput, setCutluyKeyInput] = useState('');
  const [clearCutluyKey, setClearCutluyKey] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user?.token) fetchStores();
  }, [user?.token]);

  function openPayment(store: StoreItem) {
    setPaymentStore(store);
    setPaymentLinkInput(store.paymentSettings?.cutluyPaymentLink || '');
    setCutluyKeyInput('');
    setClearCutluyKey(false);
    setCopiedLink(false);
    setIsPaymentModalOpen(true);
  }

  useEffect(() => {
    if (loading || !stores.length) return;
    const url = new URL(window.location.href);
    const id = url.searchParams.get('paymentStore');
    if (!id) return;
    const store = stores.find(item => item._id === id);
    url.searchParams.delete('paymentStore');
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
    if (store) openPayment(store);
    else alert('Store no longer available.');
  }, [loading, stores]);

  const fetchStores = async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores`, {
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      const data = await res.json();
      if (res.ok) setStores(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleStore = async (id: string) => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/superadmin/stores/${id}/toggle`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      if (res.ok) {
        fetchStores();
      } else {
        alert('Failed to toggle store status');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveDomain = async () => {
    if (!selectedStore) return;
    setIsSubmitting(true);
    
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/superadmin/stores/${selectedStore.id}/domain`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}` 
        },
        body: JSON.stringify({ customDomain: domainInput })
      });
      if (res.ok) {
        fetchStores();
        setIsDomainModalOpen(false);
      } else {
        const err = await res.json();
        alert(err.message || 'Failed to update domain');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSavePayment = async () => {
    if (!paymentStore) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${paymentStore._id}/payment-settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`,
        },
        body: JSON.stringify({
          cutluyPaymentLink: paymentLinkInput.trim(),
          cutluyApiKey: cutluyKeyInput.trim() || undefined,
          clearCutluyApiKey: clearCutluyKey,
          currency: paymentStore.paymentSettings?.currency || 'USD',
        }),
      });
      if (res.ok) {
        fetchStores();
        setIsPaymentModalOpen(false);
      } else {
        const err = await res.json();
        alert(err.message || 'Failed to save payment settings');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
            Stores & Subscriptions
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Manage all tenant stores, custom domains, and subscription lifecycles.
          </p>
        </div>
        <span className="px-3.5 py-1.5 bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] text-gray-700 dark:text-gray-300 rounded-none text-xs font-bold shadow-xs">
          Total Stores: {stores.length}
        </span>
      </div>

      <PurchaseAlerts token={user?.token} />

      {loading ? (
        <div className="p-16 flex flex-col items-center justify-center gap-3 bg-white dark:bg-[#13161F] border border-gray-200/80 dark:border-white/[0.06] rounded-none ">
          <div className="w-8 h-8 border-3 border-red-500/20 border-t-[#E84C3D] rounded-none animate-spin" />
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Loading stores...</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#13161F] border border-gray-200/80 dark:border-white/[0.06] rounded-none shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 dark:border-white/[0.06] text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                  <th className="py-4 px-6">Store Name</th>
                  <th className="py-4 px-4">Owner</th>
                  <th className="py-4 px-4">Domain</th>
                  <th className="py-4 px-4">Plan</th>
                  <th className="py-4 px-4">Payments</th>
                  <th className="py-4 px-4">Expiry</th>
                  <th className="py-4 px-4">Status</th>
                  <th className="py-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-white/[0.03] text-sm font-medium">
                {stores.map((store) => {
                  const storeUrl = buildStoreUrl(baseDomain, store.slug);

                  return (
                    <tr key={store._id} className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02] transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-none bg-gradient-to-tr from-[#E84C3D] to-red-400 text-white font-bold text-xs flex items-center justify-center shadow-xs shrink-0">
                            {store.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-gray-900 dark:text-white truncate max-w-[150px]">{store.name}</p>
                            <a href={storeUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-[#E84C3D] hover:underline flex items-center gap-1 mt-0.5">
                              {store.slug} <ExternalLink size={10} />
                            </a>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-gray-900 dark:text-white">{store.ownerId?.name || 'Owner'}</p>
                        <p className="text-xs text-gray-400 truncate max-w-[150px]">{store.ownerId?.email}</p>
                      </td>
                      <td className="py-4 px-4">
                        {store.customDomain ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1 rounded-none ">
                            <Globe size={11} /> {store.customDomain}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400 italic">None</span>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-none text-xs font-bold bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200">
                          {store.plan?.planId?.name || 'Free'}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        {store.paymentSettings?.hasCutluyApiKey ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-none text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                            <Check size={11} /> {store.paymentSettings.cutluyApiKeyPreview || 'Connected'}
                          </span>
                        ) : store.paymentSettings?.cutluyPaymentLink ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-none text-[11px] font-bold bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                            Pending Key
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400 italic">Not set</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs text-gray-500 dark:text-gray-400">
                        {store.plan?.expiresAt ? new Date(store.plan.expiresAt).toLocaleDateString() : 'Never'}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {store.plan?.isActive ? (
                            <span className="px-2.5 py-0.5 rounded-none text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                              Active
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-none text-[11px] font-bold bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
                              Expired
                            </span>
                          )}
                          {!store.isActive && (
                            <span className="px-2.5 py-0.5 rounded-none text-[11px] font-bold bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                              Suspended
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 pr-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openPayment(store)}
                            className="px-3 py-1.5 rounded-none text-xs font-bold bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-600 dark:text-blue-400 transition-colors"
                          >
                            Payment setup
                          </button>
                          <button
                            onClick={() => {
                              setSelectedStore({ id: store._id, domain: store.customDomain || '', name: store.name });
                              setDomainInput(store.customDomain || '');
                              setIsDomainModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-none text-xs font-bold bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 transition-colors"
                          >
                            Domain
                          </button>
                          <button
                            onClick={() => toggleStore(store._id)}
                            className={`px-3 py-1.5 rounded-none text-xs font-bold transition-colors ${
                              store.isActive 
                                ? 'bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/30 dark:text-red-400' 
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400'
                            }`}
                          >
                            {store.isActive ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Store payment setup */}
      {isPaymentModalOpen && paymentStore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] p-6 rounded-none shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center pb-2 border-b border-gray-100 dark:border-white/[0.06]">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <KeyRound size={18} className="text-[#E84C3D]" /> Set up store payments
              </h3>
              <button onClick={() => setIsPaymentModalOpen(false)} className="p-1 rounded-none text-gray-400 hover:text-gray-700 dark:hover:text-white">
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400">
              Store: <strong className="text-gray-900 dark:text-white">{paymentStore.name}</strong> ({paymentStore.slug})
            </p>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">ABA PayWay payment link</label>
                {paymentLinkInput && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(paymentLinkInput);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 1500);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E84C3D] hover:underline"
                  >
                    <Copy size={11} /> {copiedLink ? 'Copied!' : 'Copy Link'}
                  </button>
                )}
              </div>
              <input
                type="url"
                placeholder="https://link.payway.com.kh/…"
                value={paymentLinkInput}
                onChange={(e) => setPaymentLinkInput(e.target.value)}
                className="w-full px-4 py-3 border border-gray-200 dark:border-white/10 rounded-none bg-gray-50 dark:bg-[#171B26] text-gray-900 dark:text-white text-sm font-medium focus:outline-none focus:border-[#E84C3D]"
              />
              <p className="text-[11px] text-gray-400">
                Use this link to register the store with the payment provider. Then paste the store’s <code className="font-mono">ck_live_...</code> key below.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Payment API key (ck_live_...)</label>
                {paymentStore.paymentSettings?.hasCutluyApiKey && !clearCutluyKey && (
                  <span className="text-[11px] font-mono text-emerald-500 font-bold">
                    {paymentStore.paymentSettings.cutluyApiKeyPreview}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  placeholder={paymentStore.paymentSettings?.hasCutluyApiKey && !clearCutluyKey ? 'Leave blank to keep existing key' : 'ck_live_...'}
                  value={cutluyKeyInput}
                  onChange={(e) => {
                    setCutluyKeyInput(e.target.value);
                    if (clearCutluyKey) setClearCutluyKey(false);
                  }}
                  className="flex-1 px-4 py-3 border border-gray-200 dark:border-white/10 rounded-none bg-gray-50 dark:bg-[#171B26] text-gray-900 dark:text-white text-sm font-mono focus:outline-none focus:border-[#E84C3D]"
                />
                {paymentStore.paymentSettings?.hasCutluyApiKey && !clearCutluyKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setClearCutluyKey(true);
                      setCutluyKeyInput('');
                    }}
                    className="px-3 py-2 border border-gray-200 dark:border-white/10 text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="flex-1 py-3 text-xs font-bold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 rounded-none transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSavePayment}
                disabled={isSubmitting}
                className="flex-1 py-3 text-xs font-bold text-white bg-[#E84C3D] hover:bg-red-600 rounded-none transition-colors disabled:opacity-50 shadow-md shadow-red-500/20"
              >
                {isSubmitting ? 'Saving...' : 'Save Payment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Custom Domain Modal */}
      {isDomainModalOpen && selectedStore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] p-6 rounded-none shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center pb-2 border-b border-gray-100 dark:border-white/[0.06]">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Edit Custom Domain</h3>
              <button onClick={() => setIsDomainModalOpen(false)} className="p-1 rounded-none text-gray-400 hover:text-gray-700 dark:hover:text-white">
                <X size={18} />
              </button>
            </div>
            
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Setting custom domain for <strong className="text-gray-900 dark:text-white">{selectedStore.name}</strong>
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Domain Name</label>
              <input
                type="text"
                placeholder="e.g. store.brand.com"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                className="w-full px-4 py-3 border border-gray-200 dark:border-white/10 rounded-none bg-gray-50 dark:bg-[#171B26] text-gray-900 dark:text-white text-sm font-medium focus:outline-none focus:border-[#E84C3D]"
              />
              <p className="text-[11px] text-gray-400">Leave empty to remove custom domain.</p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setIsDomainModalOpen(false)}
                className="flex-1 py-3 text-xs font-bold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 rounded-none transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveDomain}
                disabled={isSubmitting}
                className="flex-1 py-3 text-xs font-bold text-white bg-[#E84C3D] hover:bg-red-600 rounded-none transition-colors disabled:opacity-50 shadow-md shadow-red-500/20"
              >
                {isSubmitting ? 'Saving...' : 'Save Domain'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
