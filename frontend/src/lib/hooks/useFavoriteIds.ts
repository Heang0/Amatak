import { useMemo } from 'react';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';

export function useFavoriteIds() {
  const local = useFavoritesStore(state => state.favorites);
  const account = useCustomerAuthStore(state => state.customerInfo?.favorites);
  return useMemo(() => {
    const ids = new Set(local.map(item => item.productId));
    for (const item of account || []) {
      const id = typeof item === 'string' ? item : item?._id;
      if (id) ids.add(id);
    }
    return ids;
  }, [local, account]);
}
