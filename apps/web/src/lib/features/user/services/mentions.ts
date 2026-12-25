import { post } from '$lib/api/client';

export type MentionTarget = {
  id: string;
  name: string | null;
  deactivated: boolean;
};

export function resolveMentions(userIds: string[], fetcher?: typeof fetch) {
  return post<MentionTarget[]>('/api/users/mentions', { userIds }, { fetcher });
}

const FRESH_MS = 5 * 60 * 1000;

type Known = { target: MentionTarget | null; at: number };

const known = new Map<string, Known>();

const waiting = new Map<
  string,
  Array<{ done: (target: MentionTarget | null) => void; fail: (error: unknown) => void }>
>();

let scheduled = false;

const BATCH = 200;

async function flush(): Promise<void> {
  scheduled = false;
  const ids = [...waiting.keys()].slice(0, BATCH);
  if (ids.length === 0) return;

  const asked = ids.map((id) => ({ id, callbacks: waiting.get(id) ?? [] }));
  for (const id of ids) waiting.delete(id);

  try {
    const found = await resolveMentions(ids);
    const byId = new Map(found.map((one) => [one.id, one]));
    const at = Date.now();
    for (const { id, callbacks } of asked) {
      const target = byId.get(id) ?? null;
      known.set(id, { target, at });
      for (const one of callbacks) one.done(target);
    }
  } catch (error) {
    for (const { callbacks } of asked) {
      for (const one of callbacks) one.fail(error);
    }
  }

  if (waiting.size > 0) schedule();
}

function schedule(): void {
  if (scheduled) return;
  scheduled = true;
  void Promise.resolve().then(flush);
}

export function mentionTarget(userId: string): Promise<MentionTarget | null> {
  const cached = known.get(userId);
  if (cached && Date.now() - cached.at < FRESH_MS) {
    return Promise.resolve(cached.target);
  }
  return new Promise((done, fail) => {
    const queue = waiting.get(userId);
    if (queue) {
      queue.push({ done, fail });
    } else {
      waiting.set(userId, [{ done, fail }]);
    }
    schedule();
  });
}
