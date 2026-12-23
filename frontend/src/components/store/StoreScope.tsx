'use client';

import { useLayoutEffect } from 'react';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useCartStore } from '@/lib/store/useCartStore';

export default function StoreScope({ storeId }: { storeId: string }) {
  useLayoutEffect(() => {
    useCustomerAuthStore.getState().setActiveStore(storeId);
    useCartStore.getState().setActiveStore(storeId);
  }, [storeId]);

  return null;
}
