const STORAGE_KEY = 'tessera.share.wide';

class ShareWidth {
  wide = $state(false);

  hydrate(): void {
    if (typeof window === 'undefined') return;
    try {
      this.wide = localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {}
  }

  toggle(): void {
    this.wide = !this.wide;
    try {
      localStorage.setItem(STORAGE_KEY, String(this.wide));
    } catch {}
  }
}

export const shareWidth = new ShareWidth();
