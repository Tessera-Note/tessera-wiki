export type Frame =
  | { type: 'chat_created'; chat: { id: string; title: string | null } }
  | { type: 'content'; content: string }
  | { type: 'tool_call'; name: string; arguments: unknown }
  | { type: 'tool_result'; name: string; isError: boolean }
  | { type: 'plan'; messageId: string; steps: { tool: string; args: unknown }[] }
  | { type: 'done'; messageId: string }
  | { type: 'error'; error: string; message?: string };

export const DONE = '[DONE]';

export async function* readFrames(chunks: AsyncIterable<string>): AsyncGenerator<Frame> {
  for await (const payload of readData(chunks)) {
    const frame = parse(payload);
    if (frame) yield frame as Frame;
  }
}

export async function* readData(chunks: AsyncIterable<string>): AsyncGenerator<string> {
  let rest = '';

  for await (const chunk of chunks) {
    rest += chunk;
    const lines = rest.split('\n');
    rest = lines.pop() ?? '';
    for (const line of lines) {
      const payload = payloadOf(line);
      if (payload) yield payload;
    }
  }

  const last = payloadOf(rest);
  if (last) yield last;
}

function payloadOf(line: string): string | null {
  if (!line.startsWith('data:')) return null;
  const payload = line.slice(5).trim();
  if (!payload || payload === DONE) return null;
  return payload;
}

function parse(payload: string): unknown {
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}
