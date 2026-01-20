import { create } from 'zustand';

interface ThemeState {
  isDark: boolean;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  isDark: localStorage.getItem('crm_theme') === 'dark',

  toggleTheme: () => set((state) => {
    const newIsDark = !state.isDark;
    localStorage.setItem('crm_theme', newIsDark ? 'dark' : 'light');
    if (newIsDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    return { isDark: newIsDark };
  }),
}));

// Initialize theme from localStorage
const isDark = localStorage.getItem('crm_theme') === 'dark';
if (isDark) {
  document.documentElement.classList.add('dark');
}
