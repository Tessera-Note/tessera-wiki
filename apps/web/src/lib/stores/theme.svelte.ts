export type Theme = 'light' | 'dark';
export type ThemeChoice = Theme | 'auto';

const STORAGE_KEY = 'tessera.theme';

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

class ThemeStore {
  current = $state<Theme>('light');

  choice = $state<ThemeChoice>('light');

  hydrate() {
    if (typeof document === 'undefined') return;

    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {}

    this.choice = saved === 'dark' || saved === 'auto' ? saved : 'light';
    this.apply();
    this.watchSystem();
  }

  set(value: ThemeChoice) {
    this.choice = value;
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {}
    this.apply();
  }

  toggle() {
    this.set(this.current === 'dark' ? 'light' : 'dark');
  }

  private apply() {
    const shown: Theme =
      this.choice === 'auto' ? (systemPrefersDark() ? 'dark' : 'light') : this.choice;
    this.current = shown;
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', shown);
  }

  private watchSystem() {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const react = () => {
      if (this.choice === 'auto') this.apply();
    };
    if (typeof media.addEventListener === 'function') media.addEventListener('change', react);
  }
}

export const theme = new ThemeStore();
