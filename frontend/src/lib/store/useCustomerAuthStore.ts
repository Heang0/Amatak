import { create } from 'zustand';
import { browserSession } from './browserSession';

interface CustomerAddress {
  _id: string;
  recipientName: string;
  phoneNumber: string;
  addressString: string;
  isDefault: boolean;
}

export interface CustomerInfo {
  _id: string;
  name: string;
  email: string;
  role: string;
  token: string;
  storeId?: string;
  profilePic?: string;
  phone?: string;
  address?: string;
  addresses?: CustomerAddress[];
  favorites?: any[]; // Array of populated products or just ObjectIds
}

interface CustomerAuthState {
  activeStoreId: string | null;
  customerInfo: CustomerInfo | null;
  setActiveStore: (storeId: string | null) => void;
  setCustomerInfo: (info: CustomerInfo) => void;
  logout: () => void;
}

export const useCustomerAuthStore = create<CustomerAuthState>()((set, get) => ({
  activeStoreId: null,
  customerInfo: null,
  setActiveStore: (storeId) => {
    const normalized = storeId ? storeId.trim().toLowerCase() : null;
    if (get().activeStoreId === normalized) return;
    set({ activeStoreId: normalized, customerInfo: null });
    session.setScope();
  },
  setCustomerInfo: (info) => {
    const active = get().activeStoreId;
    if (!active || info.storeId?.toLowerCase() !== active) return;
    session.login(info);
  },
  logout: () => session.logout(),
}));

const session = browserSession<CustomerInfo>(
  'customer',
  () => useCustomerAuthStore.getState().customerInfo,
  (customerInfo) => useCustomerAuthStore.setState({ customerInfo }),
  () => {},
  () => useCustomerAuthStore.getState().activeStoreId
);
