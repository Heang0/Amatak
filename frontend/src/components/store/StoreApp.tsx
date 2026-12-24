'use client';

import { useEffect, useState } from 'react';

export default function StoreApp({ locale }: { locale: string }) {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    const isTelegram = Boolean(
      window.Telegram?.WebApp?.initData ||
      /[#?&]tgWebApp(?:Data|Platform|Version|StartParam)=/
        .test(window.location.hash + window.location.search)
    );
    if (!isTelegram && process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/store-worker.js', { updateViaCache: 'none' })
        .catch(error => console.warn('Offline page unavailable', error));
    }
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return offline ? (
    <div role="status" className="px-4 py-2 text-center text-sm font-medium bg-stone-900 text-white">
      {locale === 'km' ? 'គ្មានអ៊ីនធឺណិត។ សូមភ្ជាប់ឡើងវិញដើម្បីបន្តការទិញ។' : 'You’re offline. Reconnect to continue shopping.'}
    </div>
  ) : null;
}
