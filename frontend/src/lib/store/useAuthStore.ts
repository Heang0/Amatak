import { create } from 'zustand';
import { persist } from 'zustand/middleware';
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

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      _hasHydrated: false,
      setHasHydrated: (state) => set({ _hasHydrated: state }),
      setUser: (user) => set({ user }),
      logout: () => {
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
