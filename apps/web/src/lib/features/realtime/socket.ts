import { apiBase } from '$lib/api/base';

const inBrowser = typeof window !== 'undefined';

export type RealtimeEvent = { operation?: string; [key: string]: unknown };

type Listener = (event: RealtimeEvent) => void;

type Connection = {
  on: (name: string, handler: (data: unknown) => void) => void;
  emit: (name: string, data: unknown) => void;
  disconnect: () => void;
  connected: boolean;
};

let socket: Connection | null = null;
let connecting: Promise<Connection | null> | null = null;
const listeners = new Set<Listener>();

const MESSAGE = 'message';
const NOTIFICATION = 'notification';

async function connect(): Promise<Connection | null> {
  if (socket) return socket;
  if (connecting) return connecting;

  connecting = (async () => {
    try {
      const { io } = await import('socket.io-client');
      const made = io(apiBase() || undefined, {
        path: '/socket.io',
        withCredentials: true,
        transports: ['websocket', 'polling']
      }) as unknown as Connection;

      made.on('connect_error', (error: unknown) => {
        console.error('The event channel refused the connection', error);
      });

      for (const name of [MESSAGE, NOTIFICATION]) {
        made.on(name, (data: unknown) => {
          const event = (data ?? {}) as RealtimeEvent;
          const filled = name === NOTIFICATION ? { operation: NOTIFICATION, ...event } : event;
          for (const listener of [...listeners]) listener(filled);
        });
      }

      socket = made;
      return made;
    } catch (error) {
      console.error('The event channel did not open', error);
      return null;
    } finally {
      connecting = null;
    }
  })();

  return connecting;
}

export function onRealtime(listener: Listener): () => void {
  if (!inBrowser) return () => {};

  listeners.add(listener);
  void connect();

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && socket) {
      socket.disconnect();
      socket = null;
    }
  };
}

export async function sendRealtime(payload: RealtimeEvent): Promise<void> {
  if (!inBrowser) return;
  const made = await connect();
  made?.emit(MESSAGE, payload);
}
