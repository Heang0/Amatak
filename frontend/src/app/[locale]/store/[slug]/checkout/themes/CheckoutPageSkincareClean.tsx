'use client';

import { useBannerPromo } from '@/lib/hooks/useBannerPromo';
import { promoErrorMessage } from '@/lib/promoError';
import { getTelegramOrderContact } from '@/lib/telegramCheckout';

import { useCheckoutStore } from "@/components/store/CheckoutStoreProvider";
import { usePaymentPolling } from '@/hooks/usePaymentPolling';
import { isStorePath, storePath } from '@/lib/storePath';
import { readPendingCart, removePendingCart, savePendingCart } from '@/lib/pendingCartPayment';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { useRef, useState, useEffect, useEffectEvent } from 'react';
import { type CartItem, useCartStore } from '@/lib/store/useCartStore';
import { TelegramDeliveryDetails, useTelegramDelivery } from '@/components/store/TelegramDeliveryDetails';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import Link from 'next/link';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import CheckoutLoading from '../loading';
import { loadCheckoutStore, type CheckoutStore } from '@/lib/checkoutStore';
import { ChevronLeft, Truck, ShoppingBag, MapPin, LockKeyhole, Pencil, Minus, Plus, Trash2, Loader2 } from 'lucide-react';
import BakongKHQRModal from '@/components/payment/BakongKHQRModal';
import type AddressSelectComponent from '@/components/store/themes/AddressSelect';
import { appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';
import { isTelegramCheckout, openTelegramCheckout } from '@/lib/telegramCheckout';
import { openPaymentPreparationWindow } from '@/lib/openPaymentPreparationWindow';

const AddressSelect = dynamic(() => import('@/components/store/themes/AddressSelect'), {
  loading: () => <div className="h-11 animate-pulse rounded border" />,
}) as typeof AddressSelectComponent;
interface Commune { name_en: string; name_km: string }
interface District extends Commune { communes: Commune[] }
interface Province extends Commune { districts: District[] }

function savePendingPayment(slug: string, payment: object) {
  savePendingCart(slug, payment);
}

function readPendingPayment(slug: string) {
  return readPendingCart(slug);
}

type ProductOptions = { stock?: number; variants?: { name: string; options: string[] }[] };

function ItemEditor({ item, km, close }: {
  item: CartItem; km: boolean; close: (changed: boolean) => void;
}) {
  const { items, editItem, removeItem } = useCartStore();
  const [count, setCount] = useState(item.quantity);
  const [choices, setChoices] = useState(item.selectedVariants || {});
  const [product, setProduct] = useState<ProductOptions>();
  const [failed, setFailed] = useState(false);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch((process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000') + '/api/products/' + encodeURIComponent(item.productId) + '?imageMode=url',
      { signal: controller.signal, cache: 'no-store' })
      .then(res => { if (!res.ok) throw new Error(); return res.json(); })
      .then(setProduct)
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [item.productId]);

  const variants = product?.variants || [];
  const others = items.reduce((sum, row) =>
    row.productId === item.productId && row.cartItemId !== item.cartItemId ? sum + row.quantity : sum, 0);
  const max = (product?.stock ?? item.stock ?? Infinity) - others;
  const complete = variants.every(v => v.options.includes(choices[v.name]));
  function save() {
    const selected = Object.fromEntries(variants.map(v => [v.name, choices[v.name]]));
    if (editItem(item.cartItemId, count, selected, product?.stock)) close(true);
    else setInvalid(true);
  }

  return (
    <div className="mt-3 grid gap-3 rounded-xl bg-[var(--wash)] p-3 text-sm">
      {variants.map(v => (
        <fieldset key={v.name} className="min-w-0">
          <legend className="mb-2 font-medium">{v.name}</legend>
          <div className="flex flex-wrap gap-2">
            {v.options.map(option => (
              <button type="button" key={option} aria-pressed={choices[v.name] === option}
                onClick={() => setChoices({ ...choices, [v.name]: option })}
                className={'max-w-full rounded-lg border border-[var(--line)] px-3 py-2 [overflow-wrap:anywhere] ' +
                  (choices[v.name] === option ? 'skin-cta' : 'bg-[var(--paper)]')}>
                {option}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center rounded-xl border border-[var(--line)] bg-[var(--paper)]">
          <button type="button" aria-label={km ? 'បន្ថយចំនួន' : 'Decrease quantity'} disabled={count <= 1}
            className="grid size-10 place-items-center disabled:opacity-30" onClick={() => setCount(count - 1)}><Minus size={16} /></button>
          <output className="min-w-7 text-center font-semibold">{count}</output>
          <button type="button" aria-label={km ? 'បង្កើនចំនួន' : 'Increase quantity'} disabled={count >= max}
            className="grid size-10 place-items-center disabled:opacity-30" onClick={() => setCount(count + 1)}><Plus size={16} /></button>
        </div>
        <button type="button" className="flex items-center gap-1 py-2 text-red-600 dark:text-red-400"
          onClick={() => { removeItem(item.cartItemId); close(true); }}>
          <Trash2 size={15} />{km ? 'លុប' : 'Remove'}
        </button>
      </div>
      {failed ? <p role="alert">{km ? 'មិនអាចផ្ទុកផលិតផលបានទេ។ សូមព្យាយាមម្តងទៀត។' : 'Could not load product. Close and try again.'}</p>
        : !product ? <p role="status">{km ? 'កំពុងផ្ទុក…' : 'Loading…'}</p>
        : (invalid || count > max) && <p role="alert">{km ? 'ស្តុកមិនគ្រប់គ្រាន់' : 'Not enough stock'}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="rounded-xl border border-[var(--line)] py-2.5" onClick={() => close(false)}>{km ? 'បោះបង់' : 'Cancel'}</button>
        <button type="button" className="skin-cta rounded-xl py-2.5 font-semibold disabled:opacity-40"
          disabled={!product || !complete || count > max} onClick={save}>{km ? 'រក្សាទុក' : 'Save'}</button>
      </div>
    </div>
  );
}

export default function CheckoutPageSkincareClean({ params }: { params: { slug: string, locale: string } }) {
  const sharedStore = useCheckoutStore();
  const { items, getTotalPrice, clearCart, _hasHydrated } = useCartStore();
  const user = useCustomerAuthStore((state) => state.customerInfo);
  const delivery = useTelegramDelivery(user);
  const restrictedTelegramCustomer = !!user &&
    'merchantTelegramCustomer' in user &&
    user.merchantTelegramCustomer === true;

  const canUseSavedAddresses = !!user &&
    !restrictedTelegramCustomer &&
    !isTelegramCheckout();
  const setCustomerInfo = useCustomerAuthStore((state) => state.setCustomerInfo);
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [cancellingPayment, setCancellingPayment] = useState(false);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [store, setStore] = useState<CheckoutStore | null>(null);
  const [storeFailed, setStoreFailed] = useState(false);
  const [storeRetry, setStoreRetry] = useState(0);
  const [qrData, setQrData] = useState<{ qrString?: string; paymentUrl?: string; expiresIn?: number; md5: string; orderId: string; totalAmount: number; currency: string; deepLink?: string; directCheckout?: boolean } | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<'IDLE' | 'PENDING' | 'PAID' | 'FAILED'>('IDLE');
  const hostedPayment = useRef<{
    slug: string; orderId: string; md5: string; popup: Window | null;
  } | null>(null);
  const [telegramPaymentUrl, setTelegramPaymentUrl] = useState<string | null>(null);
  const paymentMethod = 'KHQR';

  // Checkout State
  const savedAddress = canUseSavedAddresses ? (user?.addresses?.find(a => a.isDefault) || user?.addresses?.[0]) : undefined;
  const [enteredName, setGuestName] = useState(delivery.initial?.name);
  const [enteredPhone, setGuestPhone] = useState(delivery.initial?.phone);
  const [enteredAddress, setGuestAddress] = useState(delivery.initial?.address);
  const guestName = enteredName ?? savedAddress?.recipientName ?? user?.name ?? '';
  const guestPhone = enteredPhone ?? savedAddress?.phoneNumber ?? user?.phone ?? '';
  const guestAddress = enteredAddress ?? savedAddress?.addressString ?? user?.address ?? '';
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [deliveryRefresh, setDeliveryRefresh] = useState(0);
  const [tempName, setTempName] = useState('');
  const [tempPhone, setTempPhone] = useState('');

  // Geo Data State
  const [geoData, setGeoData] = useState<Province[]>([]);
  const [tempProvince, setTempProvince] = useState<Province | null>(null);
  const [tempDistrict, setTempDistrict] = useState<District | null>(null);
  const [tempCommune, setTempCommune] = useState<Commune | null>(null);
  const [tempStreet, setTempStreet] = useState('');
  const [deliveryPartner, setDeliveryPartner] = useState('J&T Express');
  const [deliveryNote, setDeliveryNote] = useState('');

  // Promo State
  const [editor, setEditing] = useState<{ id: string; items: CartItem[] } | null>(null);
  const editing = editor?.items === items ? editor.id : null;
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState<{ code: string; amount: number; items: CartItem[] } | null>(null);
  const appliedPromo = promo?.items === items ? promo.code : null;
  const discountAmount = promo?.items === items ? promo.amount : 0;
  const [validationError, setPromoError] = useState('');
  const promoError = promo && promo.items !== items
    ? (params.locale === 'km' ? 'សូមប្រើលេខកូដម្តងទៀតបន្ទាប់ពីកែប្រែ។' : 'Your bag changed. Apply your code again.')
    : validationError;
  const [applyingPromo, setApplyingPromo] = useState(false);

  const searchParams = useSearchParams();
  const isKm = params.locale === 'km';
  const pathname = usePathname();
  const homePath = (isKm ? '' : '/en') + (isStorePath(pathname, params.slug) ? storePath(params.slug) : '');

  const text = {
    checkout: isKm ? 'ការទូទាត់' : 'CHECKOUT',
    fillGuest: isKm ? 'សូមបំពេញព័ត៌មានទំនាក់ទំនងទាំងអស់ដើម្បីបន្ត។' : 'Please fill in all contact details to proceed.',
    createOrderError: isKm ? 'មានបញ្ហាក្នុងការបង្កើតការបញ្ជាទិញ' : 'Error creating order',
    telegramRequired: isKm ? 'ហាងនេះត្រូវភ្ជាប់ Telegram មុនពេលទទួលការបញ្ជាទិញ។' : 'This store must connect Telegram before accepting orders.',
    sessionExpired: isKm ? 'សម័យចូលប្រើរបស់អ្នកត្រូវបានបដិសេធ ហើយអ្នកត្រូវបានចេញពីគណនី។ សូមចូលគណនីម្ដងទៀត ឬសាកល្បងបញ្ជាទិញជាភ្ញៀវ។' : 'Your storefront session was rejected and you have been signed out. Sign in again or retry checkout as a guest.',
    guestDetails: isKm ? 'អាសយដ្ឋានដឹកជញ្ជូន' : 'SHIPPING ADDRESS',
    fullName: isKm ? 'ឈ្មោះពេញ' : 'Full Name',
    phoneNumber: isKm ? 'លេខទូរស័ព្ទ' : 'Phone Number',
    deliveryAddress: isKm ? 'អាសយដ្ឋានលម្អិត' : 'Detailed Address (House / Street)',
    deliveryPartners: isKm ? 'ជម្រើសដឹកជញ្ជូន' : 'DELIVERY OPTION',
    deliveryNote: isKm ? 'ចំណាំពីការដឹកជញ្ជូន' : 'DELIVERY NOTE (OPTIONAL)',
    deliveryNotePlaceholder: isKm ? 'ឧទាហរណ៍: ផ្ទះជាន់ផ្ទាល់ដី ជាដើម' : 'Ex: Leave at front door / Ground floor',
    paymentMethod: isKm ? 'វិធីសាស្ត្រទូទាត់' : 'PAYMENT METHOD',
    acceptedPaymentMethods: isKm ? 'ជ្រើសរើសវិធីទូទាត់ប្រាក់' : 'Select payment option',
    instantApproval: isKm ? 'អនុម័តភ្លាមៗ' : 'Instant Approval',
    bakongPayment: isKm ? 'ស្កេនដើម្បីទូទាត់តាមកម្មវិធីធនាគារណាមួយ' : 'Scan to pay with any banking app',
    bakongApp: isKm ? 'កម្មវិធីបាគង' : 'Bakong App',
    bakongAppDesc: isKm ? 'ចុចដើម្បីបើកកម្មវិធីបាគងដោយផ្ទាល់' : 'Tap to pay directly with Bakong',
    mobileOnly: isKm ? 'សម្រាប់តែទូរស័ព្ទដៃ' : 'Mobile Only',
    totalProduct: isKm ? 'តម្លៃទំនិញសរុប' : 'Subtotal',
    discount: isKm ? 'បញ្ចុះតម្លៃ' : 'Discount',
    totalAfterDiscount: isKm ? 'សរុបក្រោយបញ្ចុះតម្លៃ' : 'After Discount',
    deliveryFee: isKm ? 'ថ្លៃដឹកជញ្ជូន' : 'Delivery Fee',
    grandTotal: isKm ? 'តម្លៃសរុបទាំងអស់' : 'GRAND TOTAL',
    onlinePaymentsUnavailable: isKm ? 'មិនអាចទូទាត់តាមអនឡាញបានទេ' : 'Online Payments Unavailable',
    freePlanMessage: isKm
      ? 'ហាងនេះមិនអាចទទួលការទូទាត់តាមអនឡាញបានទេ។ ដាក់ការបញ្ជាទិញរបស់អ្នក ហើយហាងនឹងទាក់ទងមកអ្នក ដើម្បីរៀបចំការទូទាត់។'
      : 'This store cannot accept online payments. Place your order and the store will contact you to arrange payment.',
    processing: isKm ? 'កំពុងដំណើរការ...' : 'PROCESSING...',
    cancelPaymentError: isKm ? 'មិនអាចបោះបង់ការទូទាត់បានទេ។ សូមព្យាយាមម្តងទៀត។' : 'Could not cancel this payment. Please try again.',
    checkoutBtn: isKm ? 'បញ្ជាទិញ' : 'PLACE ORDER',
  };

  const deliveryOptions = [
    { id: 'J&T Express', name: isKm ? 'ក្រុមហ៊ុន J&T Express' : 'J&T Express', logo: '/logo/J&T.webp', desc: isKm ? 'ដឹកជញ្ជូនទូទាំង ២៥ ខេត្ត-ក្រុង' : 'Delivery across Cambodia', fee: 0 },
    { id: 'VET Express', name: isKm ? 'វីរៈប៊ុនថាំ (VET)' : 'VET Express', logo: '/logo/VET.png', desc: isKm ? 'ដឹកជញ្ជូនទូទាំង ២៥ ខេត្ត-ក្រុង' : 'Delivery across Cambodia', fee: 0 },
    { id: 'Grab', name: isKm ? 'ហ្គ្រេប (Grab Express)' : 'Grab Express', logo: '/logo/Grab.png', desc: isKm ? 'ដឹកជញ្ជូនរហ័សក្នុងក្រុង' : 'Fast Delivery in City', fee: 0 },
  ];

  const totalProduct = getTotalPrice();

  const feeFor = (partnerFee: number) => {
    const delivery = store?.deliverySettings;
    const threshold = delivery?.freeDeliveryThreshold ?? 0;
    if (delivery?.isFreeDeliveryEnabled && threshold > 0 && totalProduct >= threshold) return 0;
    return partnerFee || delivery?.standardDeliveryFee || 0;
  };
  const currentDeliveryFee = feeFor(deliveryOptions.find(option => option.id === deliveryPartner)?.fee ?? 0);
  const discount = discountAmount;
  const totalAfterDiscount = totalProduct - discount;
  const grandTotal = totalAfterDiscount + currentDeliveryFee;

  useEffect(() => {
    let current = true;
    setStoreFailed(false);
    if (sharedStore) {
      setStoreId(sharedStore._id);
      setStore(sharedStore);
      return;
    }
    loadCheckoutStore(params.slug).then(data => {
      if (!current) return;
      setStoreId(data._id);
      setStore(data);
    }).catch(() => { if (current) setStoreFailed(true); });
    return () => { current = false; };
  }, [params.slug, storeRetry, sharedStore]);

  useEffect(() => {
    if (!isAddressModalOpen || geoData.length) return;
    fetch('/data/cambodia_geo.json', { cache: 'force-cache' })
      .then(res => res.json())
      .then(data => setGeoData(data))
      .catch(console.error);
  }, [isAddressModalOpen, geoData.length]);

  const handleApplyPromo = async (code = promoInput) => {
    if (!code.trim()) return;
    setApplyingPromo(true);
    setPromoError('');
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/promos/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId,
          code,
          orderValue: totalProduct,
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      setPromo({ code: data.code, amount: data.discountAmount, items });
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(text.createOrderError);
      setPromoError(promoErrorMessage(err.message, isKm));
      setPromo(null);
    } finally {
      setApplyingPromo(false);
    }
  };

  useBannerPromo(storeId, _hasHydrated && items.length > 0 && !promoInput && !appliedPromo, code => {
    setPromoInput(code);
    void handleApplyPromo(code);
  });

  const placingOrder = useRef(false);
  const handleCheckout = async () => {
    if (placingOrder.current || loading || paymentStatus === 'PENDING') return;
    if (applyingPromo) return;
    if (!guestName || !guestPhone || !guestAddress) {
      alert(text.fillGuest);
      return;
    }

    if (!storeId || items.length === 0) return;

    const freePlanCheckout = store?.plan?.planId?.price === 0;
    const inTelegram = isTelegramCheckout();

    setTelegramPaymentUrl(null);
    placingOrder.current = true;
    const paymentWindow = freePlanCheckout || inTelegram ? null : openPaymentPreparationWindow(params.locale, 'store');
    setLoading(true);
    try {
      const orderData = {
        telegramInitData: getTelegramOrderContact(),
        storeId,
        items: items.map(i => ({
          productId: i.productId,
          quantity: i.quantity,
          price: i.price,
          selectedVariants: i.selectedVariants
        })),
        totalAmount: grandTotal,
        subtotal: totalProduct,
        deliveryPartner,
        deliveryFee: currentDeliveryFee,
        deliveryNote,
        promoCode: appliedPromo,
        guestInfo: { name: guestName, phone: guestPhone, address: guestAddress },
        paymentMethod: freePlanCheckout ? 'CASH' : paymentMethod
      };

      const endpoint = user ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders` : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders/guest`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user) headers['Authorization'] = `Bearer ${user.token}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(orderData),
      });

      const data = await res.json().catch(() => ({ message: `Request failed (${res.status})` }));
      if (!res.ok) {
        if ((res.status === 401 || (res.status === 403 && data.code === 'STORE_SESSION_MISMATCH')) && user) {
          useCustomerAuthStore.getState().logout();
          throw new Error(text.sessionExpired);
        }
        if (data.code === 'FREE_PLAN_TELEGRAM_REQUIRED') throw new Error(text.telegramRequired);
        throw new Error(data.message || text.createOrderError);
      }

      if (data.freePlanOrder) {
        paymentWindow?.close();
        setLoading(false);
        removePendingCart(params.slug);
        clearCart();
        window.location.assign(appendThemeParams(`${homePath}/orders/${data.orderId}`, searchParams));
        return;
      }

      setLoading(false);
      // Prefer CutLuy's hosted checkout even when it also supplies raw QR data.
      const directCheckout = Boolean(data.paymentUrl);
      if (directCheckout && (typeof data.paymentUrl !== 'string' || !/^https:\/\//i.test(data.paymentUrl))) {
        throw new Error('Invalid HTTPS payment URL');
      }
      setPaymentStatus('PENDING');
      savePendingPayment(params.slug, { ...data, directCheckout });
      pollPaymentStatus(data.orderId, data.md5, data.expiresIn, directCheckout, paymentWindow);
      if (directCheckout) {
        if (inTelegram) {
          setTelegramPaymentUrl(data.paymentUrl);
          openTelegramCheckout(data.paymentUrl);
          return;
        }
        if (paymentWindow && !paymentWindow.closed) {
          paymentWindow.location.replace(data.paymentUrl);
          paymentWindow.focus();
        } else {
          window.location.assign(data.paymentUrl);
        }
        return;
      }
      paymentWindow?.close();
      setQrData(data);

    } catch (cause) {
      paymentWindow?.close();
      const err = cause instanceof Error ? cause : new Error(text.createOrderError);
      console.error(err);
      alert(err.message || text.createOrderError);
      setLoading(false);
    } finally {
      placingOrder.current = false;
    }
  };

  const { startPolling, clearPolling } = usePaymentPolling();

  const handleCancelPending = async () => {
    if (cancellingPayment) return;
    const confirmed = window.confirm(isKm
      ? 'តើអ្នកចង់បោះបង់ការទូទាត់នេះមែនទេ?'
      : 'Cancel this payment?');
    if (!confirmed) return;

    const pending = hostedPayment.current;
    if (!pending?.orderId || !pending.md5 || pending.slug !== params.slug) {
      alert(text.cancelPaymentError);
      return;
    }
    setCancellingPayment(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders/${pending.orderId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ md5: pending.md5 }),
      });
      const data = await res.json().catch(() => ({}));
      if (hostedPayment.current !== pending) return;
      if (data.status === 'PAID') {
        clearPolling();
        setPaymentStatus('PAID');
        setLoading(false);
        removePendingCart(params.slug);
        clearCart();
        router.push(appendThemeParams(homePath + '/orders/' + pending.orderId, searchParams));
        return;
      }
      if (!res.ok || data?.status !== 'FAILED') {
        throw new Error(data.message || text.cancelPaymentError);
      }
    } catch (cause) {
      const error = cause instanceof Error ? cause : new Error(text.cancelPaymentError);
      alert(error.message || text.cancelPaymentError);
      return;
    } finally {
      setCancellingPayment(false);
    }

    hostedPayment.current = null;
    clearPolling();
    try {
      if (pending.popup && !pending.popup.closed) pending.popup.close();
    } catch { /* External browsers may prevent closing the payment tab. */ }
    setTelegramPaymentUrl(null);
    removePendingCart(params.slug);
    setQrData(null);
    setPaymentStatus('IDLE');
    setLoading(false);
    window.alert(isKm
      ? 'បានបោះបង់ការបញ្ជាទិញនៅ Amatak។ សូមបិទទំព័រទូទាត់ដែលនៅបើក ហើយកុំបង់ប្រាក់តាម QR ចាស់។ បើបានបង់រួច សូមទាក់ទងហាង។'
      : 'Order cancelled in Amatak. Close any open payment page. Do not pay the old QR, even if it still scans. If already charged, contact the store.');
  };

  const pollPaymentStatus = (orderId: string, md5: string, expiresIn = 300, directCheckout = false, popup: Window | null = null) => {
    const previous = hostedPayment.current;
    hostedPayment.current = directCheckout ? {
      slug: params.slug, orderId, md5,
      popup: popup ?? (previous?.slug === params.slug && previous.orderId === orderId && previous.md5 === md5 ? previous.popup : null),
    } : null;
    startPolling(orderId, md5, Math.max(1, expiresIn) * 1000 + 5000, () => {
      hostedPayment.current = null;
      setPaymentStatus('PAID');
      setLoading(false);
      if (directCheckout) {
        removePendingCart(params.slug);
        clearCart();
        router.push(appendThemeParams(homePath + '/orders/' + orderId, searchParams));
      }
    }, () => {
      setPaymentStatus('FAILED');
      setLoading(false);
      removePendingCart(params.slug);
    });
  };

  const handleClosePayment = async () => {
    if (!qrData) return;

    if (paymentStatus !== 'PENDING' && paymentStatus !== 'FAILED') {
      clearPolling();
      setQrData(null);
      setPaymentStatus('IDLE');
      setLoading(false);
      removePendingCart(params.slug);
      return;
    }

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders/${qrData.orderId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ md5: qrData.md5 }),
      });
      const data = await res.json();

      if (data.status === 'PAID') {
        clearPolling();
        setPaymentStatus('PAID');
        setLoading(false);
        return;
      }

      if (!res.ok) {
        throw new Error(data.message || text.cancelPaymentError);
      }

      clearPolling();
      setQrData(null);
      setPaymentStatus('IDLE');
      setLoading(false);
      removePendingCart(params.slug);
    } catch (cause) {
      const error = cause instanceof Error ? cause : new Error(text.cancelPaymentError);
      console.error('Payment cancellation failed', error);
      alert(error.message || text.cancelPaymentError);
    }
  };


  const restorePayment = useEffectEvent(() => {
    const callbackOrderId = searchParams.get('reference_id');
    const callbackPaymentId = searchParams.get('payment_id');
    if (callbackOrderId && /^[a-f0-9]{24}$/i.test(callbackOrderId) && callbackPaymentId && callbackPaymentId.length <= 128) {
      const callbackData = {
        orderId: callbackOrderId,
        md5: callbackPaymentId,
        expiresIn: 300,
        directCheckout: true,
      };
      savePendingPayment(params.slug, callbackData);
      setPaymentStatus('PENDING');
      pollPaymentStatus(callbackData.orderId, callbackData.md5, callbackData.expiresIn, true);

      const returnUrl = new URL(window.location.href);
      returnUrl.searchParams.delete('status');
      returnUrl.searchParams.delete('payment_id');
      returnUrl.searchParams.delete('reference_id');
      router.replace(`${returnUrl.pathname}${returnUrl.search}${returnUrl.hash}`, { scroll: false });
    } else {
      const data = readPendingPayment(params.slug);
      if (!data) return;
      if (!data.directCheckout) setQrData(data);
      else if (isTelegramCheckout() && 'paymentUrl' in data && typeof data.paymentUrl === 'string' && /^https:\/\//i.test(data.paymentUrl)) {
        setTelegramPaymentUrl(data.paymentUrl);
      }
      setPaymentStatus('PENDING');
      pollPaymentStatus(data.orderId, data.md5, data.expiresIn, Boolean(data.directCheckout));
    }
  });
  useEffect(() => {
    const frame = requestAnimationFrame(() => restorePayment());
    return () => cancelAnimationFrame(frame);
  }, [params.slug, searchParams]);

  if (!_hasHydrated) return <CheckoutLoading />;
  if (_hasHydrated && items.length === 0 && !readPendingCart(params.slug)) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[60vh] px-4 text-center bg-white dark:bg-[#111111]">
        <div className="w-24 h-24 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-6">
          <svg className="w-12 h-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">{isKm ? 'កន្ត្រករបស់អ្នកទទេ' : 'Your cart is empty'}</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-8">{isKm ? 'អ្នកមិនទាន់មានទំនិញក្នុងកន្ត្រកនៅឡើយទេដើម្បីធ្វើការទូទាត់។' : 'You have no items in your cart to checkout.'}</p>
        <Link
          href={appendThemeParams(homePath || '/', searchParams)}
          className="skin-cta rounded-xl px-6 py-3 font-semibold"
        >
          {isKm ? 'ត្រលប់ទៅទិញទំនិញវិញ' : 'Return to Shopping'}
        </Link>
      </div>
    );
  }

  const provinceOptions = geoData.map((p) => ({ value: p, label: isKm ? p.name_km : p.name_en }));
  const districtOptions = tempProvince ? tempProvince.districts.map((d) => ({ value: d, label: isKm ? d.name_km : d.name_en })) : [];
  const communeOptions = tempDistrict ? tempDistrict.communes.map((c) => ({ value: c, label: isKm ? c.name_km : c.name_en })) : [];

  const modalsJsx = (
    <>
      {loading && !qrData && (
        <div role="status" aria-live="polite" className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="flex w-full max-w-xs flex-col items-center gap-3 rounded-2xl border border-gray-200 bg-white px-6 py-7 text-center shadow-xl dark:border-white/10 dark:bg-[#111318]">
            <Loader2 className="h-9 w-9 animate-spin text-gray-900 dark:text-white" strokeWidth={2.25} />
            <p className="text-base font-bold text-gray-900 dark:text-white">
              {isKm ? 'កំពុងដំណើរការ...' : 'Processing...'}
            </p>
            <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              {isKm ? 'កំពុងបង្កើត QR Code សម្រាប់ការទូទាត់ សូមរង់ចាំបន្តិច។' : 'Generating your KHQR code, please wait a moment.'}
            </p>
          </div>
        </div>
      )}
      {loading && !qrData && paymentStatus !== 'PENDING' && (
        <div role="status" aria-live="polite" className="fixed inset-0 z-[9999] grid place-items-center bg-black/30 p-5">
          <div className="rounded-2xl bg-white px-8 py-6 text-center text-gray-900 shadow-xl dark:bg-gray-900 dark:text-white">
            <div aria-hidden="true" className="mx-auto mb-3 h-8 w-8 rounded-full border-4 border-orange-100 border-t-orange-500 motion-safe:animate-spin" />
            <strong className="text-base leading-8">{text.processing}</strong>
            <p className="mt-1 text-sm leading-6">{isKm ? 'សូមរង់ចាំបន្តិច។' : 'Please wait a moment.'}</p>
          </div>
        </div>
      )}
      {!qrData && paymentStatus === 'PENDING' && (
        <div role="status" className="fixed top-4 left-4 right-4 z-[9998] mx-auto flex max-w-xl flex-col items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-center text-sm text-gray-700 shadow-lg dark:border-white/10 dark:bg-[#111318] dark:text-gray-200 sm:flex-row sm:justify-between sm:text-left">
          {telegramPaymentUrl && (
            <button type="button" className="skin-cta shrink-0 rounded-lg px-4 py-2 font-semibold"
              onClick={() => openTelegramCheckout(telegramPaymentUrl)}>
              {isKm ? 'បើកទំព័រទូទាត់' : 'Open payment page'}
            </button>
          )}
          <span className="min-w-0 break-words">
            {isKm ? 'កំពុងរង់ចាំការបញ្ជាក់ការទូទាត់...' : 'Waiting for payment confirmation...'}
          </span>
          <button
            type="button"
            disabled={cancellingPayment}
            onClick={handleCancelPending}
            className="shrink-0 whitespace-nowrap rounded-lg bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-50 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-950"
          >
            {cancellingPayment ? (isKm ? 'កំពុងបោះបង់...' : 'Cancelling...') : (isKm ? 'បោះបង់' : 'Cancel')}
          </button>
        </div>
      )}
      {!qrData && paymentStatus === 'FAILED' && (
        <div role="alert" className="fixed top-4 left-1/2 z-[9998] -translate-x-1/2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 shadow-lg dark:bg-red-950 dark:text-red-200">
          {isKm ? 'ការទូទាត់បានបរាជ័យ ឬផុតកំណត់។ សូមព្យាយាមម្តងទៀត។' : 'Payment failed or expired. Please try placing the order again.'}
        </div>
      )}
      {qrData && (
        <BakongKHQRModal
          qrString={qrData.qrString}
          paymentUrl={qrData.paymentUrl}
          deepLink={qrData.deepLink}
          expiresIn={qrData.expiresIn}
          amount={qrData.totalAmount}
          currency={qrData.currency}
          merchantName={store?.name || "Amatak Merchant"}
          isPaid={paymentStatus === 'PAID'}
          isFailed={paymentStatus === 'FAILED'}
          locale={params.locale}
          onClose={handleClosePayment}
          onSuccessClose={() => { clearPolling(); setQrData(null); removePendingCart(params.slug); clearCart(); router.push(appendThemeParams(homePath + '/orders/' + qrData.orderId, searchParams)); }}
        />
      )}
      {isAddressModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
          <div className="w-full max-w-md bg-white dark:bg-[#111318] p-6 border border-gray-200 dark:border-white/10 max-h-[90dvh] overflow-y-auto rounded-2xl shadow-2xl space-y-5">
            <h2 className="text-lg font-black  text-gray-900 dark:text-white pb-3 border-b border-gray-100 dark:border-white/10">
              {isKm ? 'បញ្ចូលអាសយដ្ឋានថ្មី' : 'ENTER NEW ADDRESS'}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm leading-6 font-medium text-gray-700 dark:text-gray-300 mb-1.5">{isKm ? 'ឈ្មោះពេញ' : 'Full Name'}</label>
                <input
                  type="text"
                  value={tempName}
                  onChange={e => setTempName(e.target.value)}
                  className="w-full h-10 px-3 py-1.5 text-base font-normal bg-white dark:bg-[#111318] text-gray-900 dark:text-white border border-gray-300 dark:border-white/15 focus:border-black dark:focus:border-white rounded-xl outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-sm leading-6 font-medium text-gray-700 dark:text-gray-300 mb-1.5">{isKm ? 'លេខទូរស័ព្ទ' : 'Phone Number'}</label>
                <input
                  type="tel"
                  value={tempPhone}
                  onChange={e => setTempPhone(e.target.value)}
                  className="w-full h-10 px-3 py-1.5 text-base font-normal bg-white dark:bg-[#111318] text-gray-900 dark:text-white border border-gray-300 dark:border-white/15 focus:border-black dark:focus:border-white rounded-xl outline-none transition-all"
                />
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm leading-6 font-medium text-gray-700 dark:text-gray-300 mb-1.5">{isKm ? 'រាជធានី / ខេត្ត' : 'Province'}</label>
                  <AddressSelect
                    options={provinceOptions}
                    value={tempProvince ? { value: tempProvince, label: isKm ? tempProvince.name_km : tempProvince.name_en } : null}
                    onChange={(selected) => {
                      setTempProvince(selected?.value ?? null);
                      setTempDistrict(null);
                      setTempCommune(null);
                    }}
                    placeholder={isKm ? "ជ្រើសរើសខេត្ត" : "Select Province"}
                  />
                </div>
                {tempProvince && (
                  <div>
                    <label className="block text-sm leading-6 font-medium text-gray-700 dark:text-gray-300 mb-1.5">{isKm ? 'ក្រុង / ស្រុក / ខណ្ឌ' : 'District'}</label>
                    <AddressSelect
                      options={districtOptions}
                      value={tempDistrict ? { value: tempDistrict, label: isKm ? tempDistrict.name_km : tempDistrict.name_en } : null}
                      onChange={(selected) => {
                        setTempDistrict(selected?.value ?? null);
                        setTempCommune(null);
                      }}
                      placeholder={isKm ? "ជ្រើសរើសស្រុក" : "Select District"}
                    />
                  </div>
                )}
                {tempDistrict && (
                  <div>
                    <label className="block text-sm leading-6 font-medium text-gray-700 dark:text-gray-300 mb-1.5">{isKm ? 'ឃុំ / សង្កាត់' : 'Commune'}</label>
                    <AddressSelect
                      options={communeOptions}
                      value={tempCommune ? { value: tempCommune, label: isKm ? tempCommune.name_km : tempCommune.name_en } : null}
                      onChange={(selected) => {
                        setTempCommune(selected?.value ?? null);
                      }}
                      placeholder={isKm ? "ជ្រើសរើសឃុំ" : "Select Commune"}
                    />
                  </div>
                )}
                <div>
                  <label className="block text-sm leading-6 font-medium text-gray-700 dark:text-gray-300 mb-1.5">{isKm ? 'ផ្ទះលេខ / ផ្លូវ (ជាជម្រើស)' : 'House / Street (Optional)'}</label>
                  <input
                    type="text"
                    value={tempStreet}
                    onChange={e => setTempStreet(e.target.value)}
                    className="w-full h-10 px-3 py-1.5 text-base font-normal bg-white dark:bg-[#111318] text-gray-900 dark:text-white border border-gray-300 dark:border-white/15 focus:border-black dark:focus:border-white rounded-xl outline-none transition-all"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-white/10">
              <button
                onClick={() => setIsAddressModalOpen(false)}
                className="px-6 py-2.5 border border-gray-300 dark:border-white/20 text-gray-700 dark:text-gray-300 text-xs font-bold  hover:bg-gray-50 dark:hover:bg-white/5 rounded-lg"
              >
                {isKm ? 'បោះបង់' : 'Cancel'}
              </button>
              <button
                onClick={async () => {
                  let finalAddressString = '';
                  if (tempProvince) {
                    const prov = isKm ? tempProvince.name_km : tempProvince.name_en;
                    const dist = tempDistrict ? (isKm ? tempDistrict.name_km : tempDistrict.name_en) : '';
                    const comm = tempCommune ? (isKm ? tempCommune.name_km : tempCommune.name_en) : '';
                    finalAddressString = [tempStreet, comm, dist, prov].filter(Boolean).join(', ');
                  } else {
                    finalAddressString = tempStreet;
                  }

                  if (!tempName || !tempPhone || !finalAddressString) {
                    alert('Please fill in all address details.');
                    return;
                  }

                  setGuestName(tempName);
                  setGuestPhone(tempPhone);
                  setGuestAddress(finalAddressString);

                  if (canUseSavedAddresses && user) {
                    try {
                      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/addresses`, {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          'Authorization': `Bearer ${user.token}`
                        },
                        body: JSON.stringify({
                          recipientName: tempName,
                          phoneNumber: tempPhone,
                          addressString: finalAddressString,
                          isDefault: true
                        })
                      });

                      if (res.ok) {
                        const addresses = await res.json();
                        setCustomerInfo({ ...user, addresses });
                      } else {
                        const errData = await res.json().catch(() => null);
                        throw new Error(errData?.message || 'Failed to save address');
                      }
                    } catch (error) {
                      console.error("Failed to save address to profile:", error);
                      alert(error instanceof Error ? error.message : 'Failed to save address');
                      return;
                    }
                  }

                  if (restrictedTelegramCustomer && user?.token) {
                    try {
                      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/users/telegram-delivery`, {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          'Authorization': `Bearer ${user.token}`
                        },
                        body: JSON.stringify({
                          recipientName: tempName,
                          phoneNumber: tempPhone,
                          addressString: finalAddressString
                        })
                      });

                      if (!res.ok) {
                        const errData = await res.json().catch(() => null);
                        throw new Error(errData?.message || 'Failed to save address');
                      }
                      setDeliveryRefresh(n => n + 1);
                    } catch (error) {
                      console.error("Failed to save Telegram delivery address:", error);
                      alert(error instanceof Error ? error.message : 'Failed to save address');
                      return;
                    }
                  }

                  setIsAddressModalOpen(false);
                }}
                className="skin-cta rounded-lg px-6 py-2.5 text-sm font-semibold"
              >
                {isKm ? 'រក្សាទុក' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  const field = 'mt-0.5 block min-h-10 w-full rounded-xl border bg-transparent px-3 py-1.5 text-base font-normal';
  const tr = (en: string, km: string) => isKm ? km : en;
  const money = (value: number) => '$' + value.toFixed(2);
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const submitting = loading || paymentStatus === 'PENDING';
  const title = (Icon: typeof Truck, label: string) => (
    <h2 className="mb-4 flex items-center gap-2.5 text-base font-semibold">
      <span className="grid size-9 place-items-center rounded-xl bg-[var(--wash)]"><Icon size={18} strokeWidth={1.7} /></span>
      {label}
    </h2>
  );

  return (
    <div className="skin-content skin-checkout pb-12 pt-5 text-sm leading-6 sm:pt-8">
      {modalsJsx}
      <div className="relative">
        <button type="button" aria-label={tr('Go back', 'ត្រឡប់ក្រោយ')} onClick={() => router.back()}
          className="absolute left-0 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-[var(--line)] hover:bg-[var(--wash)]">
          <ChevronLeft size={20} />
        </button>
        <h1 className="skin-heading gap-4 px-14">
          <span aria-hidden className="h-px flex-1 bg-[var(--line)]" />
          {tr('Checkout', 'ការទូទាត់')}
          <span aria-hidden className="h-px flex-1 bg-[var(--line)]" />
        </h1>
      </div>
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[1.1fr_1fr]">
        <div className="grid min-w-0 gap-5">
          <section className="skin-checkout-panel">
            {title(MapPin, tr('Shipping address', 'អាសយដ្ឋានដឹកជញ្ជូន'))}
            {canUseSavedAddresses && user?.addresses && user.addresses.length > 1 && (
              <select className={field + ' mb-4'} aria-label={tr('Saved addresses', 'អាសយដ្ឋានដែលបានរក្សាទុក')}
                value={user.addresses.find(a => a.addressString === guestAddress)?._id || ''}
                onChange={e => {
                  const addr = user.addresses?.find(a => a._id === e.target.value);
                  if (addr) {
                    setGuestName(addr.recipientName);
                    setGuestPhone(addr.phoneNumber);
                    setGuestAddress(addr.addressString);
                  }
                }}>
                <option disabled value="">{tr('Choose an address', 'ជ្រើសរើសអាសយដ្ឋាន')}</option>
                {user.addresses.map(addr => <option key={addr._id} value={addr._id}>{addr.recipientName} · {addr.addressString}</option>)}
              </select>
            )}
            <div className="grid gap-3 font-medium sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <label className="min-w-0">{text.fullName}
                <input autoComplete="name" className={field} value={guestName} onChange={e => setGuestName(e.target.value)} />
              </label>
              <label className="min-w-0">{text.phoneNumber}
                <input autoComplete="tel" type="tel" className={field} value={guestPhone} onChange={e => setGuestPhone(e.target.value)} />
              </label>
              <label className="col-span-full">{text.deliveryAddress}
                <textarea rows={2} autoComplete="street-address" className={field} value={guestAddress} onChange={e => setGuestAddress(e.target.value)} />
              </label>
            </div>
            <TelegramDeliveryDetails delivery={delivery} name={guestName} phone={guestPhone} address={guestAddress} isKm={isKm} refreshKey={deliveryRefresh}
              onSelect={row => { setGuestName(row.recipientName); setGuestPhone(row.phoneNumber); setGuestAddress(row.addressString); }} />
            {(canUseSavedAddresses || restrictedTelegramCustomer) && user && <button className="mt-3 font-semibold underline underline-offset-4" onClick={() => {
              setTempName(guestName || user.name || ''); setTempPhone(guestPhone || user.phone || '');
              setTempProvince(null); setTempDistrict(null); setTempCommune(null);
              setTempStreet(''); setIsAddressModalOpen(true);
            }}>{tr('Add a saved address', 'បញ្ចូលអាសយដ្ឋានថ្មី')}</button>}
          </section>
          <section className="skin-checkout-panel">
            {title(Truck, tr('Delivery', 'ជម្រើសដឹកជញ្ជូន'))}
            <div className="grid gap-1.5">
              {deliveryOptions.map(partner => (
                <label key={partner.id} className="skin-checkout-delivery">
                  <input className="size-4 shrink-0" type="radio" name="delivery" checked={deliveryPartner === partner.id}
                    value={partner.id} onChange={() => setDeliveryPartner(partner.id)} />
                  <img src={partner.logo} alt="" className="size-9 shrink-0 rounded-lg bg-white object-contain" />
                  <span className="min-w-0"><strong className="block font-semibold">{partner.name}</strong>
                    <span className="block text-xs leading-5 opacity-70">{partner.desc}</span>
                  </span>
                  <span className="ml-auto text-xs font-semibold">{feeFor(partner.fee) ? money(feeFor(partner.fee)) : tr('Free', 'ឥតគិតថ្លៃ')}</span>
                </label>
              ))}
            </div>
            <label className="mt-2 block font-medium">{tr('Delivery note (optional)', 'ចំណាំពីការដឹកជញ្ជូន (ជាជម្រើស)')}
              <input className={field} placeholder={text.deliveryNotePlaceholder} value={deliveryNote} onChange={e => setDeliveryNote(e.target.value)} />
            </label>
          </section>
        </div>
        <section className="skin-checkout-panel">
          {title(ShoppingBag, tr('Order summary', 'សង្ខេបការបញ្ជាទិញ') + ' (' + quantity + ')')}
          <ul className="grid gap-4">
            {items.map(item => (
              <li key={item.cartItemId}>
                <div className="flex items-center gap-3">
                <div className="relative size-16 shrink-0 rounded-xl bg-[var(--wash)]">
                  {item.imageUrl && <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt="" className="size-full rounded-xl object-cover" />}
                  <span className="skin-count-badge absolute -right-1 -top-1 text-xs font-semibold leading-5">{item.quantity}</span>
                </div>
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <h3 className="text-sm font-semibold leading-6">{isKm && item.titleKm || item.title}</h3>
                  <p className="text-xs leading-5 opacity-70">{Object.entries(item.selectedVariants || {}).map(([k,v]) => k + ': ' + v).join(' · ')}</p>
                  <p className="text-xs opacity-70">{money(item.price)} × {item.quantity}</p>
                </div>
                <div className="flex flex-col items-end">
                  <strong className="tabular-nums">{money(item.price * item.quantity)}</strong>
                  {!editing && <button type="button" disabled={submitting || applyingPromo}
                    className="flex items-center gap-1 py-2 text-xs font-medium underline underline-offset-4 disabled:opacity-40"
                    onClick={() => setEditing({ id: item.cartItemId, items })}>
                    <Pencil size={13} />{tr('Edit', 'កែប្រែ')}
                  </button>}
                </div>
                </div>
                {editing === item.cartItemId && <ItemEditor item={item} km={isKm} close={changed => {
                  setEditing(null);
                  if (changed && appliedPromo) {
                    setPromo(null);
                    setPromoError(tr('Apply your code again after editing.', 'សូមប្រើលេខកូដម្តងទៀតបន្ទាប់ពីកែប្រែ។'));
                  }
                }} />}
              </li>
            ))}
          </ul>
          <form className="mt-5" onSubmit={e => {
            e.preventDefault();
            if (editing) return;
            if (appliedPromo) {
              setPromo(null); setPromoInput(''); setPromoError('');
            } else if (storeId) void handleApplyPromo();
          }}>
            <label className="font-medium" htmlFor="promo">{tr('Promo code', 'លេខកូដបញ្ចុះតម្លៃ')}</label>
            <div className="mt-0.5 flex gap-2">
              <input id="promo" className="min-h-10 min-w-0 flex-1 rounded-xl border bg-transparent px-3 py-1.5 text-base" value={promoInput}
                readOnly={!!appliedPromo} placeholder={tr('Enter code', 'បញ្ចូលលេខកូដ')} onChange={e => setPromoInput(e.target.value)} />
              <button disabled={!!editing || !storeId || applyingPromo || !promoInput.trim()} className="rounded-xl border border-[var(--line)] bg-[var(--wash)] px-4 font-semibold disabled:opacity-60">
                {appliedPromo ? tr('Remove', 'ដកចេញ') : applyingPromo ? '…' : tr('Apply', 'អនុវត្ត')}
              </button>
            </div>
            {promoError && <p role="alert" className="mt-2 text-red-600 dark:text-red-300">{promoError}</p>}
          </form>
          <dl className="my-5 grid gap-2 border-y border-[var(--line)] py-4 tabular-nums">
            <div className="flex justify-between"><dt>{text.totalProduct}</dt><dd>{money(totalProduct)}</dd></div>
            {appliedPromo && <div className="flex justify-between text-emerald-700 dark:text-emerald-400"><dt className="font-semibold">{text.discount}</dt><dd className="font-bold text-emerald-700 dark:text-emerald-400">−{money(discount)}</dd></div>}
            <div className="flex justify-between"><dt>{text.deliveryFee}</dt><dd>{store ? money(currentDeliveryFee) : '…'}</dd></div>
            <div className="mt-1 flex justify-between gap-2 text-lg font-bold"><dt>{tr('Total', 'សរុប')}</dt><dd>{store ? money(grandTotal) : '…'}</dd></div>
          </dl>
          <div className="flex items-center gap-3">
            <img src="/logo/aba-khqr.png" alt="" width={44} height={44} className="rounded-lg" />
            <div><strong>ABA KHQR</strong><p className="text-xs leading-5 opacity-70">{text.bakongPayment}</p></div>
          </div>
          {storeFailed && (
            <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-red-600 dark:text-red-300">
              <span>{tr('Store unavailable. Reload to retry.', 'មិនអាចផ្ទុកហាងបានទេ។ សូមផ្ទុកទំព័រឡើងវិញ។')}</span>
              <button
                type="button"
                onClick={() => setStoreRetry(n => n + 1)}
                className="rounded-lg border border-current px-3 py-1 text-xs font-semibold hover:opacity-80"
              >
                {tr('Retry', 'ព្យាយាមម្ដងទៀត')}
              </button>
            </div>
          )}
          <button onClick={handleCheckout} disabled={!!editing || !storeId || submitting || applyingPromo || !items.length}
            className="skin-cta mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-base font-semibold disabled:opacity-60">
            {submitting ? <Loader2 size={17} className="animate-spin" /> : <LockKeyhole size={17} />}
            {submitting ? text.processing : tr('Place order', 'បញ្ជាទិញ')}
            {store && !submitting && ' · ' + money(grandTotal)}
          </button>
        </section>
      </div>
    </div>
  );
}
