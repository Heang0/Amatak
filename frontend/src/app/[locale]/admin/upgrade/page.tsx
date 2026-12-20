'use client';

import { planBenefits } from '@/lib/planBenefits';
import { Check } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useTranslations, useLocale } from 'next-intl';
import { openPaymentPreparationWindow } from '@/lib/openPaymentPreparationWindow';
import { clearAdminCache, getMyStore, getCachedAdminData, setCachedAdminData } from '@/lib/cache/adminCache';

interface Plan {
  _id: string;
  name: string;
  nameKm?: string;
  price: number;
  durationDays: number;
  maxCategories?: number;
  maxProducts?: number;
  maxOrders?: number;
}

export default function UpgradePlan() {
  const user = useAuthStore((state) => state.user);
  const t = useTranslations('AdminUpgrade');
  const locale = useLocale();
  const isKm = locale === 'km';
  const initialPlans = getCachedAdminData<Plan[]>('superadmin:plans');
  const [plans, setPlans] = useState<Plan[]>(initialPlans || []);
  const [loading, setLoading] = useState(!initialPlans);
  
  const [storeId, setStoreId] = useState<string | null>(null);
  const [currentPlanId, setCurrentPlanId] = useState<string | null>(null);
  const [currentStorePlan, setCurrentStorePlan] = useState<any>(null);
  const [storeData, setStoreData] = useState<any>(null);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annually'>('monthly');

  const [startingCheckout, setStartingCheckout] = useState(false);
  const [paid, setPaid] = useState(false);
  const [pending, setPending] = useState<{ paymentId: string; timestamp: number } | null>(null);

  useEffect(() => {
    if (!user?.token) return;
    fetchData();
    // Resume verification from older tabs without reopening the QR dialog.
    sessionStorage.removeItem('pendingUpgradePlanId');
    try {
      const saved = JSON.parse(sessionStorage.getItem('pendingUpgradeQR') || 'null');
      if (saved?.paymentId && (!saved.userId || saved.userId === user._id)) {
        setPending(saved);
      }
    } catch {
      sessionStorage.removeItem('pendingUpgradeQR');
    }
  }, [user]);

  useEffect(() => {
    if (!pending || !user?.token) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const verify = async () => {
      try {
        const res = await fetch((process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000') + '/api/subscription/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + user.token },
          body: JSON.stringify({ paymentId: pending.paymentId }),
          signal: AbortSignal.timeout(10000),
        });
        const result = await res.json();
        if (stopped) return;
        if (res.ok && result.status === 'PAID') {
          sessionStorage.removeItem('pendingUpgradeQR');
          setPending(null);
          setPaid(true);
          clearAdminCache();
          window.dispatchEvent(new Event('storeUpdated'));
          await fetchData();
          return;
        }
        if (result.status === 'FAILED' || [403, 404].includes(res.status)) {
          setPending(null);
          sessionStorage.removeItem('pendingUpgradeQR');
          return;
        }
      } catch {
        // Retry transient network failures while the checkout is active.
      }
      if (stopped) return;
      if (Date.now() - pending.timestamp < 300000) timer = setTimeout(verify, 3000);
      else {
        sessionStorage.removeItem('pendingUpgradeQR');
        setPending(null);
      }
    };
    void verify();
    return () => { stopped = true; clearTimeout(timer); };
  }, [pending, user]);

  const fetchData = async () => {
    if (!user?.token || !user?._id) return;
    const cachedPlans = getCachedAdminData<Plan[]>('superadmin:plans');
    if (cachedPlans) {
      setPlans(cachedPlans);
      setLoading(false);
    }
    try {
      const [plansRes, myStore] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/superadmin/plans`),
        getMyStore(user.token, user._id),
      ]);
      const plansData = await plansRes.json();
      if (plansRes.ok && Array.isArray(plansData)) {
        setPlans(plansData);
        setCachedAdminData('superadmin:plans', plansData);
      }

      if (myStore) {
        setStoreId(myStore._id);
        setStoreData(myStore);
        setCurrentStorePlan(myStore.plan);
        let foundPlanId = null;
        if (myStore.plan && myStore.plan.planId) {
          foundPlanId = myStore.plan.planId._id || myStore.plan.planId;
        } else if (Array.isArray(plansData)) {
          const freePlan = plansData.find((p: any) => p.name === 'Free');
          if (freePlan) foundPlanId = freePlan._id;
        }
        setCurrentPlanId(foundPlanId);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpgrade = async (planId: string) => {
    if (!storeId) {
      alert(t('setup_store_first'));
      return;
    }

    const selected = plans.find(p => p._id === planId);
    if (selected && selected.price === 0) {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/subscription/free-plan`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user?.token}`
          },
          body: JSON.stringify({ planId }),
        });
        if (res.ok) {
          alert('Successfully activated Free Plan!');
          window.location.reload();
        } else {
          alert('Failed to activate Free Plan');
        }
      } catch (err) {
        console.error(err);
        alert('Network error');
      }
      return;
    }

    setStartingCheckout(true);
    setPaid(false);
    const paymentWindow = openPaymentPreparationWindow(locale);
    if (paymentWindow) paymentWindow.opener = null;

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/subscription/generate-qr`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({ planId, storeId, billingCycle }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      if (!data.paymentId || !data.paymentUrl) throw new Error('Missing checkout URL');
      const checkout = { paymentId: data.paymentId, userId: user?._id, timestamp: Date.now() };
      sessionStorage.setItem('pendingUpgradeQR', JSON.stringify(checkout));
      setPending(checkout);
      if (paymentWindow && !paymentWindow.closed) paymentWindow.location.replace(data.paymentUrl);
      else window.location.assign(data.paymentUrl);
    } catch (err) {
      if (paymentWindow && !paymentWindow.closed) paymentWindow.close();
      console.error(err);
      alert(isKm ? 'មិនអាចបើកទំព័រទូទាត់បានទេ។ សូមសាកល្បងម្ដងទៀត។' : 'Unable to open the payment page. Please try again.');
    } finally {
      setStartingCheckout(false);
    }
  };

  const getDisplayPrice = (plan: any) => {
    if (!plan || typeof plan.price !== 'number') return 0;
    if (plan.price === 0) return 0;
    if (billingCycle === 'annually') {
      const discount = plan.name === 'Premium' ? 0.7 : (plan.name === 'Pro' ? 0.8 : 1);
      return Number((plan.price * 12 * discount).toFixed(2));
    }
    return plan.price;
  };

  const getOriginalPrice = (plan: any) => {
    if (!plan || typeof plan.price !== 'number' || plan.price === 0 || billingCycle === 'monthly') return null;
    return Number((plan.price * 12).toFixed(2));
  };

  const isExpired = () => {
    if (!currentStorePlan || !currentStorePlan.expiresAt) return false;
    return new Date(currentStorePlan.expiresAt) < new Date();
  };

  const current = plans.find(plan => plan._id === currentPlanId) || currentStorePlan?.planId;
  const expired = isExpired();
  const name = (plan: Plan) => (isKm && plan?.nameKm) || plan?.name || 'Free';
  const annual = billingCycle === 'annually';
  const muted = 'text-gray-500 dark:text-gray-400';
  const panel = 'rounded-2xl border border-gray-200 bg-white dark:border-white/10 dark:bg-[#13161F]';

  return (
    <div className="space-y-5 text-gray-900 dark:text-white">
      <header>
        <h2 className="text-xl font-bold">{t('title')}</h2>
        <p className={muted + ' mt-1 text-sm leading-6'}>
          {isKm ? 'ជ្រើសរើសគម្រោងដែលសមស្របសម្រាប់ហាងរបស់អ្នក។' : 'Compare limits and choose a plan for your store.'}
        </p>
      </header>
      {paid && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
        {isKm ? 'ការទូទាត់បានជោគជ័យ។ គម្រោងរបស់អ្នកបានដំណើរការ។' : 'Payment successful. Your subscription is active.'}
      </p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 text-sm leading-6">
          {storeData && <>
            <div className="flex flex-wrap items-center gap-2">
              <strong className="break-all">{storeData.name}</strong>
              <span className={muted}>· {name(current)}</span>
              <span className={expired ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'}>
                {expired ? (isKm ? 'ផុតកំណត់' : 'Expired') : (isKm ? 'កំពុងប្រើ' : 'Active')}
              </span>
            </div>
            {currentStorePlan?.expiresAt && <p className={muted + ' text-xs'}>
              {expired ? (isKm ? 'បានផុតកំណត់នៅ ' : 'Expired on ') : (isKm ? 'ផុតកំណត់នៅ ' : 'Expires on ')}
              {new Date(currentStorePlan.expiresAt).toLocaleDateString(isKm ? 'km-KH' : 'en-US', {dateStyle:'medium'})}
            </p>}
          </>}
        </div>
        <div className="grid w-full grid-cols-2 rounded-xl bg-gray-100 p-1 sm:w-auto dark:bg-white/10">
          {(['monthly','annually'] as const).map(cycle => (
            <button key={cycle} aria-pressed={billingCycle === cycle} onClick={() => setBillingCycle(cycle)}
              className={'min-h-10 rounded-lg px-5 text-sm font-semibold ' + (billingCycle === cycle ? 'bg-white shadow-sm dark:bg-gray-700' : muted)}>
              {cycle === 'monthly' ? (isKm ? 'ប្រចាំខែ' : 'Monthly') : (isKm ? 'ប្រចាំឆ្នាំ' : 'Yearly')}
            </button>
          ))}
        </div>
      </div>
      {loading ? <p role="status">{t('loading')}</p> : !plans.length ? (
        <p role="status" className={panel + ' p-5 text-sm'}>
          {isKm ? 'មិនមានគម្រោងនៅពេលនេះទេ។' : 'No plans available right now.'}
          <button className="ml-3 font-semibold underline" onClick={fetchData}>{isKm ? 'សាកល្បងម្ដងទៀត' : 'Retry'}</button>
        </p>
      ) : <>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr))]">
          {plans.map(plan => {
            const selected = currentPlanId === plan._id;
            const free = plan.price === 0;
            const included = free && current?.price > 0 && !expired;
            const amount = getDisplayPrice(plan);
            const original = getOriginalPrice(plan);
            const savings = original && original > amount ? Math.round((1 - amount / original) * 100) : 0;
            return (
              <article key={plan._id} className={panel + ' flex min-w-0 flex-col p-5 ' + (selected && !expired ? 'ring-1 ring-[#E84C3D]' : '')}>
                <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                  <h3 className="break-words text-lg font-bold">{name(plan)}</h3>
                  {selected && <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-300">
                    {expired ? (isKm ? 'ផុតកំណត់' : 'Expired') : (isKm ? 'គម្រោងបច្ចុប្បន្ន' : 'Current plan')}
                  </span>}
                </div>
                <div className="mt-3 flex flex-wrap items-baseline gap-1.5">
                  <strong className="text-3xl font-bold tabular-nums">${amount}</strong>
                  <span className={muted + ' text-sm'}>/ {annual ? (isKm ? 'ឆ្នាំ' : 'year') : (isKm ? 'ខែ' : 'month')}</span>
                </div>
                {annual && <div className="mt-1 min-h-5 text-xs leading-5">
                  {savings > 0 && <><s className={muted}>${original}</s>
                    <span className="ml-2 font-semibold text-emerald-700 dark:text-emerald-400">{isKm ? 'សន្សំ' : 'Save'} {savings}%</span></>}
                </div>}
                <ul className="my-5 flex-1 space-y-2.5 border-t border-gray-100 pt-4 text-sm leading-6 text-gray-600 dark:border-white/10 dark:text-gray-300">
                  {planBenefits(plan, isKm).map(benefit => (
                    <li key={benefit} className="flex gap-2"><Check aria-hidden className="mt-1 shrink-0 text-emerald-600" size={16}/>{benefit}</li>
                  ))}
                </ul>
                <button disabled={startingCheckout || (free && selected) || included} onClick={() => handleUpgrade(plan._id)}
                  className={'min-h-11 w-full rounded-xl px-3 py-2 text-sm font-semibold disabled:cursor-default ' +
                    (free ? 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300' : 'bg-[#cf392e] text-white hover:bg-[#b83228] disabled:opacity-60')}>
                  {selected ? (free ? (isKm ? 'កំពុងប្រើ' : 'Active') : (isKm ? 'បន្តគម្រោង' : 'Renew plan'))
                    : included ? (isKm ? 'បានរួមបញ្ចូល' : 'Included')
                    : free ? (isKm ? 'ប្រើគម្រោងឥតគិតថ្លៃ' : 'Activate free plan') : t('upgrade_button')}
                </button>
              </article>
            );
          })}
        </div>
        <section className={panel + ' flex items-center gap-4 p-4 sm:px-5'}>
          <img src="/logo/aba-khqr.png" width={56} height={56} alt="ABA KHQR" className="shrink-0 rounded-md"/>
          <div>
            <h3 className="text-sm font-bold">ABA KHQR</h3>
            <p className={muted + ' mt-1 text-sm leading-6'}>
              {isKm ? 'ស្កេន KHQR ជាមួយ ABA Mobile ឬកម្មវិធីធនាគារដែលគាំទ្រ KHQR។' : 'Scan the KHQR code with ABA Mobile or another KHQR-compatible banking app.'}
            </p>
          </div>
        </section>
      </>}
    </div>
  );
}
