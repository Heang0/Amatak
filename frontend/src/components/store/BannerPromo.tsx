import { useEffect, useState } from 'react';
import { bannerKey } from '@/lib/hooks/useBannerPromo';
import { getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';

type Offer = {
  code: string;
  discountValue: number;
  discountType: 'FIXED' | 'PERCENTAGE';
  minPurchase: number;
  validUntil?: string;
};

export default function BannerPromo({ store, color, isKm }: {
  store?: { _id: string; bannerPromo?: Offer };
  color: string;
  isKm: boolean;
}) {
  const offer = store?.bannerPromo;
  const [selected, setSelected] = useState(false);
  const [manual, setManual] = useState(false);
  const [expired, setExpired] = useState(false);
  const key = bannerKey(store?._id ?? '');
  useEffect(() => {
    if (!offer) return;
    try { setSelected(sessionStorage.getItem(key) === offer.code); } catch { setManual(true); }
    const check = () => setExpired(!!offer.validUntil && Date.parse(offer.validUntil) <= Date.now());
    check();
    if (!offer.validUntil) return;
    const timer = window.setInterval(check, 15000);
    return () => window.clearInterval(timer);
  }, [key, offer]);
  if (!offer || expired) return null;
  const amount = offer.discountType === 'FIXED' ? '$' + offer.discountValue : offer.discountValue + '%';
  return (
    <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border py-1 pl-2.5 pr-1 text-xs leading-5 sm:pl-4 sm:text-sm"
      style={{ borderColor: `color-mix(in srgb, ${color} 20%, transparent)`, backgroundColor: `color-mix(in srgb, ${color} 5%, transparent)` }}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-3">
          <strong className="max-w-full border-r border-current/20 pr-2 tracking-wide [overflow-wrap:anywhere] sm:pr-3">{offer.code}</strong>
          <span className="font-medium">{isKm ? 'បញ្ចុះតម្លៃ ' + amount : amount + ' off'}</span>
          {offer.minPurchase > 0 && <span className="whitespace-nowrap opacity-75">{isKm ? 'ចាប់ពី $' : 'on orders from $'}{offer.minPurchase}</span>}
        </div>
        <div aria-live="polite" className="text-xs">
          {manual ? (isKm ? 'បញ្ចូលកូដពេលទូទាត់' : 'Enter this code at checkout') :
            selected && (isKm ? 'បានរក្សាទុកសម្រាប់ពេលទូទាត់' : 'Saved for checkout')}
        </div>
      </div>
      {!manual && <button type="button" className="relative min-h-8 shrink-0 rounded-md px-2.5 font-semibold after:absolute after:-inset-y-1.5 after:inset-x-0 sm:px-3"
        style={{ backgroundColor: color, color: getContrastTextColor(color) }}
        onClick={() => {
          try {
            if (selected) sessionStorage.removeItem(key);
            else sessionStorage.setItem(key, offer.code);
            setSelected(!selected);
          } catch { setManual(true); }
        }}>
        {selected ? (isKm ? 'លុបចេញ' : 'Remove') : (isKm ? 'ប្រើកូដ' : 'Apply')}
      </button>}
    </div>
  );
}
