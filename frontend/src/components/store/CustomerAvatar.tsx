'use client';

import { useState, type ReactNode } from 'react';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';

export default function CustomerAvatar({ children, size = 24 }: { children: ReactNode; size?: number }) {
  const photo = useCustomerAuthStore(state => state.customerInfo?.profilePic);
  const [failed, setFailed] = useState<string>();
  if (!photo || failed === photo) return <>{children}</>;

  return (
    <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setFailed(photo)}
      style={{ width: size, height: size, borderRadius: '50%' }}
      className="shrink-0 object-cover" />
  );
}
