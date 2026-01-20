import { create } from 'zustand';
import type { Profile } from '@/types';

interface AuthState {
  user: Profile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (user: Profile) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

  login: (user) => {
    localStorage.setItem('crm_user', JSON.stringify(user));
    set({ user, isAuthenticated: true, isLoading: false });
  },

  logout: () => {
    localStorage.removeItem('crm_user');
    localStorage.removeItem('crm_session');
    set({ user: null, isAuthenticated: false, isLoading: false });
  },

  setLoading: (loading) => set({ isLoading: loading }),
}));

// Initialize auth from localStorage
const storedUser = localStorage.getItem('crm_user');
if (storedUser) {
  try {
    const user = JSON.parse(storedUser);
    useAuthStore.getState().login(user);
  } catch {
    localStorage.removeItem('crm_user');
  }
}
