'use client';

import { ChevronDown } from 'lucide-react';
import provinces from '../../../public/data/cambodia_geo.json';

export const geoData = provinces;
type Place = { code: string; name_km: string; name_en: string };
type Option = { value: string; label: string };

export function savedLocation(address: string, locale: string) {
  const parts = address.split(',').map(part => part.trim());
  const match = <T extends Place>(places: T[] | undefined, label: string) =>
    places?.find(place => place.name_km === label || place.name_en === label);
  const option = (place?: Place) => place
    ? { value: place.code, label: locale === 'km' ? place.name_km : place.name_en }
    : null;
  const province = parts.length >= 4 ? match(provinces, parts[parts.length - 1]) : undefined;
  const district = match(province?.districts, parts[parts.length - 2]);
  const commune = match(district?.communes, parts[parts.length - 3]);
  return {
    street: province ? parts.slice(0, -3).join(', ') : address,
    province: option(province), district: option(district), commune: option(commune),
  };
}

export default function ProfileLocationSelect({ options, value, onChange, placeholder }: {
  options: Option[];
  value: Option | null;
  onChange: (option: Option) => void;
  placeholder: string;
}) {
  return (
    <div className="relative">
      <select aria-label={placeholder} required value={value?.value ?? ''}
        className="block w-full min-w-0 min-h-10 h-10 rounded-xl border border-gray-200 bg-white py-1.5 pl-3 pr-10 text-sm text-gray-900 dark:border-white/15 dark:bg-gray-900 dark:text-white focus:border-current"
        onChange={event => {
          const next = options.find(option => option.value === event.currentTarget.value);
          if (next) onChange(next);
        }}>
        <option value="" disabled>{placeholder}</option>
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <ChevronDown aria-hidden="true" size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 opacity-70" />
    </div>
  );
}
