'use client';

import { Truck } from 'lucide-react';
import { getBrandTextProps, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';

export interface StoreDeliverySettings {
  standardDeliveryFee?: number;
  isFreeDeliveryEnabled?: boolean;
  freeDeliveryThreshold?: number;
}

export default function FreeDeliveryBanner({
  deliverySettings,
  locale = 'en',
  primaryColor = '#111111',
  themeStyle = 'soft-rounded',
  className = '',
}: {
  deliverySettings?: StoreDeliverySettings | null;
  locale?: string;
  primaryColor?: string;
  themeStyle?: string;
  className?: string;
}) {
  const threshold = Number(deliverySettings?.freeDeliveryThreshold ?? 0);
  const standardFee = Number(deliverySettings?.standardDeliveryFee ?? 0);
  // At zero minimum, checkout still charges the configured standard fee.
  if (!deliverySettings?.isFreeDeliveryEnabled || !Number.isFinite(threshold) ||
      threshold < 0 || (threshold === 0 && standardFee !== 0)) {
    return null;
  }

  const isKm = locale === 'km';
  const isSoftRounded = themeStyle === 'soft-rounded';
  const thresholdDisplay = Number.isInteger(threshold) ? threshold.toString() : threshold.toFixed(2);
  const brandText = getBrandTextProps(primaryColor);
  const contrastText = getContrastTextColor(primaryColor);

  return (
    <div
      className={`flex items-center justify-center gap-3 sm:gap-4 px-4 py-4 sm:py-5 border ${
        isSoftRounded
          ? 'rounded-[18px] bg-gray-50/80 dark:bg-white/[0.04] border-gray-200/80 dark:border-white/10'
          : 'rounded-none bg-stone-50/80 dark:bg-[#13161F] border-gray-200 dark:border-white/10'
      } ${className}`}
    >
      <div
        className={`w-10 h-10 shrink-0 flex items-center justify-center ${
          isSoftRounded ? 'rounded-full' : 'rounded-none'
        }`}
        style={{ backgroundColor: primaryColor || '#111111', color: contrastText }}
      >
        <Truck size={22} strokeWidth={1.8} aria-hidden="true" />
      </div>

      <div className="min-w-0">
        <p className="text-sm sm:text-base font-semibold leading-relaxed text-gray-900 dark:text-white">
          {threshold === 0 ? (
            isKm ? 'ដឹកជញ្ជូនឥតគិតថ្លៃគ្រប់ការបញ្ជាទិញ' : 'Free delivery on all orders'
          ) : (
            <>
              {isKm ? 'ចំណាយ ' : 'Spend '}
              <strong className={`whitespace-nowrap font-extrabold ${brandText.className}`} style={brandText.style}>
                ${thresholdDisplay}
              </strong>
              {isKm ? ' ឡើងទៅ ទទួលបានការដឹកជញ្ជូនឥតគិតថ្លៃ' : ' or more for free delivery'}
            </>
          )}
        </p>
        {standardFee > 0 && (
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
            {isKm
              ? `ថ្លៃដឹកជញ្ជូនធម្មតា៖ $${standardFee.toFixed(2)}`
              : `Standard delivery: $${standardFee.toFixed(2)}`}
          </p>
        )}
      </div>
    </div>
  );
}
