import { create } from 'zustand';
import { browserSession } from './browserSession';

interface CustomerAddress {
  _id: string;
  recipientName: string;
  phoneNumber: string;
  addressString: string;
  isDefault: boolean;
}

interface CustomerInfo {
  _id: string;
  name: string;
  email: string;
  role: string;
  token: string;
  profilePic?: string;
  phone?: string;
  address?: string;
  addresses?: CustomerAddress[];
  favorites?: any[]; // Array of populated products or just ObjectIds
}

interface CustomerAuthState {
  customerInfo: CustomerInfo | null;
  setCustomerInfo: (info: CustomerInfo) => void;
  logout: () => void;
}

export const useCustomerAuthStore = create<CustomerAuthState>()(()=>({
  customerInfo:null,
  setCustomerInfo:info=>session.login(info),
  logout:()=>session.logout(),
}));

const session=browserSession<CustomerInfo>('customer',()=>useCustomerAuthStore.getState().customerInfo,
  customerInfo=>useCustomerAuthStore.setState({customerInfo}),()=>{});
