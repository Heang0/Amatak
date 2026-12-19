import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { clearAdminCache } from '../cache/adminCache';

const sessionRequest = (action: 'refresh'|'logout') =>
  fetch('/api/auth/'+action,{
    method:'POST', credentials:'include', headers:{'X-Amatak-Session':'1'},
  });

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

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      _hasHydrated: false,
      setHasHydrated: (state) => set({ _hasHydrated: state }),
      setUser: (user) => {
        if (useAuthStore.getState().user?._id !== user._id) clearAdminCache();
        set({ user });
      },
      logout: () => {
        void sessionRequest('logout').catch(()=>console.warn('Could not revoke remote session'));
        clearAdminCache();
        set({ user: null });
      },
    }),
    {
      name: 'auth-storage',
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

if (typeof window !== 'undefined') {
  let active = false;
  const refresh = async () => {
    const current = useAuthStore.getState().user;
    if (!current?.token || active) return;
    active = true;
    try {
      const payload = current.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
      const claims = JSON.parse(atob(payload));
      if (claims.sid && claims.exp * 1000 > Date.now()+120000) return;
      const response = await sessionRequest('refresh');
      if (useAuthStore.getState().user?.token !== current.token) return;
      if (response.status === 401) {
        clearAdminCache();
        useAuthStore.setState({user:null});
      } else if (response.ok) {
        const data = await response.json();
        if (data._id === current._id && useAuthStore.getState().user?.token === current.token) {
          useAuthStore.getState().setUser({...current,token:data.token});
        }
      }
    } catch {
      // Retry after temporary network failures.
    } finally {
      active = false;
    }
  };
  void refresh();
  window.setInterval(refresh,60000);
  window.addEventListener('focus',refresh);
}
