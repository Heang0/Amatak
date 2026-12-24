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
  merchantTelegramCustomer?: boolean;
  profilePic?: string;
  phone?: string;
  address?: string;
  addresses?: CustomerAddress[];
  favorites?: any[];
}

interface CustomerAuthState {
  activeStoreId: string | null;
  customerInfo: CustomerInfo | null;
  sessionReady: boolean;
  setActiveStore: (storeId: string | null) => void;
  setCustomerInfo: (info: CustomerInfo) => void;
  logout: () => void;
}

let scopeRevision = 0;

export const useCustomerAuthStore = create<CustomerAuthState>()((set, get) => ({
  activeStoreId: null,
  customerInfo: null,
  sessionReady: false,

  setActiveStore: (storeId) => {
    const normalized = storeId
      ? storeId.trim().toLowerCase()
      : null;

    if (get().activeStoreId === normalized) return;

    const expected = ++scopeRevision;

    set({
      activeStoreId: normalized,
      customerInfo: null,
      sessionReady: false
    });

    void session.setScope().finally(() => {
      if (
        scopeRevision === expected &&
        get().activeStoreId === normalized
      ) {
        set({ sessionReady: true });
      }
    });
  },

  setCustomerInfo: (info) => {
    const active = get().activeStoreId;

    if (!active || info.storeId?.toLowerCase() !== active) return;

    session.login(info);
    set({ sessionReady: true });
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
