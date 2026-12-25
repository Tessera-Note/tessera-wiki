const STORAGE_KEY = 'tessera.page-aside';

class SidePanelStore {
  open = $state(false);

  hydrate() {
    try {
      this.open = localStorage.getItem(STORAGE_KEY) === 'open';
    } catch {}
  }

  toggle() {
    this.open = !this.open;
    try {
      localStorage.setItem(STORAGE_KEY, this.open ? 'open' : 'closed');
    } catch {}
  }
}

export const sidePanel = new SidePanelStore();
