export type Present = {
  id: string;
  name: string;
  color: string;
  avatarUrl: string | null;
  tabs: number;
};

export type AwarenessState = {
  clientId: number;
  [key: string]: unknown;
};

export function presentPeople(states: AwarenessState[], selfClientId: number | null): Present[] {
  const found = new Map<string, Present>();

  for (const state of states) {
    if (selfClientId !== null && state.clientId === selfClientId) continue;
    const user = state.user as Partial<Present> | undefined;
    if (!user) continue;

    const name = typeof user.name === 'string' ? user.name.trim() : '';
    if (!name) continue;

    const key = typeof user.id === 'string' && user.id ? user.id : `name:${name}`;
    const known = found.get(key);
    if (known) {
      known.tabs += 1;
      continue;
    }
    found.set(key, {
      id: key,
      name,
      color: typeof user.color === 'string' ? user.color : 'currentColor',
      avatarUrl: typeof user.avatarUrl === 'string' ? user.avatarUrl : null,
      tabs: 1
    });
  }

  return [...found.values()].sort((one, two) => one.name.localeCompare(two.name));
}
