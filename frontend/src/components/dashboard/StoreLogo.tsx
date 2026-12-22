'use client';

import { useEffect, useState } from 'react';
import { Store } from 'lucide-react';
import { getMyStore } from '@/lib/cache/adminCache';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useAuthStore } from '@/lib/store/useAuthStore';

export function useMerchantBrand() {
  const user = useAuthStore(state => state.user);
  const [brand, setBrand] = useState<{ owner: string; name: string; logo?: string }>();
  useEffect(() => {
    if (!user?.token || user.role !== 'store_admin') return;
    let version = 0;
    let retry: ReturnType<typeof setTimeout>;
    const refresh = async (attempt = 0) => {
      const id = ++version;
      clearTimeout(retry);
      const store = await getMyStore(user.token, user._id);
      if (id !== version) return;
      if (store) setBrand({ owner: user._id, name: store.name, logo: store.branding?.logoUrl });
      else if (attempt < 2) retry = setTimeout(() => refresh(attempt + 1), 1500);
    };
    const reload = () => void refresh();
    reload();
    window.addEventListener('storeUpdated', reload);
    return () => {
      version++;
      clearTimeout(retry);
      window.removeEventListener('storeUpdated', reload);
    };
  }, [user]);
  return brand?.owner === user?._id ? brand : undefined;
}

export function StoreLogo({ src, name, size = 42 }: { src?: string; name?: string; size?: number }) {
  const [failed, setFailed] = useState('');
  const optimized = getOptimizedImageUrl(src, 150);
  const url = failed === optimized ? src : optimized;
  return (
    <div style={{ width: size, height: size }} className="grid shrink-0 place-items-center overflow-hidden bg-white ring-1 ring-gray-300/40">
      {url && failed !== src
        ? <img src={url} alt={name || 'Store logo'} className="h-full w-full object-contain" onError={() => setFailed(url)} />
        : <Store size={22} className="text-[#F97316]" />}
    </div>
  );
}
