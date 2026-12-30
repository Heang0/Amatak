'use client';

import { useBannerPromo } from '@/lib/hooks/useBannerPromo';
import { promoErrorMessage } from '@/lib/promoError';
import { getTelegramOrderContact } from '@/lib/telegramCheckout';

import { useCheckoutStore } from "@/components/store/CheckoutStoreProvider";
import { usePaymentPolling } from '@/hooks/usePaymentPolling';
import { isStorePath, storePath } from '@/lib/storePath';
import { readPendingCart, removePendingCart, savePendingCart } from '@/lib/pendingCartPayment';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { useRef, useState, useEffect, useMemo } from 'react';
import { useCartStore } from '@/lib/store/useCartStore';
import { TelegramDeliveryDetails, useTelegramDelivery } from '@/components/store/TelegramDeliveryDetails';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import BakongKHQRModal from '@/components/payment/BakongKHQRModal';
import { ChevronLeft, ShieldCheck, Loader2 } from 'lucide-react';
import Select from 'react-select';
import { getBrandTextProps, getContrastTextColor, useResolvedThemeStyle, appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';
import { isTelegramCheckout, openTelegramCheckout } from '@/lib/telegramCheckout';
import { openPaymentPreparationWindow } from '@/lib/openPaymentPreparationWindow';
import ProfileLocationSelect from '@/components/store/ProfileLocationSelect';
import CheckoutLoading from '../loading';

export default function CheckoutPageDefault({ params }: { params: { slug: string, locale: string } }) {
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
  const pathname = usePathname();
  const basePath = isStorePath(pathname, params.slug) ? `/${params.locale}${storePath(params.slug)}` : `/${params.locale}`;

  const [loading, setLoading] = useState(false);
  const [cancellingPayment, setCancellingPayment] = useState(false);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [store, setStore] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const hostedPayment = useRef<{
    slug: string; orderId: string; md5: string; popup: Window | null;
  } | null>(null);
  const [telegramPaymentUrl, setTelegramPaymentUrl] = useState<string | null>(null);
  const [qrData, setQrData] = useState<{ qrString?: string; paymentUrl?: string; expiresIn?: number; md5: string; orderId: string; totalAmount: number; currency: string; deepLink?: string; directCheckout?: boolean } | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<'IDLE' | 'PENDING' | 'PAID' | 'FAILED'>('IDLE');
  const [paymentMethod, setPaymentMethod] = useState<'KHQR' | 'bakong_app'>('KHQR');

  // Checkout State
  const [guestName, setGuestName] = useState(delivery.initial?.name ?? '');
  const [guestPhone, setGuestPhone] = useState(delivery.initial?.phone ?? '');
  const [guestAddress, setGuestAddress] = useState(delivery.initial?.address ?? '');
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [addressError, setAddressError] = useState('');
  const [tempName, setTempName] = useState('');
  const [tempPhone, setTempPhone] = useState('');

  // Geo Data State
  const [geoData, setGeoData] = useState<any[]>([]);
  const [tempProvince, setTempProvince] = useState<any>(null);
  const [tempDistrict, setTempDistrict] = useState<any>(null);
  const [tempCommune, setTempCommune] = useState<any>(null);
  const [tempStreet, setTempStreet] = useState('');
  const [deliveryPartner, setDeliveryPartner] = useState('J&T Express');
  const [deliveryNote, setDeliveryNote] = useState('');

  // Promo State
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [promoError, setPromoError] = useState('');
  const [applyingPromo, setApplyingPromo] = useState(false);

  const themeStyle = useResolvedThemeStyle(params.slug);
  const softRounded = themeStyle === 'soft-rounded';
  const [primaryColor, setPrimaryColor] = useState('#000000');
  const grandTotalText = getBrandTextProps(primaryColor);
  const primaryContrast = getContrastTextColor(primaryColor);
  const searchParams = useSearchParams();
  const isKm = params.locale === 'km';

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

  const currentDeliveryFee = useMemo(() => {
    let fee = store?.deliverySettings?.standardDeliveryFee || 0;

    // Override if a specific partner has an extra fee defined in the future
    const partnerFee = deliveryOptions.find(d => d.id === deliveryPartner)?.fee;
    if (partnerFee && partnerFee > 0) {
      fee = partnerFee;
    }

    if (store?.deliverySettings?.isFreeDeliveryEnabled && store?.deliverySettings?.freeDeliveryThreshold > 0) {
      if (totalProduct >= store.deliverySettings.freeDeliveryThreshold) {
        fee = 0;
      }
    }
    return fee;
  }, [deliveryPartner, store, totalProduct]);

  const discount = discountAmount;
  const totalAfterDiscount = totalProduct - discount;
  const grandTotal = totalAfterDiscount + currentDeliveryFee;

  useEffect(() => {
    setMounted(true);

    const savedQR = readPendingCart(params.slug);
    const callbackOrderId = searchParams.get('reference_id');
    const callbackPaymentId = searchParams.get('payment_id');
    if (callbackOrderId && /^[a-f0-9]{24}$/i.test(callbackOrderId) && callbackPaymentId && callbackPaymentId.length <= 128) {
      const callbackData = {
        orderId: callbackOrderId,
        md5: callbackPaymentId,
        expiresIn: 300,
        directCheckout: true,
        timestamp: Date.now(),
      };
      savePendingCart(params.slug, callbackData);
      setPaymentStatus('PENDING');
      pollPaymentStatus(callbackData.orderId, callbackData.md5, callbackData.expiresIn, true);

      const returnUrl = new URL(window.location.href);
      returnUrl.searchParams.delete('status');
      returnUrl.searchParams.delete('payment_id');
      returnUrl.searchParams.delete('reference_id');
      router.replace(`${returnUrl.pathname}${returnUrl.search}${returnUrl.hash}`, { scroll: false });
    } else if (savedQR) {
      try {
        const data = savedQR;
        if (Date.now() - data.timestamp < 300000) {
          if (!data.directCheckout) setQrData(data);
          else if (isTelegramCheckout() && typeof data.paymentUrl === 'string' && /^https:\/\//i.test(data.paymentUrl)) setTelegramPaymentUrl(data.paymentUrl);
          setPaymentStatus('PENDING');
          pollPaymentStatus(data.orderId, data.md5, data.expiresIn, Boolean(data.directCheckout));
        } else {
          removePendingCart(params.slug);
        }
      } catch { }
    }

  }, [params.slug, searchParams, router, params.locale]);

  const previewColor = searchParams.get('color');
  const previewTheme = searchParams.get('theme');
  useEffect(() => {
    if (sharedStore) {
      setStoreId(sharedStore._id);
      setStore(sharedStore);
      setPrimaryColor(previewColor || sharedStore.branding?.primaryColor || '#000000');

      return;
    }
    const controller = new AbortController();
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${params.slug}`, { signal: controller.signal })
      .then(res => res.json())
      .then(data => {
        setStoreId(data._id);
        setStore(data);
        setPrimaryColor(previewColor || data.branding?.primaryColor || '#000000');
      })
      .catch(error => { if (!controller.signal.aborted) console.error(error); });
    return () => controller.abort();
  }, [params.slug, previewColor, previewTheme, sharedStore]);

  useEffect(() => {
    fetch('/data/cambodia_geo.json', { cache: 'force-cache' })
      .then(res => res.json())
      .then(data => setGeoData(data))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (user) {
      if (user.addresses && user.addresses.length > 0) {
        const defaultAddr = user.addresses.find((a: any) => a.isDefault) || user.addresses[0];
        if (!guestAddress) {
          setGuestName(defaultAddr.recipientName);
          setGuestPhone(defaultAddr.phoneNumber);
          setGuestAddress(defaultAddr.addressString);
        }
      } else {
        if (!guestName) setGuestName(user.name || '');
        if (!guestPhone) setGuestPhone(user.phone || '');
        if (!guestAddress) setGuestAddress(user.address || '');
      }
    }
  }, [user]);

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

      setAppliedPromo(data.code);
      setDiscountAmount(data.discountAmount);
    } catch (err: any) {
      setPromoError(promoErrorMessage(err.message, isKm));
      setAppliedPromo(null);
      setDiscountAmount(0);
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
      const headers: any = { 'Content-Type': 'application/json' };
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
        window.location.assign(appendThemeParams(`${basePath}/orders/${data.orderId}`, searchParams));
        return;
      }

      setLoading(false);
      // Prefer CutLuy's hosted checkout even when it also supplies raw QR data.
      const directCheckout = Boolean(data.paymentUrl);
      if (directCheckout && (typeof data.paymentUrl !== 'string' || !/^https:\/\//i.test(data.paymentUrl))) {
        throw new Error('Invalid HTTPS payment URL');
      }
      setPaymentStatus('PENDING');
      savePendingCart(params.slug, { ...data, directCheckout });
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

    } catch (err: any) {
      paymentWindow?.close();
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
        window.location.href = appendThemeParams(`${basePath}/orders/${pending.orderId}`, searchParams);
        return;
      }
      if (!res.ok || data?.status !== 'FAILED') {
        throw new Error(data.message || text.cancelPaymentError);
      }
    } catch (error: any) {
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
        window.location.href = appendThemeParams(`${basePath}/orders/${orderId}`, searchParams);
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
    } catch (error: any) {
      console.error('Payment cancellation failed', error);
      alert(error.message || text.cancelPaymentError);
    }
  };


  if (!mounted) return <CheckoutLoading />;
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
          href={appendThemeParams(basePath, searchParams)}
          className="text-white font-semibold px-8 py-3 rounded-full hover:scale-105 transition-transform bg-black dark:bg-white dark:text-black"
        >
          {isKm ? 'ត្រលប់ទៅទិញទំនិញវិញ' : 'Return to Shopping'}
        </Link>
      </div>
    );
  }

  const provinceOptions = geoData.map((p: any) => ({ value: p, label: isKm ? p.name_km : p.name_en }));
  const districtOptions = tempProvince ? tempProvince.districts.map((d: any) => ({ value: d, label: isKm ? d.name_km : d.name_en })) : [];
  const communeOptions = tempDistrict ? tempDistrict.communes.map((c: any) => ({ value: c, label: isKm ? c.name_km : c.name_en })) : [];
  const locationProvinceOptions = geoData.map((p: any) => ({ value: p.code, label: isKm ? p.name_km : p.name_en }));
  const locationDistrictOptions = tempProvince
    ? tempProvince.districts.map((d: any) => ({ value: d.code, label: isKm ? d.name_km : d.name_en }))
    : [];
  const locationCommuneOptions = tempDistrict
    ? tempDistrict.communes.map((c: any) => ({ value: c.code, label: isKm ? c.name_km : c.name_en }))
    : [];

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
            <button type="button" className="shrink-0 rounded-lg bg-black px-4 py-2 font-semibold text-white dark:bg-white dark:text-black" onClick={() => openTelegramCheckout(telegramPaymentUrl)}>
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
          {isKm ? 'ការទូទាត់បានបរាជ័យ ឬផុតកំណត់។ សូមព្យាយាមម្តងទៀត។' : 'Payment failed or expired. Please try placing your order again.'}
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
          onSuccessClose={() => { clearPolling(); setQrData(null); removePendingCart(params.slug); clearCart(); window.location.href = appendThemeParams(`${basePath}/orders/${qrData.orderId}`, searchParams); }}
        />
      )}
      {isAddressModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
          <div className={`w-full max-w-md bg-white dark:bg-[#111318] p-6 border border-gray-200 dark:border-white/10 shadow-2xl overflow-hidden space-y-5 ${softRounded ? 'rounded-[18px]' : 'rounded-none'}`}>
            <h2 className={`text-lg text-gray-900 dark:text-white pb-3 border-b border-gray-100 dark:border-white/10 ${softRounded ? 'font-semibold tracking-tight' : 'font-black uppercase tracking-widest'}`}>
              {isKm ? 'បញ្ចូលអាសយដ្ឋានថ្មី' : 'ENTER NEW ADDRESS'}
            </h2>
            <div className="space-y-4">
              <div>
                <label className={`block font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5 ${softRounded ? 'text-sm' : 'text-xs'}`}>{isKm ? 'ឈ្មោះពេញ' : 'Full Name'}</label>
                <input
                  type="text"
                  value={tempName}
                  onChange={e => setTempName(e.target.value)}
                  className={`w-full px-4 py-3 text-sm font-medium bg-white dark:bg-[#111318] text-gray-900 dark:text-white border border-gray-300 dark:border-white/15 focus:border-current outline-none transition-all ${softRounded ? 'rounded-xl' : 'rounded-none'}`}
                />
              </div>
              <div>
                <label className={`block font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5 ${softRounded ? 'text-sm' : 'text-xs'}`}>{isKm ? 'លេខទូរស័ព្ទ' : 'Phone Number'}</label>
                <input
                  type="tel"
                  value={tempPhone}
                  onChange={e => setTempPhone(e.target.value)}
                  className={`w-full px-4 py-3 text-sm font-medium bg-white dark:bg-[#111318] text-gray-900 dark:text-white border border-gray-300 dark:border-white/15 focus:border-current outline-none transition-all ${softRounded ? 'rounded-xl' : 'rounded-none'}`}
                />
              </div>
              <div className="space-y-3">
                <div>
                  <label className={`block font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5 ${softRounded ? 'text-sm' : 'text-xs'}`}>{isKm ? 'រាជធានី / ខេត្ត' : 'Province'}</label>
                  {softRounded ? (
                    <ProfileLocationSelect
                      options={locationProvinceOptions}
                      value={tempProvince ? { value: tempProvince.code, label: isKm ? tempProvince.name_km : tempProvince.name_en } : null}
                      onChange={(selected) => {
                        const province = geoData.find((p: any) => p.code === selected.value);
                        setTempProvince(province || null);
                        setTempDistrict(null);
                        setTempCommune(null);
                      }}
                      placeholder={isKm ? 'ជ្រើសរើសខេត្ត' : 'Select Province'}
                    />
                  ) : (
                  <Select menuPosition='fixed'
                    options={provinceOptions}
                    value={tempProvince ? { value: tempProvince, label: isKm ? tempProvince.name_km : tempProvince.name_en } : null}
                    onChange={(selected: any) => {
                      setTempProvince(selected.value);
                      setTempDistrict(null);
                      setTempCommune(null);
                    }}
                    placeholder={isKm ? "ជ្រើសរើសខេត្ត" : "Select Province"}
                    styles={{
                      control: (base) => ({ ...base, minHeight: '40px', borderRadius: 'var(--store-field-radius)', borderColor: '#d1d5db', backgroundColor: 'transparent', boxShadow: 'none', '&:hover': { borderColor: '#000' } }),
                      option: (base, { isFocused }) => ({ ...base, backgroundColor: isFocused ? '#f3f4f6' : 'transparent', color: '#111827' }),
                      menu: (base) => ({ ...base, zIndex: 9999, borderRadius: 'var(--store-field-radius)' })
                    }}
                  />
                  )}
                </div>
                {tempProvince && (
                  <div>
                    <label className={`block font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5 ${softRounded ? 'text-sm' : 'text-xs'}`}>{isKm ? 'ក្រុង / ស្រុក / ខណ្ឌ' : 'District'}</label>
                    {softRounded ? (
                      <ProfileLocationSelect
                        options={locationDistrictOptions}
                        value={tempDistrict ? { value: tempDistrict.code, label: isKm ? tempDistrict.name_km : tempDistrict.name_en } : null}
                        onChange={(selected) => {
                          const district = tempProvince?.districts.find((d: any) => d.code === selected.value);
                          setTempDistrict(district || null);
                          setTempCommune(null);
                        }}
                        placeholder={isKm ? 'ជ្រើសរើសស្រុក' : 'Select District'}
                      />
                    ) : (
                    <Select menuPosition='fixed'
                      options={districtOptions}
                      value={tempDistrict ? { value: tempDistrict, label: isKm ? tempDistrict.name_km : tempDistrict.name_en } : null}
                      onChange={(selected: any) => {
                        setTempDistrict(selected.value);
                        setTempCommune(null);
                      }}
                      placeholder={isKm ? "ជ្រើសរើសស្រុក" : "Select District"}
                      styles={{
                        control: (base) => ({ ...base, minHeight: '40px', borderRadius: 'var(--store-field-radius)', borderColor: '#d1d5db', backgroundColor: 'transparent', boxShadow: 'none', '&:hover': { borderColor: '#000' } }),
                        option: (base, { isFocused }) => ({ ...base, backgroundColor: isFocused ? '#f3f4f6' : 'transparent', color: '#111827' }),
                        menu: (base) => ({ ...base, zIndex: 9999, borderRadius: 'var(--store-field-radius)' })
                      }}
                    />
                    )}
                  </div>
                )}
                {tempDistrict && (
                  <div>
                    <label className={`block font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5 ${softRounded ? 'text-sm' : 'text-xs'}`}>{isKm ? 'ឃុំ / សង្កាត់' : 'Commune'}</label>
                    {softRounded ? (
                      <ProfileLocationSelect
                        options={locationCommuneOptions}
                        value={tempCommune ? { value: tempCommune.code, label: isKm ? tempCommune.name_km : tempCommune.name_en } : null}
                        onChange={(selected) => {
                          const commune = tempDistrict?.communes.find((c: any) => c.code === selected.value);
                          setTempCommune(commune || null);
                        }}
                        placeholder={isKm ? 'ជ្រើសរើសឃុំ' : 'Select Commune'}
                      />
                    ) : (
                    <Select menuPosition='fixed'
                      options={communeOptions}
                      value={tempCommune ? { value: tempCommune, label: isKm ? tempCommune.name_km : tempCommune.name_en } : null}
                      onChange={(selected: any) => {
                        setTempCommune(selected.value);
                      }}
                      placeholder={isKm ? "ជ្រើសរើសឃុំ" : "Select Commune"}
                      styles={{
                        control: (base) => ({ ...base, minHeight: '40px', borderRadius: 'var(--store-field-radius)', borderColor: '#d1d5db', backgroundColor: 'transparent', boxShadow: 'none', '&:hover': { borderColor: '#000' } }),
                        option: (base, { isFocused }) => ({ ...base, backgroundColor: isFocused ? '#f3f4f6' : 'transparent', color: '#111827' }),
                        menu: (base) => ({ ...base, zIndex: 9999, borderRadius: 'var(--store-field-radius)' })
                      }}
                    />
                    )}
                  </div>
                )}
                <div>
                  <label className={`block font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5 ${softRounded ? 'text-sm' : 'text-xs'}`}>{isKm ? 'ផ្ទះលេខ / ផ្លូវ (ជាជម្រើស)' : 'House / Street (Optional)'}</label>
                  <input
                    type="text"
                    value={tempStreet}
                    onChange={e => setTempStreet(e.target.value)}
                    className={`w-full px-4 py-3 text-sm font-medium bg-white dark:bg-[#111318] text-gray-900 dark:text-white border border-gray-300 dark:border-white/15 focus:border-current outline-none transition-all ${softRounded ? 'rounded-xl' : 'rounded-none'}`}
                  />
                </div>
              </div>
            </div>
            {addressError && <p role="alert" className="text-sm text-red-600">{addressError}</p>}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-white/10">
              <button
                onClick={() => {
                  setAddressError('');
                  setIsAddressModalOpen(false);
                }}
                className={`px-6 py-2.5 border border-gray-300 dark:border-white/20 text-gray-700 dark:text-gray-300 font-bold uppercase tracking-widest hover:bg-gray-50 dark:hover:bg-white/5 ${softRounded ? 'rounded-xl text-sm' : 'rounded-none text-xs'}`}
              >
                {isKm ? 'បោះបង់' : 'Cancel'}
              </button>
              <button
                onClick={async () => {
                  setAddressError('');
                  let finalAddressString = '';
                  if (tempProvince) {
                    const prov = isKm ? tempProvince.name_km : tempProvince.name_en;
                    const dist = tempDistrict ? (isKm ? tempDistrict.name_km : tempDistrict.name_en) : '';
                    const comm = tempCommune ? (isKm ? tempCommune.name_km : tempCommune.name_en) : '';
                    finalAddressString = [tempStreet, comm, dist, prov].filter(Boolean).join(', ');
                  } else {
                    finalAddressString = tempStreet;
                  }

                  if (!tempName.trim() || !tempPhone.trim() || !finalAddressString) {
                    setAddressError(isKm ? 'សូមបំពេញព័ត៌មានអាសយដ្ឋានទាំងអស់។' : 'Please fill in all address details.');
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
                        const data = await res.json();
                        throw new Error(data.message || 'Failed to save address');
                      }
                    } catch (error) {
                      console.error("Failed to save address to profile:", error);
                      setAddressError(error instanceof Error ? error.message : 'Failed to save address');
                      return;
                    }
                  }

                  setIsAddressModalOpen(false);
                }}
                className={`px-6 py-2.5 font-bold uppercase tracking-widest ${softRounded ? 'rounded-xl text-sm' : 'rounded-none text-xs'}`}
                style={softRounded ? { backgroundColor: primaryColor, color: primaryContrast } : undefined}
              >
                {isKm ? 'រក្សាទុក' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  // -------------------------------------------------------------
  // THEME 3: NEO-BRUTALISM
  // -------------------------------------------------------------
  if (themeStyle === 'neo-brutalism') {
    return (
      <div className="min-h-screen bg-[#f4f4f4] dark:bg-[#111] font-sans text-black dark:text-white pb-32">
        {modalsJsx}
        <div className="w-full max-w-none mx-auto px-3 pt-6 pb-0 flex items-center justify-between border-b-[4px] border-black dark:border-white mb-8">
          <div className="flex items-center gap-3">
            <button onClick={() => router.back()} className="p-1 border-[3px] border-black dark:border-white bg-white dark:bg-black text-black dark:text-white hover:scale-110 active:scale-95 transition-transform shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-[2px_2px_0px_0px_rgba(255,255,255,1)]">
              <ChevronLeft size={24} strokeWidth={3} />
            </button>
            <h1 className="text-2xl font-black uppercase tracking-tight text-black dark:text-white">
              {text.checkout}
            </h1>
          </div>
          <span className="text-sm font-black uppercase tracking-wider bg-black text-white px-2 py-0.5 border-[2px] border-black dark:border-white">
            {items.length} {isKm ? 'ទំនិញ' : 'ITEMS'}
          </span>
        </div>

        <div className="max-w-none mx-auto w-full px-3 lg:grid lg:grid-cols-12 lg:gap-10 items-start">
          <div className="lg:col-span-5 space-y-8 lg:sticky lg:top-20 order-1">

            {/* ITEMS CARD */}
            <div className="bg-white dark:bg-black border-[4px] border-black dark:border-white p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,1)]">
              <h3 className="text-lg font-black uppercase border-b-[4px] border-black dark:border-white pb-3 mb-4">
                {isKm ? 'ទំនិញក្នុងការបញ្ជាទិញ' : 'ORDER SUMMARY'}
              </h3>
              <div className="space-y-4">
                {items.map((item) => (
                  <div key={item.cartItemId} className="flex gap-4 py-3 border-b-[3px] border-black/20 dark:border-white/20 last:border-0">
                    <div className="w-20 h-20 bg-gray-100 dark:bg-gray-800 border-[3px] border-black dark:border-white shrink-0 p-1">
                      {item.imageUrl && <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-cover border-[2px] border-black dark:border-white" />}
                    </div>
                    <div className="flex-1 flex flex-col justify-center min-w-0">
                      <h4 className="font-black text-black dark:text-white text-base line-clamp-1 uppercase">{isKm && item.titleKm ? item.titleKm : item.title}</h4>
                      <div className="text-black dark:text-white text-sm font-bold mt-1 bg-[#ffeb3b] w-fit px-1 border-[2px] border-black">
                        ${item.price.toFixed(2)} × {item.quantity}
                      </div>
                      {item.selectedVariants && Object.keys(item.selectedVariants).length > 0 && (
                        <p className="text-[11px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wider mt-1 border-[2px] border-black w-fit px-1">
                          {Object.entries(item.selectedVariants).map(([k, v]) => `${k}: ${v}`).join(' | ')}
                        </p>
                      )}
                    </div>
                    <div className="text-right flex items-center">
                      <span className="font-black text-black dark:text-white text-lg bg-[#4ade80] px-1 border-[2px] border-black">${(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PROMO CODE */}
            <div className="bg-white dark:bg-black border-[4px] border-black dark:border-white p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,1)]">
              <h3 className="text-lg font-black uppercase border-b-[4px] border-black dark:border-white pb-3 mb-4">{isKm ? 'លេខកូដបញ្ចុះតម្លៃ' : 'PROMO CODE'}</h3>
              <div className="flex gap-2">
                <input type="text" placeholder={isKm ? 'បញ្ចូលលេខកូដ...' : 'ENTER CODE'} value={promoInput} onChange={e => setPromoInput(e.target.value.toUpperCase())} disabled={applyingPromo || !!appliedPromo}
                  className="flex-1 w-full px-4 py-3 bg-white dark:bg-black border-[3px] border-black dark:border-white focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-bold text-black dark:text-white uppercase placeholder-gray-500" />
                {appliedPromo ? (
                  <button onClick={() => { setAppliedPromo(null); setDiscountAmount(0); setPromoInput(''); setPromoError(''); }} className="px-6 py-3 border-[3px] border-black bg-[#f87171] text-black font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none">
                    {isKm ? 'ដកចេញ' : 'REMOVE'}
                  </button>
                ) : (
                  <button onClick={() => void handleApplyPromo()} disabled={applyingPromo || !promoInput.trim()} className="px-6 py-3 border-[3px] border-black bg-[#4ade80] text-black font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none disabled:opacity-50">
                    {applyingPromo ? '...' : (isKm ? 'អនុវត្ត' : 'APPLY')}
                  </button>
                )}
              </div>
              {promoError && <p className="text-sm text-[#f87171] font-black mt-2 bg-black px-2 py-1 w-fit">{promoError}</p>}
              {appliedPromo && <p className="text-sm text-[#4ade80] font-black mt-2 bg-black px-2 py-1 w-fit">{isKm ? `លេខកូដបញ្ចុះតម្លៃ '${appliedPromo}' បានអនុវត្តដោយជោគជ័យ!` : `Promo code '${appliedPromo}' applied successfully!`}</p>}
            </div>

            {/* TOTALS */}
            <div className="bg-white dark:bg-black border-[4px] border-black dark:border-white p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,1)]">
              <div className="space-y-3 font-bold text-sm uppercase">
                <div className="flex justify-between"><span>{text.totalProduct}</span><span className="font-black bg-[#ffeb3b] px-1 border-[2px] border-black text-black">${totalProduct.toFixed(2)}</span></div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400"><span className="font-semibold">{text.discount}</span><span className="font-bold text-emerald-700 dark:text-emerald-400">-${discount.toFixed(2)}</span></div>
                <div className="flex justify-between"><span>{text.deliveryFee}</span><span className="font-black bg-gray-200 px-1 border-[2px] border-black text-black">${currentDeliveryFee.toFixed(2)}</span></div>
              </div>
              <div className="flex justify-between items-center pt-4 mt-4 border-t-[4px] border-black dark:border-white text-xl">
                <span className="font-black uppercase">{text.grandTotal}</span>
                <span className="font-black bg-[#4ade80] px-2 py-1 border-[3px] border-black text-black">${grandTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-8 mt-8 lg:mt-0 order-2">
            {/* GUEST DETAILS */}
            <div className="bg-white dark:bg-black border-[4px] border-black dark:border-white p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,1)]">
              <h3 className="text-lg font-black uppercase border-b-[4px] border-black dark:border-white pb-3 mb-4">{text.guestDetails}</h3>
              {canUseSavedAddresses && user ? (
                <div className="space-y-4">
                  {canUseSavedAddresses && user?.addresses && user.addresses.length > 1 && (
                    <div className="mb-4">
                      <label className="block text-sm font-black uppercase mb-2">{isKm ? 'ជ្រើសរើសអាសយដ្ឋាន' : 'Select Address'}</label>
                      <select className="w-full px-4 py-3 bg-white dark:bg-black border-[3px] border-black dark:border-white focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-bold text-black dark:text-white"
                        onChange={(e) => {
                          const addr = user?.addresses?.find((a: any) => a._id === e.target.value);
                          if (addr) { setGuestName(addr.recipientName); setGuestPhone(addr.phoneNumber); setGuestAddress(addr.addressString); }
                        }}
                        value={user?.addresses?.find((a: any) => a.addressString === guestAddress)?._id || ''}>
                        <option value="" disabled>{isKm ? 'ជ្រើសរើសអាសយដ្ឋាន...' : 'Select an address...'}</option>
                        {user?.addresses?.map((addr: any) => <option key={addr._id} value={addr._id}>{addr.recipientName} - {addr.addressString}</option>)}
                      </select>
                    </div>
                  )}
                  <div className="p-4 border-[3px] border-black dark:border-white bg-[#ffeb3b] text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                    <p className="font-black text-lg uppercase tracking-wide">{guestName}</p>
                    <p className="font-bold border-[2px] border-black w-fit px-1 bg-white mt-1">{guestPhone}</p>
                    <p className="font-bold mt-2 leading-relaxed bg-white border-[2px] border-black p-2">{guestAddress || (isKm ? 'សូមបញ្ចូលអាសយដ្ឋានដឹកជញ្ជូន' : 'Please provide a shipping address')}</p>
                  </div>
                  <button onClick={() => { setAddressError(''); setTempName(user?.name || ''); setTempPhone(user?.phone || ''); setTempProvince(null); setTempDistrict(null); setTempCommune(null); setTempStreet(''); setIsAddressModalOpen(true); }}
                    className="w-full py-3 border-[3px] border-black bg-black text-white dark:bg-white dark:text-black font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all">
                    {isKm ? 'បញ្ចូលអាសយដ្ឋានថ្មី' : 'Add New Address'}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <input type="text" placeholder={text.fullName} value={guestName} onChange={e => setGuestName(e.target.value)} className="w-full px-4 py-3 bg-white dark:bg-black border-[3px] border-black dark:border-white focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-bold text-black dark:text-white uppercase placeholder-gray-500" />
                  <input type="tel" placeholder={text.phoneNumber} value={guestPhone} onChange={e => setGuestPhone(e.target.value)} className="w-full px-4 py-3 bg-white dark:bg-black border-[3px] border-black dark:border-white focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-bold text-black dark:text-white uppercase placeholder-gray-500" />
                  <textarea placeholder={text.deliveryAddress} value={guestAddress} onChange={e => setGuestAddress(e.target.value)} rows={3} className="w-full px-4 py-3 bg-white dark:bg-black border-[3px] border-black dark:border-white focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-bold text-black dark:text-white uppercase placeholder-gray-500 resize-none" />
                  <TelegramDeliveryDetails delivery={delivery} name={guestName} phone={guestPhone} address={guestAddress} isKm={isKm}
                    onSelect={row => { setGuestName(row.recipientName); setGuestPhone(row.phoneNumber); setGuestAddress(row.addressString); }} />
                </div>
              )}
            </div>

            {/* DELIVERY OPTIONS */}
            <div className="bg-white dark:bg-black border-[4px] border-black dark:border-white p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,1)]">
              <h3 className="text-lg font-black uppercase border-b-[4px] border-black dark:border-white pb-3 mb-4">{text.deliveryPartners}</h3>
              <div className="space-y-4">
                {deliveryOptions.map((partner) => (
                  <label key={partner.id} className={`flex items-center gap-4 px-4 py-2 border-[3px] cursor-pointer shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all ${deliveryPartner === partner.id ? 'border-black bg-[#c084fc] text-black' : 'border-black bg-white text-black'}`}>
                    <input type="radio" name="delivery" value={partner.id} checked={deliveryPartner === partner.id} onChange={(e) => setDeliveryPartner(e.target.value)} className="hidden" />
                    <div className={`w-6 h-6 border-[3px] border-black flex items-center justify-center bg-white`}>
                      {deliveryPartner === partner.id && <div className="w-2.5 h-2.5 bg-black" />}
                    </div>
                    <img src={partner.logo} alt={partner.name} className="h-10 w-16 object-contain bg-white border-[3px] border-black p-1 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="text-base font-black uppercase block">{partner.name}</span>
                      <span className="text-sm font-bold block">{partner.desc}</span>
                    </div>
                    <span className="text-base font-black uppercase bg-white border-[3px] border-black px-2 py-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                      {(store?.deliverySettings?.isFreeDeliveryEnabled && store?.deliverySettings?.freeDeliveryThreshold > 0 && totalProduct >= store.deliverySettings.freeDeliveryThreshold)
                        ? 'FREE' : `$${partner.fee.toFixed(2)}`}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* DELIVERY NOTE */}
            <div className="bg-white dark:bg-black border-[4px] border-black dark:border-white p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,1)]">
              <h3 className="text-lg font-black uppercase border-b-[4px] border-black dark:border-white pb-3 mb-4">{text.deliveryNote}</h3>
              <input type="text" placeholder={text.deliveryNotePlaceholder} value={deliveryNote} onChange={e => setDeliveryNote(e.target.value)} className="w-full px-4 py-3 bg-white dark:bg-black border-[3px] border-black dark:border-white focus:outline-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-bold text-black dark:text-white uppercase placeholder-gray-500" />
            </div>

            {/* PAYMENT */}
            <div className="bg-white dark:bg-black border-[4px] border-black dark:border-white p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,1)]">
              <h3 className="text-lg font-black uppercase border-b-[4px] border-black dark:border-white pb-3 mb-4">{text.paymentMethod}</h3>
              <label className={`flex items-start gap-4 px-4 py-2 border-[3px] cursor-pointer shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all ${paymentMethod === 'KHQR' ? 'border-black bg-[#ffeb3b] text-black' : 'border-black bg-white text-black'}`}>
                <input type="radio" checked={paymentMethod === 'KHQR'} onChange={() => setPaymentMethod('KHQR')} className="hidden" />
                <div className={`w-6 h-6 border-[3px] border-black flex items-center justify-center bg-white mt-1`}>
                  {paymentMethod === 'KHQR' && <div className="w-2.5 h-2.5 bg-black" />}
                </div>
                <div className="w-[96px] h-[63px] bg-white border-[3px] border-black flex items-center justify-center">
                  <img src="/logo/aba-khqr.png" alt="ABA KHQR" className="w-[80px] h-[51px] object-contain" />
                </div>
                <div>
                  <h4 className="font-black text-lg uppercase">ABA KHQR</h4>
                  <p className="text-sm font-bold mt-1">{text.bakongPayment}</p>
                </div>
              </label>
            </div>

            {/* BUTTON */}
            {(store as any)?.plan?.planId?.price === 0 ? (
              <div className="w-full bg-[#f87171] text-black p-4 border-[4px] border-black text-center text-sm font-black uppercase shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                {text.freePlanMessage}
              </div>
            ) : (
              <button onClick={handleCheckout} disabled={loading || paymentStatus === 'PENDING'} className="w-full py-5 bg-black dark:bg-white text-white dark:text-black text-2xl font-black uppercase border-[4px] border-black dark:border-white flex items-center justify-center gap-3 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] active:translate-x-[8px] active:translate-y-[8px] active:shadow-none transition-all disabled:opacity-50">
                {loading ? text.processing : text.checkoutBtn}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // THEME 5: SKINCARE & BEAUTY (Clean Apothecary)
  // -------------------------------------------------------------
  if (themeStyle === 'skincare-clean') {
    return (
      <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0C0C0C] font-sans text-[#333] dark:text-[#E5E5E5] pb-32">
        {modalsJsx}
        <div className="w-full max-w-none mx-auto px-3 pt-8 pb-0 flex flex-col items-center border-b border-[#E5E5E5] dark:border-[#222] mb-10">
          <button onClick={() => router.back()} className="self-start text-[#888] hover:text-[#333] dark:hover:text-[#E5E5E5] transition-colors mb-2">
            <ChevronLeft size={20} strokeWidth={1} />
          </button>
          <h1 className="text-2xl font-light uppercase tracking-widest text-[#222] dark:text-[#FFF] text-center w-full">
            {text.checkout}
          </h1>
          <span className="text-[10px] uppercase tracking-widest mt-2 bg-[#333] text-[#FAF9F6] dark:bg-[#E5E5E5] dark:text-[#0C0C0C] px-2 py-1">
            {items.length} {isKm ? 'ទំនិញ' : 'ITEMS'}
          </span>
        </div>

        <div className="max-w-none mx-auto w-full px-3 lg:grid lg:grid-cols-12 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-8 lg:sticky lg:top-10 order-1">
            {/* ITEMS */}
            <div className="bg-white dark:bg-[#111] border border-[#E5E5E5] dark:border-[#222] p-8">
              <h3 className="text-sm font-medium uppercase tracking-widest text-[#555] dark:text-[#AAA] pb-4 mb-6 border-b border-[#E5E5E5] dark:border-[#222]">
                {isKm ? 'ទំនិញក្នុងការបញ្ជាទិញ' : 'ORDER SUMMARY'}
              </h3>
              <div className="space-y-6">
                {items.map((item) => (
                  <div key={item.cartItemId} className="flex gap-6 pb-6 border-b border-[#F0F0F0] dark:border-[#222] last:border-0 last:pb-0">
                    <div className="w-20 h-20 bg-white dark:bg-[#111] border border-[#E5E5E5] dark:border-[#222] shrink-0 p-2">
                      {item.imageUrl && <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-contain" />}
                    </div>
                    <div className="flex-1 flex flex-col justify-center min-w-0">
                      <h4 className="font-medium text-[#333] dark:text-[#E5E5E5] text-sm line-clamp-2">{isKm && item.titleKm ? item.titleKm : item.title}</h4>
                      <div className="text-[#888] text-xs mt-1 font-mono">
                        ${item.price.toFixed(2)} × {item.quantity}
                      </div>
                      {item.selectedVariants && Object.keys(item.selectedVariants).length > 0 && (
                        <p className="text-[10px] text-[#999] uppercase tracking-widest mt-1">
                          {Object.entries(item.selectedVariants).map(([k, v]) => `${k}: ${v}`).join(' | ')}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-[#333] dark:text-[#E5E5E5] text-sm">${(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PROMO */}
            <div className="bg-white dark:bg-[#111] border border-[#E5E5E5] dark:border-[#222] p-8">
              <h3 className="text-sm font-medium uppercase tracking-widest text-[#555] dark:text-[#AAA] pb-4 mb-6 border-b border-[#E5E5E5] dark:border-[#222]">{isKm ? 'លេខកូដបញ្ចុះតម្លៃ' : 'PROMO CODE'}</h3>
              <div className="flex gap-0">
                <input type="text" placeholder={isKm ? 'បញ្ចូលលេខកូដ...' : 'ENTER CODE'} value={promoInput} onChange={e => setPromoInput(e.target.value.toUpperCase())} disabled={applyingPromo || !!appliedPromo}
                  className="flex-1 px-4 py-3 bg-transparent border border-[#CCC] dark:border-[#444] border-r-0 focus:border-[#000] dark:focus:border-[#FFF] focus:outline-none text-[#222] dark:text-[#FFF] placeholder-[#999] text-xs font-medium uppercase tracking-widest" />
                {appliedPromo ? (
                  <button onClick={() => { setAppliedPromo(null); setDiscountAmount(0); setPromoInput(''); setPromoError(''); }} className="px-6 py-3 border border-[#333] dark:border-[#E5E5E5] bg-transparent text-[#333] dark:text-[#E5E5E5] text-xs font-medium uppercase tracking-widest hover:opacity-70">
                    {isKm ? 'ដកចេញ' : 'REMOVE'}
                  </button>
                ) : (
                  <button onClick={() => void handleApplyPromo()} disabled={applyingPromo || !promoInput.trim()} className="px-6 py-3 border border-[#333] dark:border-[#E5E5E5] bg-[#333] dark:bg-[#E5E5E5] text-[#FAF9F6] dark:text-[#0C0C0C] text-xs font-medium uppercase tracking-widest hover:opacity-80 disabled:opacity-50">
                    {applyingPromo ? '...' : (isKm ? 'អនុវត្ត' : 'APPLY')}
                  </button>
                )}
              </div>
              {promoError && <p className="text-xs text-[#E74C3C] mt-3 uppercase tracking-widest font-medium">{promoError}</p>}
              {appliedPromo && <p className="text-xs text-[#2ECC71] mt-3 uppercase tracking-widest font-medium">{isKm ? `លេខកូដបញ្ចុះតម្លៃ '${appliedPromo}' បានអនុវត្តដោយជោគជ័យ!` : `Promo code '${appliedPromo}' applied successfully!`}</p>}
            </div>

            {/* TOTALS */}
            <div className="bg-white dark:bg-[#111] border border-[#E5E5E5] dark:border-[#222] p-8">
              <div className="space-y-4 text-xs font-medium uppercase tracking-widest text-[#555] dark:text-[#AAA]">
                <div className="flex justify-between"><span>{text.totalProduct}</span><span className="font-mono text-[#333] dark:text-[#E5E5E5]">${totalProduct.toFixed(2)}</span></div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400"><span className="font-semibold">{text.discount}</span><span className="font-bold text-emerald-700 dark:text-emerald-400">-${discount.toFixed(2)}</span></div>
                <div className="flex justify-between"><span>{text.deliveryFee}</span><span className="font-mono text-[#333] dark:text-[#E5E5E5]">${currentDeliveryFee.toFixed(2)}</span></div>
              </div>
              <div className="flex justify-between items-center pt-6 mt-6 border-t border-[#E5E5E5] dark:border-[#222]">
                <span className="text-sm font-medium uppercase tracking-widest text-[#333] dark:text-[#E5E5E5]">{text.grandTotal}</span>
                <span className="font-mono text-xl text-[#333] dark:text-[#E5E5E5]">${grandTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-10 mt-8 lg:mt-0 order-2">
            {/* GUEST DETAILS */}
            <div className="bg-white dark:bg-[#111] border border-[#E5E5E5] dark:border-[#222] p-8">
              <h3 className="text-sm font-medium uppercase tracking-widest text-[#555] dark:text-[#AAA] pb-4 mb-6 border-b border-[#E5E5E5] dark:border-[#222]">{text.guestDetails}</h3>
              {canUseSavedAddresses && user ? (
                <div className="space-y-6">
                  {canUseSavedAddresses && user?.addresses && user.addresses.length > 1 && (
                    <div className="mb-4">
                      <label className="block text-xs font-medium uppercase tracking-widest text-[#888] mb-2">{isKm ? 'ជ្រើសរើសអាសយដ្ឋាន' : 'Select Address'}</label>
                      <select className="w-full px-0 py-3 bg-transparent border-b border-[#CCC] dark:border-[#444] focus:border-[#000] dark:focus:border-[#FFF] focus:outline-none text-[#222] dark:text-[#FFF] text-sm uppercase tracking-widest"
                        onChange={(e) => {
                          const addr = user?.addresses?.find((a: any) => a._id === e.target.value);
                          if (addr) { setGuestName(addr.recipientName); setGuestPhone(addr.phoneNumber); setGuestAddress(addr.addressString); }
                        }}
                        value={user?.addresses?.find((a: any) => a.addressString === guestAddress)?._id || ''}>
                        <option value="" disabled>{isKm ? 'ជ្រើសរើសអាសយដ្ឋាន...' : 'Select an address...'}</option>
                        {user?.addresses?.map((addr: any) => <option key={addr._id} value={addr._id}>{addr.recipientName} - {addr.addressString}</option>)}
                      </select>
                    </div>
                  )}
                  <div className="pb-4 border-b border-[#F0F0F0] dark:border-[#222]">
                    <p className="font-medium text-sm uppercase tracking-widest text-[#333] dark:text-[#E5E5E5]">{guestName}</p>
                    <p className="font-mono text-xs text-[#888] mt-1">{guestPhone}</p>
                    <p className="text-xs text-[#888] mt-3 leading-relaxed uppercase tracking-widest">{guestAddress || (isKm ? 'សូមបញ្ចូលអាសយដ្ឋានដឹកជញ្ជូន' : 'Please provide a shipping address')}</p>
                  </div>
                  <button onClick={() => { setTempName(user?.name || ''); setTempPhone(user?.phone || ''); setTempProvince(null); setTempDistrict(null); setTempCommune(null); setTempStreet(''); setIsAddressModalOpen(true); }}
                    className="text-xs font-medium uppercase tracking-widest text-[#333] dark:text-[#E5E5E5] underline underline-offset-4 hover:opacity-70 transition-opacity">
                    {isKm ? 'បញ្ចូលអាសយដ្ឋានថ្មី' : 'Add New Address'}
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-widest text-[#888] mb-1">{text.fullName}</label>
                    <input type="text" value={guestName} onChange={e => setGuestName(e.target.value)} className="w-full px-0 py-3 bg-transparent border-b border-[#CCC] dark:border-[#444] focus:border-[#000] dark:focus:border-[#FFF] focus:outline-none text-[#222] dark:text-[#FFF] placeholder-[#999] text-sm uppercase tracking-widest" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-widest text-[#888] mb-1">{text.phoneNumber}</label>
                    <input type="tel" value={guestPhone} onChange={e => setGuestPhone(e.target.value)} className="w-full px-0 py-3 bg-transparent border-b border-[#CCC] dark:border-[#444] focus:border-[#000] dark:focus:border-[#FFF] focus:outline-none text-[#222] dark:text-[#FFF] placeholder-[#999] text-sm uppercase tracking-widest font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-widest text-[#888] mb-1">{text.deliveryAddress}</label>
                    <textarea value={guestAddress} onChange={e => setGuestAddress(e.target.value)} rows={3} className="w-full px-0 py-3 bg-transparent border-b border-[#CCC] dark:border-[#444] focus:border-[#000] dark:focus:border-[#FFF] focus:outline-none text-[#222] dark:text-[#FFF] placeholder-[#999] text-sm uppercase tracking-widest resize-none" />
                    <TelegramDeliveryDetails delivery={delivery} name={guestName} phone={guestPhone} address={guestAddress} isKm={isKm}
                      onSelect={row => { setGuestName(row.recipientName); setGuestPhone(row.phoneNumber); setGuestAddress(row.addressString); }} />
                  </div>
                </div>
              )}
            </div>

            {/* DELIVERY OPTIONS */}
            <div className="bg-white dark:bg-[#111] border border-[#E5E5E5] dark:border-[#222] p-8">
              <h3 className="text-sm font-medium uppercase tracking-widest text-[#555] dark:text-[#AAA] pb-4 mb-6 border-b border-[#E5E5E5] dark:border-[#222]">{text.deliveryPartners}</h3>
              <div className="space-y-4">
                {deliveryOptions.map((partner) => (
                  <label key={partner.id} className={`flex items-center gap-4 px-4 py-2 border cursor-pointer transition-colors ${deliveryPartner === partner.id ? 'border-[#333] dark:border-[#E5E5E5] bg-[#FAF9F6] dark:bg-[#1A1A1A]' : 'border-[#E5E5E5] dark:border-[#222] hover:border-[#CCC] dark:hover:border-[#444]'}`}>
                    <input type="radio" name="delivery" value={partner.id} checked={deliveryPartner === partner.id} onChange={(e) => setDeliveryPartner(e.target.value)} className="hidden" />
                    <div className={`w-4 h-4 border flex items-center justify-center rounded-full ${deliveryPartner === partner.id ? 'border-[#333] dark:border-[#E5E5E5]' : 'border-[#CCC] dark:border-[#555]'}`}>
                      {deliveryPartner === partner.id && <div className="w-2 h-2 bg-[#333] dark:bg-[#E5E5E5] rounded-full" />}
                    </div>
                    <img src={partner.logo} alt={partner.name} className="h-8 w-12 object-contain grayscale opacity-80" />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-medium uppercase tracking-widest text-[#333] dark:text-[#E5E5E5] block">{partner.name}</span>
                    </div>
                    <span className="text-xs font-mono text-[#333] dark:text-[#E5E5E5]">
                      {(store?.deliverySettings?.isFreeDeliveryEnabled && store?.deliverySettings?.freeDeliveryThreshold > 0 && totalProduct >= store.deliverySettings.freeDeliveryThreshold)
                        ? 'FREE' : `$${partner.fee.toFixed(2)}`}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* DELIVERY NOTE */}
            <div className="bg-white dark:bg-[#111] border border-[#E5E5E5] dark:border-[#222] p-8">
              <h3 className="text-sm font-medium uppercase tracking-widest text-[#555] dark:text-[#AAA] pb-4 mb-4 border-b border-[#E5E5E5] dark:border-[#222]">{text.deliveryNote}</h3>
              <input type="text" placeholder={text.deliveryNotePlaceholder} value={deliveryNote} onChange={e => setDeliveryNote(e.target.value)} className="w-full px-0 py-3 bg-transparent border-b border-[#CCC] dark:border-[#444] focus:border-[#000] dark:focus:border-[#FFF] focus:outline-none text-[#222] dark:text-[#FFF] placeholder-[#999] text-xs uppercase tracking-widest" />
            </div>

            {/* PAYMENT */}
            <div className="bg-white dark:bg-[#111] border border-[#E5E5E5] dark:border-[#222] p-8">
              <h3 className="text-sm font-medium uppercase tracking-widest text-[#555] dark:text-[#AAA] pb-4 mb-6 border-b border-[#E5E5E5] dark:border-[#222]">{text.paymentMethod}</h3>
              <label className={`flex items-center gap-4 px-4 py-2 border cursor-pointer transition-colors ${paymentMethod === 'KHQR' ? 'border-[#333] dark:border-[#E5E5E5] bg-[#FAF9F6] dark:bg-[#1A1A1A]' : 'border-[#E5E5E5] dark:border-[#222] hover:border-[#CCC] dark:hover:border-[#444]'}`}>
                <input type="radio" checked={paymentMethod === 'KHQR'} onChange={() => setPaymentMethod('KHQR')} className="hidden" />
                <div className={`w-4 h-4 border flex items-center justify-center rounded-full ${paymentMethod === 'KHQR' ? 'border-[#333] dark:border-[#E5E5E5]' : 'border-[#CCC] dark:border-[#555]'}`}>
                  {paymentMethod === 'KHQR' && <div className="w-2 h-2 bg-[#333] dark:bg-[#E5E5E5] rounded-full" />}
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-sm uppercase tracking-widest text-[#333] dark:text-[#E5E5E5]">ABA KHQR</h4>
                  <p className="text-xs text-[#888] mt-1">{text.bakongPayment}</p>
                </div>
                <img src="/logo/aba-khqr.png" alt="ABA KHQR" className="w-[80px] h-[51px] object-contain shrink-0" />
              </label>
            </div>

            {/* BUTTON */}
            {(store as any)?.plan?.planId?.price === 0 ? (
              <div className="w-full text-center py-6 border border-[#E5E5E5] dark:border-[#222] text-[#888] text-xs font-medium uppercase tracking-widest">
                {text.freePlanMessage}
              </div>
            ) : (
              <button onClick={handleCheckout} disabled={loading || paymentStatus === 'PENDING'} className="w-full py-5 bg-[#333] dark:bg-[#E5E5E5] text-[#FAF9F6] dark:text-[#0C0C0C] text-sm font-medium uppercase tracking-widest hover:opacity-80 transition-opacity disabled:opacity-50">
                {loading ? text.processing : text.checkoutBtn}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // THEME 4: DEFAULT MODERN RETAIL (Glassmorphism & Soft Radii)
  // -------------------------------------------------------------
  if (themeStyle === 'default' || themeStyle === 'soft-rounded') {
    const checkoutCardClass = softRounded
      ? 'bg-white dark:bg-white/[0.03] border border-gray-200/80 dark:border-white/10 p-6 rounded-[18px]'
      : 'bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 p-6 rounded-3xl shadow-sm';
    const checkoutSectionClass = softRounded
      ? 'bg-white dark:bg-white/[0.03] border border-gray-200/80 dark:border-white/10 p-6 sm:p-8 rounded-[18px]'
      : 'bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5 p-6 sm:p-8 rounded-3xl shadow-sm';
    return (
      <div className={`min-h-screen font-sans text-gray-900 dark:text-white pb-32 ${softRounded ? 'bg-white dark:bg-[#0D0F14]' : 'bg-gray-50 dark:bg-[#111318]'}`}>
        {modalsJsx}
        <div className="w-full max-w-none mx-auto px-3 pt-6 pb-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button onClick={() => router.back()} className="p-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-full text-gray-700 dark:text-gray-300 hover:text-black dark:hover:text-white transition-colors shadow-sm shrink-0">
                <ChevronLeft size={20} strokeWidth={2.5} />
              </button>
              <h1 className={`text-lg sm:text-xl text-gray-900 dark:text-white truncate ${softRounded ? 'font-semibold tracking-tight' : 'font-bold'}`}>
                {text.checkout}
              </h1>
            </div>
            <span className="shrink-0 text-sm font-bold bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 px-3 py-1 rounded-full shadow-sm text-gray-600 dark:text-gray-300">
              {items.length} {isKm ? 'ទំនិញ' : 'Items'}
            </span>
          </div>
          <h2 className="mt-3 text-base sm:text-lg font-bold text-gray-900 dark:text-white">
            {isKm ? 'ទំនិញក្នុងការបញ្ជាទិញ' : 'Order Summary'}
          </h2>
        </div>

        <div className="max-w-none mx-auto w-full px-3 lg:grid lg:grid-cols-12 lg:gap-8 items-start">
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-8 order-1">

            {/* ITEMS CARD */}
            <div className={checkoutCardClass}>
              <div className="space-y-4">
                {items.map((item) => (
                  <div key={item.cartItemId} className="flex gap-4 py-4 border-b border-gray-100 dark:border-white/10 last:border-0">
                    <div className="w-20 h-20 bg-gray-50 dark:bg-black/20 rounded-2xl border border-gray-100 dark:border-white/5 shrink-0 overflow-hidden">
                      {item.imageUrl && <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-cover" />}
                    </div>
                    <div className="flex-1 flex flex-col justify-center min-w-0">
                      <h4 className="font-bold text-gray-900 dark:text-white text-sm line-clamp-2 leading-tight">{isKm && item.titleKm ? item.titleKm : item.title}</h4>
                      <div className="text-gray-500 dark:text-gray-400 text-sm font-semibold mt-1">
                        ${item.price.toFixed(2)} × {item.quantity}
                      </div>
                      {item.selectedVariants && Object.keys(item.selectedVariants).length > 0 && (
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1 flex flex-wrap gap-1">
                          {Object.entries(item.selectedVariants).map(([k, v]) => <span key={k} className="bg-gray-100 dark:bg-white/10 px-1.5 py-0.5 rounded-md">{k}: {v}</span>)}
                        </p>
                      )}
                    </div>
                    <div className="text-right flex items-center">
                      <span className="font-bold text-gray-900 dark:text-white text-base">${(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PROMO CODE */}
            <div className={checkoutCardClass}>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">{isKm ? 'លេខកូដបញ្ចុះតម្លៃ' : 'Promo Code'}</h3>
              <div className="flex gap-3">
                <input type="text" placeholder={isKm ? 'បញ្ចូលលេខកូដ...' : 'Enter code'} value={promoInput} onChange={e => setPromoInput(e.target.value.toUpperCase())} disabled={applyingPromo || !!appliedPromo}
                  className="flex-1 w-full px-4 py-3 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 focus:ring-2 focus:ring-gray-200 dark:focus:ring-white/20 focus:outline-none rounded-xl font-medium text-gray-900 dark:text-white placeholder-gray-400" />
                {appliedPromo ? (
                  <button onClick={() => { setAppliedPromo(null); setDiscountAmount(0); setPromoInput(''); setPromoError(''); }} className="px-6 py-3 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 font-bold rounded-xl shadow-sm active:scale-95 transition-all">
                    {isKm ? 'ដកចេញ' : 'Remove'}
                  </button>
                ) : (
                  <button onClick={() => void handleApplyPromo()} disabled={applyingPromo || !promoInput.trim()} className="px-6 py-3 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold rounded-xl shadow-lg hover:shadow-xl active:scale-95 transition-all disabled:opacity-50">
                    {applyingPromo ? '...' : (isKm ? 'អនុវត្ត' : 'Apply')}
                  </button>
                )}
              </div>
              {promoError && <p className="text-sm text-red-500 font-medium mt-3 px-2">{promoError}</p>}
              {appliedPromo && <p className="text-sm text-emerald-500 font-medium mt-3 px-2">{isKm ? `លេខកូដបញ្ចុះតម្លៃ '${appliedPromo}' បានអនុវត្តដោយជោគជ័យ!` : `Promo code '${appliedPromo}' applied successfully!`}</p>}
            </div>

            {/* TOTALS */}
            <div className={checkoutCardClass}>
              <div className="space-y-3 font-medium text-sm text-gray-600 dark:text-gray-400">
                <div className="flex justify-between"><span>{text.totalProduct}</span><span className="font-semibold text-gray-900 dark:text-white">${totalProduct.toFixed(2)}</span></div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400"><span className="font-semibold">{text.discount}</span><span className="font-bold text-emerald-700 dark:text-emerald-400">-${discount.toFixed(2)}</span></div>
                <div className="flex justify-between"><span>{text.deliveryFee}</span><span className="font-semibold text-gray-900 dark:text-white">${currentDeliveryFee.toFixed(2)}</span></div>
              </div>
              <div className="flex justify-between items-end pt-5 mt-5 border-t border-gray-100 dark:border-white/10">
                <span className="font-bold text-gray-900 dark:text-white text-lg">{text.grandTotal}</span>
                <span className={`font-black text-gray-900 dark:text-white text-3xl ${grandTotalText.className}`} style={grandTotalText.style}>${grandTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6 mt-8 lg:mt-0 order-2">
            {/* GUEST DETAILS */}
            <div className={checkoutSectionClass}>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">{text.guestDetails}</h3>
              {canUseSavedAddresses && user ? (
                <div className="space-y-5">
                  {canUseSavedAddresses && user?.addresses && user.addresses.length > 1 && (
                    <div className="mb-2">
                      <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">{isKm ? 'ជ្រើសរើសអាសយដ្ឋាន' : 'Select Address'}</label>
                      <select className="w-full px-4 py-3.5 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:outline-none font-medium text-gray-900 dark:text-white"
                        onChange={(e) => {
                          const addr = user?.addresses?.find((a: any) => a._id === e.target.value);
                          if (addr) { setGuestName(addr.recipientName); setGuestPhone(addr.phoneNumber); setGuestAddress(addr.addressString); }
                        }}
                        value={user?.addresses?.find((a: any) => a.addressString === guestAddress)?._id || ''}>
                        <option value="" disabled>{isKm ? 'ជ្រើសរើសអាសយដ្ឋាន...' : 'Select an address...'}</option>
                        {user?.addresses?.map((addr: any) => <option key={addr._id} value={addr._id}>{addr.recipientName} - {addr.addressString}</option>)}
                      </select>
                    </div>
                  )}
                  {softRounded ? (
                    <div className="grid gap-3">
                      <label className="min-w-0 text-sm font-medium text-gray-700 dark:text-gray-300">
                        {text.fullName}
                        <input
                          type="text"
                          autoComplete="name"
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          className="mt-1.5 w-full px-4 py-3 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:border-current focus:outline-none font-medium text-gray-900 dark:text-white"
                        />
                      </label>
                      <label className="min-w-0 text-sm font-medium text-gray-700 dark:text-gray-300">
                        {text.phoneNumber}
                        <input
                          type="tel"
                          autoComplete="tel"
                          value={guestPhone}
                          onChange={(e) => setGuestPhone(e.target.value)}
                          className="mt-1.5 w-full px-4 py-3 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:border-current focus:outline-none font-medium text-gray-900 dark:text-white"
                        />
                      </label>
                      <label className="min-w-0 text-sm font-medium text-gray-700 dark:text-gray-300">
                        {text.deliveryAddress}
                        <textarea
                          rows={3}
                          autoComplete="street-address"
                          value={guestAddress}
                          onChange={(e) => setGuestAddress(e.target.value)}
                          className="mt-1.5 w-full px-4 py-3 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:border-current focus:outline-none font-medium text-gray-900 dark:text-white resize-none"
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="p-5 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl shadow-sm">
                      <p className="font-bold text-gray-900 dark:text-white text-base">{guestName}</p>
                      <p className="font-medium text-gray-500 mt-1">{guestPhone}</p>
                      <p className="font-medium text-gray-600 dark:text-gray-400 mt-3 leading-relaxed">{guestAddress || (isKm ? 'សូមបញ្ចូលអាសយដ្ឋានដឹកជញ្ជូន' : 'Please provide a shipping address')}</p>
                    </div>
                  )}
                  <button onClick={() => { setAddressError(''); setTempName(user?.name || ''); setTempPhone(user?.phone || ''); setTempProvince(null); setTempDistrict(null); setTempCommune(null); setTempStreet(''); setIsAddressModalOpen(true); }}
                    className={`text-sm font-semibold transition-colors ${softRounded ? 'text-gray-700 dark:text-gray-300 underline underline-offset-4 hover:text-gray-900 dark:hover:text-white' : 'w-full py-3.5 bg-white dark:bg-white/10 border border-gray-200 dark:border-white/10 text-gray-700 dark:text-white font-bold rounded-2xl shadow-sm hover:shadow-md active:scale-98'}`}>
                    {isKm ? 'បញ្ចូលអាសយដ្ឋានថ្មី' : 'Add New Address'}
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <input type="text" placeholder={text.fullName} value={guestName} onChange={e => setGuestName(e.target.value)} className="w-full px-4 py-3.5 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:outline-none font-medium text-gray-900 dark:text-white placeholder-gray-400" />
                  <input type="tel" placeholder={text.phoneNumber} value={guestPhone} onChange={e => setGuestPhone(e.target.value)} className="w-full px-4 py-3.5 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:outline-none font-medium text-gray-900 dark:text-white placeholder-gray-400" />
                  <textarea placeholder={text.deliveryAddress} value={guestAddress} onChange={e => setGuestAddress(e.target.value)} rows={3} className="w-full px-4 py-3.5 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:outline-none font-medium text-gray-900 dark:text-white placeholder-gray-400 resize-none" />
                  <TelegramDeliveryDetails delivery={delivery} name={guestName} phone={guestPhone} address={guestAddress} isKm={isKm}
                    onSelect={row => { setGuestName(row.recipientName); setGuestPhone(row.phoneNumber); setGuestAddress(row.addressString); }} />
                </div>
              )}
            </div>

            {/* DELIVERY OPTIONS */}
            <div className={checkoutSectionClass}>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">{text.deliveryPartners}</h3>
              <div className="space-y-4">
                {deliveryOptions.map((partner) => (
                  <label key={partner.id}
                    className={`flex items-center gap-4 px-5 py-2.5 rounded-2xl border cursor-pointer transition-all ${deliveryPartner === partner.id ? 'bg-gray-50/50 dark:bg-white/10' : 'border-gray-200 dark:border-white/10 bg-white dark:bg-transparent'}`}
                    style={deliveryPartner === partner.id ? { borderColor: primaryColor } : undefined}>
                    <input type="radio" name="delivery" value={partner.id} checked={deliveryPartner === partner.id} onChange={(e) => setDeliveryPartner(e.target.value)} className="hidden" />
                    <div className={`w-5 h-5 border-2 flex items-center justify-center rounded-full transition-colors ${deliveryPartner === partner.id ? '' : 'border-gray-300 dark:border-gray-600'}`}
                      style={deliveryPartner === partner.id ? { borderColor: primaryColor } : undefined}>
                      {deliveryPartner === partner.id && <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: primaryColor }} />}
                    </div>
                    <img src={partner.logo} alt={partner.name} className="h-10 w-16 object-contain bg-white border border-gray-100 rounded-xl p-1.5 shrink-0 shadow-sm" />
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-bold text-gray-900 dark:text-white block">{partner.name}</span>
                      <span className="text-sm font-medium text-gray-500 block mt-0.5">{partner.desc}</span>
                    </div>
                    <span className="text-sm font-bold text-gray-900 dark:text-white bg-gray-100 dark:bg-white/10 px-3 py-1 rounded-full">
                      {(store?.deliverySettings?.isFreeDeliveryEnabled && store?.deliverySettings?.freeDeliveryThreshold > 0 && totalProduct >= store.deliverySettings.freeDeliveryThreshold)
                        ? <span className="text-emerald-600 dark:text-emerald-400">FREE</span> : `$${partner.fee.toFixed(2)}`}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* DELIVERY NOTE */}
            <div className={checkoutSectionClass}>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">{text.deliveryNote}</h3>
              <input type="text" placeholder={text.deliveryNotePlaceholder} value={deliveryNote} onChange={e => setDeliveryNote(e.target.value)} className="w-full px-4 py-3.5 bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:outline-none font-medium text-gray-900 dark:text-white placeholder-gray-400" />
            </div>

            {/* PAYMENT */}
            <div className={checkoutSectionClass}>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">{text.paymentMethod}</h3>
              <label className={`flex items-center gap-4 px-4 py-2 rounded-2xl border cursor-pointer transition-all ${paymentMethod === 'KHQR' ? 'bg-gray-50/50 dark:bg-white/10' : 'border-gray-200 dark:border-white/10 bg-white dark:bg-transparent'}`}
                style={paymentMethod === 'KHQR' ? { borderColor: primaryColor } : undefined}>
                <input type="radio" checked={paymentMethod === 'KHQR'} onChange={() => setPaymentMethod('KHQR')} className="hidden" />
                <div className={`w-5 h-5 border-2 flex items-center justify-center rounded-full transition-colors ${paymentMethod === 'KHQR' ? '' : 'border-gray-300 dark:border-gray-600'}`}
                  style={paymentMethod === 'KHQR' ? { borderColor: primaryColor } : undefined}>
                  {paymentMethod === 'KHQR' && <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: primaryColor }} />}
                </div>
                <img src="/logo/aba-khqr.png" alt="ABA KHQR" className="w-[88px] h-[59px] object-contain shrink-0" />
                <div>
                  <h4 className="font-bold text-gray-900 dark:text-white text-sm">ABA KHQR</h4>
                  <p className="text-sm font-medium text-gray-500 mt-1">{text.bakongPayment}</p>
                </div>
              </label>
            </div>

            {/* BUTTON */}
            {(store as any)?.plan?.planId?.price === 0 ? (
              <div className="w-full bg-gray-50 dark:bg-white/5 text-gray-600 dark:text-gray-400 p-6 rounded-2xl border border-gray-200 dark:border-white/10 text-center text-sm font-semibold shadow-inner">
                {text.freePlanMessage}
              </div>
            ) : (
              <button
                onClick={handleCheckout}
                disabled={loading || paymentStatus === 'PENDING'}
                className={`w-full h-14 px-6 text-base font-bold flex items-center justify-center gap-2.5 transition-opacity hover:opacity-90 active:scale-[0.99] disabled:opacity-50 ${
                  themeStyle === 'soft-rounded'
                    ? 'rounded-full'
                    : 'rounded-2xl shadow-lg'
                }`}
                style={softRounded ? { backgroundColor: primaryColor, color: primaryContrast } : undefined}
              >
                <ShieldCheck size={18} />
                <span>{loading ? text.processing : text.checkoutBtn}</span>
                {!loading && <span className="opacity-85">• ${grandTotal.toFixed(2)}</span>}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // THEME 1: FASHION EDITORIAL / AURUM (Fallback)
  // -------------------------------------------------------------
  return (
    <div className="min-h-screen bg-white dark:bg-[#0E1117] font-sans text-gray-900 dark:text-white pb-32">
      {modalsJsx}
      <div className="w-full max-w-none mx-auto px-3 pt-6 pb-0 flex items-center justify-between border-b border-gray-100 dark:border-white/[0.08] mb-8">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="p-1 -ml-1 text-gray-500 hover:text-black dark:hover:text-white transition-colors">
            <ChevronLeft size={20} strokeWidth={1.5} />
          </button>
          <h1 className="text-sm font-black uppercase tracking-widest text-gray-900 dark:text-white">
            {text.checkout}
          </h1>
        </div>
        <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
          {items.length} {isKm ? 'ទំនិញ' : 'ITEMS'}
        </span>
      </div>

      <div className="max-w-none mx-auto w-full px-3 lg:grid lg:grid-cols-12 lg:gap-10 items-start">
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-8 order-1">

          {/* ITEMS CARD */}
          <div className="bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] p-6 rounded-none shadow-sm">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-900 dark:text-white pb-3 mb-5 border-b border-gray-100 dark:border-white/[0.08]">
              {isKm ? 'ទំនិញក្នុងការបញ្ជាទិញ' : 'ORDER SUMMARY'}
            </h3>
            <div className="space-y-4 divide-y divide-gray-100 dark:divide-white/[0.04]">
              {items.map((item) => (
                <div key={item.cartItemId} className="flex gap-4 pt-4 first:pt-0">
                  <div className="w-16 h-16 bg-stone-100 dark:bg-stone-900 border border-gray-200 dark:border-white/[0.08] shrink-0 overflow-hidden">
                    {item.imageUrl && <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 flex flex-col justify-center min-w-0">
                    <h4 className="font-bold text-gray-900 dark:text-white text-xs line-clamp-1 uppercase tracking-wider">{isKm && item.titleKm ? item.titleKm : item.title}</h4>
                    <div className="text-gray-500 text-xs mt-1">
                      ${item.price.toFixed(2)} × {item.quantity}
                    </div>
                    {item.selectedVariants && Object.keys(item.selectedVariants).length > 0 && (
                      <p className="text-[10px] text-gray-400 uppercase tracking-wider mt-1">
                        {Object.entries(item.selectedVariants).map(([k, v]) => `${k}: ${v}`).join(' | ')}
                      </p>
                    )}
                  </div>
                  <div className="text-right flex items-center">
                    <span className="font-extrabold text-gray-900 dark:text-white text-xs">${(item.price * item.quantity).toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* PROMO CODE */}
          <div className="bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] p-6 rounded-none shadow-sm">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-900 dark:text-white pb-3 mb-4">{isKm ? 'លេខកូដបញ្ចុះតម្លៃ' : 'PROMO CODE'}</h3>
            <div className="flex gap-2">
              <input type="text" placeholder={isKm ? 'បញ្ចូលលេខកូដ...' : 'ENTER CODE'} value={promoInput} onChange={e => setPromoInput(e.target.value.toUpperCase())} disabled={applyingPromo || !!appliedPromo}
                className="flex-1 w-full px-4 py-2.5 bg-gray-50 dark:bg-[#0E1117] border border-gray-200 dark:border-white/10 focus:outline-none focus:border-black dark:focus:border-white rounded-none text-xs font-bold uppercase tracking-wider text-gray-900 dark:text-white placeholder-gray-400" />
              {appliedPromo ? (
                <button onClick={() => { setAppliedPromo(null); setDiscountAmount(0); setPromoInput(''); setPromoError(''); }} className="px-6 py-2.5 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs font-bold uppercase tracking-widest transition-all">
                  {isKm ? 'ដកចេញ' : 'REMOVE'}
                </button>
              ) : (
                <button onClick={() => void handleApplyPromo()} disabled={applyingPromo || !promoInput.trim()} className="px-6 py-2.5 bg-black dark:bg-white text-white dark:text-black text-xs font-bold uppercase tracking-widest hover:opacity-80 transition-all disabled:opacity-50">
                  {applyingPromo ? '...' : (isKm ? 'អនុវត្ត' : 'APPLY')}
                </button>
              )}
            </div>
            {promoError && <p className="text-xs text-red-500 font-bold mt-2">{promoError}</p>}
            {appliedPromo && <p className="text-xs text-green-600 font-bold mt-2">{isKm ? `លេខកូដបញ្ចុះតម្លៃ '${appliedPromo}' បានអនុវត្តដោយជោគជ័យ!` : `Promo code '${appliedPromo}' applied successfully!`}</p>}
          </div>

          {/* TOTALS */}
          <div className="bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] p-6 rounded-none shadow-sm">
            <div className="space-y-3 font-medium text-xs text-gray-500 dark:text-gray-400">
              <div className="flex justify-between"><span>{text.totalProduct}</span><span className="font-bold text-gray-900 dark:text-white">${totalProduct.toFixed(2)}</span></div>
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400"><span className="font-semibold">{text.discount}</span><span className="font-bold text-emerald-700 dark:text-emerald-400">-${discount.toFixed(2)}</span></div>
              <div className="flex justify-between"><span>{text.deliveryFee}</span><span className="font-bold text-gray-900 dark:text-white">${currentDeliveryFee.toFixed(2)}</span></div>
            </div>
            <div className="flex justify-between items-center pt-4 mt-4 border-t border-gray-100 dark:border-white/[0.08]">
              <span className="font-black text-gray-900 dark:text-white text-xs uppercase tracking-widest">{text.grandTotal}</span>
              <span className="font-black text-gray-900 dark:text-white text-lg">${grandTotal.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6 mt-8 lg:mt-0 order-2">
          {/* GUEST DETAILS */}
          <div className="bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] p-6 rounded-none shadow-sm">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-900 dark:text-white pb-3 mb-5 border-b border-gray-100 dark:border-white/[0.08]">{text.guestDetails}</h3>
            {canUseSavedAddresses && user ? (
              <div className="space-y-5">
                {canUseSavedAddresses && user?.addresses && user.addresses.length > 1 && (
                  <div className="mb-4">
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2">{isKm ? 'ជ្រើសរើសអាសយដ្ឋាន' : 'Select Address'}</label>
                    <select className="w-full px-4 py-3 bg-gray-50 dark:bg-[#0E1117] border border-gray-200 dark:border-white/10 focus:outline-none text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider rounded-none"
                      onChange={(e) => {
                        const addr = user?.addresses?.find((a: any) => a._id === e.target.value);
                        if (addr) { setGuestName(addr.recipientName); setGuestPhone(addr.phoneNumber); setGuestAddress(addr.addressString); }
                      }}
                      value={user?.addresses?.find((a: any) => a.addressString === guestAddress)?._id || ''}>
                      <option value="" disabled>{isKm ? 'ជ្រើសរើសអាសយដ្ឋាន...' : 'Select an address...'}</option>
                      {user?.addresses?.map((addr: any) => <option key={addr._id} value={addr._id}>{addr.recipientName} - {addr.addressString}</option>)}
                    </select>
                  </div>
                )}
                <div className="p-4 bg-stone-50 dark:bg-stone-900/30 border border-gray-200 dark:border-white/[0.08] rounded-none">
                  <p className="font-bold text-gray-900 dark:text-white text-xs uppercase tracking-wider">{guestName}</p>
                  <p className="font-mono text-gray-500 text-xs mt-1">{guestPhone}</p>
                  <p className="font-medium text-gray-600 dark:text-gray-400 text-xs mt-3 leading-relaxed uppercase tracking-wider">{guestAddress || (isKm ? 'សូមបញ្ចូលអាសយដ្ឋានដឹកជញ្ជូន' : 'Please provide a shipping address')}</p>
                </div>
                <button onClick={() => { setTempName(user?.name || ''); setTempPhone(user?.phone || ''); setTempProvince(null); setTempDistrict(null); setTempCommune(null); setTempStreet(''); setIsAddressModalOpen(true); }}
                  className="w-full py-2.5 border border-black dark:border-white text-black dark:text-white text-xs font-bold uppercase tracking-widest hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-all rounded-none">
                  {isKm ? 'បញ្ចូលអាសយដ្ឋានថ្មី' : 'Add New Address'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2">{text.fullName}</label>
                  <input type="text" value={guestName} onChange={e => setGuestName(e.target.value)} className="w-full px-4 py-3 bg-gray-50 dark:bg-[#0E1117] border border-gray-200 dark:border-white/10 focus:outline-none focus:border-black dark:focus:border-white rounded-none text-xs font-bold uppercase tracking-wider text-gray-900 dark:text-white placeholder-gray-400" />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2">{text.phoneNumber}</label>
                  <input type="tel" value={guestPhone} onChange={e => setGuestPhone(e.target.value)} className="w-full px-4 py-3 bg-gray-50 dark:bg-[#0E1117] border border-gray-200 dark:border-white/10 focus:outline-none focus:border-black dark:focus:border-white rounded-none text-xs font-bold uppercase tracking-wider text-gray-900 dark:text-white placeholder-gray-400 font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2">{text.deliveryAddress}</label>
                  <textarea value={guestAddress} onChange={e => setGuestAddress(e.target.value)} rows={3} className="w-full px-4 py-3 bg-gray-50 dark:bg-[#0E1117] border border-gray-200 dark:border-white/10 focus:outline-none focus:border-black dark:focus:border-white rounded-none text-xs font-bold uppercase tracking-wider text-gray-900 dark:text-white placeholder-gray-400 resize-none" />
                  <TelegramDeliveryDetails delivery={delivery} name={guestName} phone={guestPhone} address={guestAddress} isKm={isKm}
                    onSelect={row => { setGuestName(row.recipientName); setGuestPhone(row.phoneNumber); setGuestAddress(row.addressString); }} />
                </div>
              </div>
            )}
          </div>

          {/* DELIVERY OPTIONS */}
          <div className="bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] p-6 rounded-none shadow-sm">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-900 dark:text-white pb-3 mb-5 border-b border-gray-100 dark:border-white/[0.08]">{text.deliveryPartners}</h3>
            <div className="space-y-3">
              {deliveryOptions.map((partner) => (
                <label key={partner.id} className={`flex items-center gap-4 px-4 py-2 border rounded-none cursor-pointer transition-all ${deliveryPartner === partner.id ? 'border-black dark:border-white bg-stone-50 dark:bg-white/[0.02]' : 'border-gray-200 dark:border-white/10 bg-white dark:bg-transparent'}`}>
                  <input type="radio" name="delivery" value={partner.id} checked={deliveryPartner === partner.id} onChange={(e) => setDeliveryPartner(e.target.value)} className="hidden" />
                  <div className={`w-4 h-4 border flex items-center justify-center rounded-none ${deliveryPartner === partner.id ? 'border-black dark:border-white bg-black dark:bg-white' : 'border-gray-300 dark:border-gray-600'}`}>
                    {deliveryPartner === partner.id && <div className="w-1.5 h-1.5 bg-white dark:bg-black" />}
                  </div>
                  <img src={partner.logo} alt={partner.name} className="h-8 w-12 object-contain bg-white border border-gray-100 p-1 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-900 dark:text-white block">{partner.name}</span>
                  </div>
                  <span className="text-xs font-bold text-gray-900 dark:text-white">
                    {(store?.deliverySettings?.isFreeDeliveryEnabled && store?.deliverySettings?.freeDeliveryThreshold > 0 && totalProduct >= store.deliverySettings.freeDeliveryThreshold)
                      ? <span className="text-gray-500 uppercase">FREE</span> : `$${partner.fee.toFixed(2)}`}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* DELIVERY NOTE */}
          <div className="bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] p-6 rounded-none shadow-sm">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-900 dark:text-white pb-3 mb-4">{text.deliveryNote}</h3>
            <input type="text" placeholder={text.deliveryNotePlaceholder} value={deliveryNote} onChange={e => setDeliveryNote(e.target.value)} className="w-full px-4 py-3 bg-gray-50 dark:bg-[#0E1117] border border-gray-200 dark:border-white/10 focus:outline-none focus:border-black dark:focus:border-white rounded-none text-xs font-bold uppercase tracking-wider text-gray-900 dark:text-white placeholder-gray-400" />
          </div>

          {/* PAYMENT */}
          <div className="bg-white dark:bg-[#13161F] border border-gray-200 dark:border-white/[0.08] p-6 rounded-none shadow-sm">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-900 dark:text-white pb-3 mb-5 border-b border-gray-100 dark:border-white/[0.08]">{text.paymentMethod}</h3>
            <label className={`flex items-center gap-4 px-4 py-2 border rounded-none cursor-pointer transition-all ${paymentMethod === 'KHQR' ? 'border-black dark:border-white bg-stone-50 dark:bg-white/[0.02]' : 'border-gray-200 dark:border-white/10 bg-white dark:bg-transparent'}`}>
              <input type="radio" checked={paymentMethod === 'KHQR'} onChange={() => setPaymentMethod('KHQR')} className="hidden" />
              <div className={`w-4 h-4 border flex items-center justify-center rounded-none ${paymentMethod === 'KHQR' ? 'border-black dark:border-white bg-black dark:bg-white' : 'border-gray-300 dark:border-gray-600'}`}>
                {paymentMethod === 'KHQR' && <div className="w-1.5 h-1.5 bg-white dark:bg-black" />}
              </div>
              <div className="w-[90px] h-[57px] bg-white flex items-center justify-center shrink-0">
                <img src="/logo/aba-khqr.png" alt="ABA KHQR" className="w-[80px] h-[51px] object-contain" />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white text-xs uppercase tracking-wider">ABA KHQR</h4>
                <p className="text-[11px] font-medium text-gray-500 mt-0.5">{text.bakongPayment}</p>
              </div>
            </label>
          </div>

          {/* BUTTON */}
          {(store as any)?.plan?.planId?.price === 0 ? (
            <div className="w-full text-center py-4 bg-stone-50 dark:bg-stone-900/30 border border-gray-200 dark:border-white/10 text-gray-500 text-xs font-bold uppercase tracking-widest">
              {text.freePlanMessage}
            </div>
          ) : (
            <button onClick={handleCheckout} disabled={loading || paymentStatus === 'PENDING'} className="w-full py-3.5 bg-black hover:bg-neutral-800 dark:bg-white dark:hover:bg-gray-200 text-white dark:text-black text-xs font-bold uppercase tracking-widest transition-all rounded-none disabled:opacity-50">
              {loading ? text.processing : text.checkoutBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
