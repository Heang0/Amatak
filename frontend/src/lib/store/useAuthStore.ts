import { create } from 'zustand';
import { browserSession } from './browserSession';
import { clearAdminCache } from '../cache/adminCache';

interface User {
  _id: string;
  name: string;
  email: string;
  role: 'superadmin' | 'store_admin' | 'customer';
  profilePic?: string;
  phone?: string;
  address?: string;
  token: string;
}

interface AuthState {
  user: User | null;
  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;
  setUser: (user: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(set=>({
  user:null, _hasHydrated:false,
  setHasHydrated:value=>set({_hasHydrated:value}),
  setUser:user=>session.login(user),
  logout:()=>session.logout(),
}));

const session=browserSession<User>('admin',()=>useAuthStore.getState().user,user=>{
  if(useAuthStore.getState().user?._id!==user?._id) clearAdminCache();
  useAuthStore.setState({user});
},()=>useAuthStore.setState({_hasHydrated:true}));
