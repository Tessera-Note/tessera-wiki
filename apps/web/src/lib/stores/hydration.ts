let hydrated = false;

export function markAppHydrated(): void {
  hydrated = true;
}

export function appHydrated(): boolean {
  return hydrated;
}
