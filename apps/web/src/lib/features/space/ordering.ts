export type Ordered = { id: string };

export function favoritesFirst<T extends Ordered>(
  spaces: readonly T[],
  favorites: ReadonlySet<string>
): T[] {
  return [...spaces].sort((a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)));
}
