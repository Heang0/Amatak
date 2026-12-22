'use client';

import { MerchantPanel } from '@/components/dashboard/MerchantPanels';
import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { planBenefits } from '@/lib/planBenefits';
import { Check } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useRouter } from '@/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { openPaymentPreparationWindow } from '@/lib/openPaymentPreparationWindow';
import { clearAdminCache, getMyStore, getCachedAdminData, setCachedAdminData } from '@/lib/cache/adminCache';

interface Plan {
  _id: string;
  name: string;
  nameKm?: string;
  price: number;
  annualDiscountPercentage?: number;
  durationDays: number;
  maxCategories?: number;
  maxProducts?: number;
  maxOrders?: number;
}

export default function UpgradePlan() {
 const router = useRouter();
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
    const plan = plans.find(p => p._id === planId);
    if (plan && currentPlanId === planId && !expired) {
      return;
    }
    if (!storeId) {
      router.push('/admin/setup');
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
      const configured = Number(plan.annualDiscountPercentage);
      const fallback = plan.name === 'Premium' ? 30 : (plan.name === 'Pro' ? 20 : 0);
      const discountPercentage = Number.isFinite(configured) ? configured : fallback;
      return Number((plan.price * 12 * (1 - discountPercentage / 100)).toFixed(2));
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
  const daysLeft = currentStorePlan?.expiresAt ? Math.ceil((Date.parse(currentStorePlan.expiresAt)-Date.now())/86400000) : null;
  const annual = billingCycle === 'annually';
  const muted = 'text-gray-500 dark:text-gray-400';
  const panel = 'rounded-xl border border-gray-200/80 bg-white dark:border-white/[0.06] dark:bg-[#13161F]';

  return (
    <div className="space-y-3 text-gray-900 dark:text-white">
      <header className="mb-0">
        <AdminPageTitle>{t('title')}</AdminPageTitle>
        <p className={muted + ' mt-0.5 text-sm leading-6'}>
          {isKm ? 'ជ្រើសរើសគម្រោងដែលសមស្របសម្រាប់ហាងរបស់អ្នក។' : 'Compare limits and choose a plan for your store.'}
        </p>
      </header>
      {daysLeft !== null && daysLeft <= 7 && <p className="border-l-4 border-amber-500 bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
        {expired ? (isKm ? 'គម្រោងផុតកំណត់ហើយ' : 'Your plan has expired.') :
          isKm ? 'សូមបន្តគម្រោងក្នុងរយៈពេល '+daysLeft+' ថ្ងៃ' : 'Renew your plan within '+daysLeft+' days to keep paid features.'}
      </p>}
      {paid && <p role="status" className="border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
        {isKm ? 'ការទូទាត់បានជោគជ័យ។ គម្រោងរបស់អ្នកបានដំណើរការ។' : 'Payment successful. Your subscription is active.'}
      </p>}
      <div className={panel + ' flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4'}>
        <div className="min-w-0 text-sm leading-6">
          {storeData && <>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0">
              <strong className="text-base [overflow-wrap:anywhere]">{storeData.name}</strong>
              <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">· {name(current)}</span>
              <span className={expired
                ? 'rounded-full bg-red-100 px-2.5 py-1 text-sm font-extrabold text-red-700 dark:bg-red-950/50 dark:text-red-300'
                : 'rounded-full bg-emerald-100 px-2.5 py-1 text-sm font-extrabold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'}>
                {expired ? (isKm ? 'ផុតកំណត់' : 'Expired') : (isKm ? 'កំពុងប្រើ' : 'Active')}
              </span>
            </div>
            {currentStorePlan?.expiresAt && <p className={muted + ' text-xs'}>
              {expired ? (isKm ? 'បានផុតកំណត់នៅ ' : 'Expired on ') : (isKm ? 'ផុតកំណត់នៅ ' : 'Expires on ')}
              {new Date(currentStorePlan.expiresAt).toLocaleDateString(isKm ? 'km-KH-u-nu-latn' : 'en-US', {year:'numeric', month:'short', day:'numeric'})}
            </p>}
          </>}
        </div>
        <div className="grid w-full grid-cols-2 border border-gray-200 sm:w-auto dark:border-white/10">
          {(['monthly','annually'] as const).map(cycle => (
            <button key={cycle} aria-pressed={billingCycle === cycle} onClick={() => setBillingCycle(cycle)}
              className={'min-h-11 rounded-xl px-3 text-sm font-bold transition-colors sm:px-6 ' + (billingCycle === cycle ? 'bg-[#F97316] text-white' : muted + ' hover:bg-gray-50 dark:hover:bg-white/5')}>
              {cycle === 'monthly' ? (isKm ? 'ប្រចាំខែ' : 'Monthly') : (isKm ? 'ប្រចាំឆ្នាំ' : 'Yearly')}
            </button>
          ))}
        </div>
      </div>
      {loading ? <p role="status">{t('loading')}</p> : !plans.length ? (
        <p role="status" className={panel + ' p-5 text-sm'}>
          {isKm ? 'មិនមានគម្រោងនៅពេលនេះទេ។' : 'No plans available right now.'}
          <button className="ml-3 font-semibold underline rounded-xl" onClick={fetchData}>{isKm ? 'សាកល្បងម្ដងទៀត' : 'Retry'}</button>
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
              <article key={plan._id} className={panel + ' relative flex min-w-0 flex-col p-4 sm:p-5 ' + (plan.name === 'Pro' ? 'border-2 border-[#F97316]' : '') + (selected && !expired ? ' before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-[#F97316]' : '')}>
                {plan.name === 'Pro' && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#F97316] px-4 py-1 text-xs font-bold uppercase tracking-wide text-white">
                    {isKm ? 'ពេញនិយមបំផុត' : 'Most Popular'}
                  </div>
                )}
                <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold [overflow-wrap:anywhere]">{name(plan)}</h2>
                  {selected && <span className="bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-300">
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
                <ul className="my-5 flex-1 space-y-2.5 border-t border-gray-200/80 pt-4 text-sm leading-6 text-gray-600 dark:border-white/10 dark:text-gray-300">
                  {planBenefits(plan, isKm).map(benefit => (
                    <li key={benefit} className="flex gap-2"><Check aria-hidden className="mt-1 shrink-0 text-emerald-600" size={16}/>{benefit}</li>
                  ))}
                </ul>
                <button disabled={startingCheckout || (free && selected) || included || (selected && !expired)} onClick={() => handleUpgrade(plan._id)}
                  className={'min-h-11 w-full rounded-xl px-3 py-2 text-sm font-bold transition-colors disabled:cursor-default ' +
                    (free ? 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300' : 'bg-[#F97316] text-white hover:bg-orange-700 disabled:opacity-60')}>
                  {selected && !expired ? (free ? (isKm ? 'កំពុងប្រើ' : 'Active') : (isKm ? 'កំពុងប្រើប្រាស់' : 'Currently active'))
                    : selected ? (isKm ? 'បន្តគម្រោង' : 'Renew plan')
                    : included ? (isKm ? 'បានរួមបញ្ចូល' : 'Included')
                    : free ? (isKm ? 'ប្រើគម្រោងឥតគិតថ្លៃ' : 'Activate free plan') : t('upgrade_button')}
                </button>
              </article>
            );
          })}
        </div>
        <section className={panel + ' p-5 sm:px-6'}>
          <h2 className="mb-4 text-sm font-bold">{isKm ? 'វិធីទូទាត់' : 'Payment method'}</h2>
          <label className="flex cursor-pointer items-center gap-4 rounded-2xl border border-[#F97316] bg-[#F97316]/[0.06] px-4 py-3 shadow-sm ring-1 ring-[#F97316] transition-all dark:border-[#F97316] dark:bg-[#F97316]/10 dark:ring-[#F97316]">
            <input type="radio" checked readOnly className="hidden" />
            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[#F97316]">
              <div className="h-2.5 w-2.5 rounded-full bg-[#F97316]" />
            </div>
            <div className="flex h-[59px] w-[88px] shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
              <img src="/logo/aba-khqr.png" alt="ABA KHQR" className="h-[51px] w-[80px] object-contain" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">ABA KHQR</h3>
              <p className={muted + ' mt-1 text-xs leading-5'}>
                {isKm ? 'ស្កេន KHQR ជាមួយ ABA Mobile ឬកម្មវិធីធនាគារដែលគាំទ្រ KHQR។' : 'Scan the KHQR code with ABA Mobile or another KHQR-compatible banking app.'}
              </p>
            </div>
          </label>
        </section>
      </>}
      {storeData && <MerchantPanel kind="payments" version={Number(paid)} />}
    </div>
  );
}
