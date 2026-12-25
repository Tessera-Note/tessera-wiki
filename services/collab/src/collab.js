import { createRequire } from 'node:module';
import { hostname } from 'node:os';
import { isDeepStrictEqual } from 'node:util';

import { WebSocketServer } from 'ws';

import {
  authorize,
  claimDocument,
  keepState,
  loadDocument,
  releaseDocument,
  renewDocuments,
  rights,
  storeDocument,
} from './backend.js';
import { tiptapExtensions } from './extensions.js';

const require = createRequire(import.meta.url);

const { Hocuspocus } = require('@hocuspocus/server');
const { TiptapTransformer } = require('@hocuspocus/transformer');
const { generateText, getSchema } = require('@tiptap/core');
const { prosemirrorToYXmlFragment } = require('y-prosemirror');
const Y = require('yjs');

const schema = getSchema(tiptapExtensions);

const FIELD = 'default';

const DOCUMENT_PREFIX = 'page.';

const DEBOUNCE_MS = Number(process.env.COLLAB_DEBOUNCE_MS || 10000);
const MAX_DEBOUNCE_MS = Number(process.env.COLLAB_MAX_DEBOUNCE_MS || 45000);

const SWEEP_INTERVAL_MS = Number(process.env.COLLAB_SWEEP_INTERVAL_MS || 30000);

export const ACCESS_REVOKED = 'access.revoked';
export const ACCESS_CHANGED = 'access.changed';
export const DOCUMENT_UNREADABLE = 'document.unreadable';

const FORBIDDEN = { code: 4403, reason: 'Forbidden' };

export function pageIdOf(documentName) {
  if (typeof documentName !== 'string' || !documentName.startsWith(DOCUMENT_PREFIX)) {
    return null;
  }
  return documentName.slice(DOCUMENT_PREFIX.length) || null;
}

export function textOf(json) {
  try {
    return generateText(json, tiptapExtensions);
  } catch {
    return '';
  }
}

class UnreadableBody extends Error {}

export function bringTo(document, content) {
  const current = TiptapTransformer.fromYdoc(document, FIELD);
  if (isDeepStrictEqual(JSON.parse(JSON.stringify(current)), content)) return false;

  let wanted;
  try {
    wanted = schema.nodeFromJSON(content);
  } catch (error) {
    throw new UnreadableBody(String(error?.message || error));
  }
  try {
    if (schema.nodeFromJSON(current).eq(wanted)) return false;
  } catch {
  }
  prosemirrorToYXmlFragment(wanted, document.getXmlFragment(FIELD));
  return true;
}

const ATTEMPTS = 5;

async function settledDocument(pageId) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const answer = await loadDocument(pageId);
    const document = new Y.Doc();
    if (answer?.ydoc) {
      Y.applyUpdate(document, new Uint8Array(Buffer.from(answer.ydoc, 'base64')));
    }
    if (!answer?.content || !bringTo(document, answer.content)) {
      return { document, stamp: answer?.stamp };
    }
    const kept = await keepState({
      pageId,
      ydoc: Buffer.from(Y.encodeStateAsUpdate(document)).toString('base64'),
      stamp: answer.stamp,
    });
    if (kept?.saved) {
      log(`page.${pageId}: the state was brought to the body of the page`);
      return { document, stamp: kept.stamp };
    }
  }
  throw new Error(`the page ${pageId} kept changing while it was being read`);
}

class Contributors {
  constructor() {
    this.byDocument = new Map();
  }

  add(documentName, userId) {
    if (!userId) return;
    let known = this.byDocument.get(documentName);
    if (!known) {
      known = new Set();
      this.byDocument.set(documentName, known);
    }
    known.add(userId);
  }

  consume(documentName) {
    const known = this.byDocument.get(documentName);
    if (!known) return [];
    this.byDocument.delete(documentName);
    return [...known];
  }

  forget(documentName) {
    this.byDocument.delete(documentName);
  }
}

function log(message) {
  console.log(`[collab] ${message}`);
}

function revoke(connection, documentName, reason) {
  try {
    connection.sendStateless(JSON.stringify({ type: ACCESS_REVOKED, reason }));
  } catch {
  }
  try {
    connection.close(FORBIDDEN);
  } catch {
  }
  log(`a connection was disconnected from ${documentName}: ${reason}`);
}

function applyReadOnly(connection, readOnly, documentName) {
  if (connection.readOnly === readOnly) return;
  connection.readOnly = readOnly;
  try {
    connection.sendStateless(JSON.stringify({ type: ACCESS_CHANGED, canEdit: !readOnly }));
  } catch {
  }
  log(`${documentName}: the connection was switched to ${readOnly ? 'read-only' : 'editing'} mode`);
}

export function replicaFromEnv(value = process.env.COLLAB_REPLICA_ID) {
  return (typeof value === 'string' && value.trim()) || hostname();
}

const OWNED_ELSEWHERE = 'error.collaboration.document_owned_elsewhere';
const OWNER_STORE_UNAVAILABLE = 'error.collaboration.owner_store_unavailable';

const RENEW_BATCH = 500;

const RETRY_MS = 5000;

export function createCollabServer({
  replica = replicaFromEnv(),
  renewBatch = RENEW_BATCH,
  retryMs = RETRY_MS,
} = {}) {
  const contributors = new Contributors();

  const ownership = { renewEveryMs: null, timer: null, running: false };
  const lost = new Set();

  async function claim(documentName) {
    if (lost.has(documentName) && hocuspocus.documents.has(documentName)) {
      log(`${documentName}: the document is still unloading after the ownership mark was taken over, connection refused`);
      throw new Error('document is still unloading after ownership was lost');
    }
    let answer;
    try {
      answer = await claimDocument(documentName, replica);
    } catch (error) {
      if (error?.code === OWNED_ELSEWHERE) {
        log(
          `${documentName}: the document is open on replica ${error.params?.owner ?? 'unknown'}, connection refused`,
        );
      } else if (error?.code === OWNER_STORE_UNAVAILABLE) {
        log(`${documentName}: the ownership mark store (Redis) is unavailable, connection refused`);
      } else {
        log(
          `${documentName}: the ownership mark was not taken (${error?.message || error}), connection refused`,
        );
      }
      throw error;
    }
    lost.delete(documentName);
    startRenewal(Number(answer?.renewEveryMs) || null);
  }

  function startRenewal(everyMs) {
    if (!everyMs) return;
    if (ownership.timer && ownership.renewEveryMs === everyMs) return;
    if (ownership.timer) clearInterval(ownership.timer);
    ownership.renewEveryMs = everyMs;
    ownership.timer = setInterval(renewOnce, everyMs);
    ownership.timer.unref();
  }

  function stopRenewal() {
    if (ownership.timer) clearInterval(ownership.timer);
    ownership.timer = null;
    ownership.renewEveryMs = null;
  }

  async function renewOnce() {
    if (ownership.running) return;
    const names = [...hocuspocus.documents.keys()];
    if (names.length === 0) {
      stopRenewal();
      return;
    }
    ownership.running = true;
    try {
      for (let start = 0; start < names.length; start += renewBatch) {
        const answer = await renewDocuments(names.slice(start, start + renewBatch), replica);
        for (const one of answer?.lost ?? []) {
          dropLost(one.documentName, one.owner);
        }
      }
    } catch (error) {
      log(`the ownership marks were not renewed: ${error?.message || error}`);
    } finally {
      ownership.running = false;
    }
  }

  function dropLost(documentName, owner) {
    const document = hocuspocus.documents.get(documentName);
    if (!document) return;
    lost.add(documentName);
    log(
      `${documentName}: the ownership mark is held by replica ${owner}, connections closed, saving skipped`,
    );
    for (const connection of document.getConnections()) {
      try {
        connection.close();
      } catch {
      }
    }
  }

  const unreadable = new Map();

  const stamps = new Map();

  async function takeOutside(document) {
    const documentName = document.name;
    try {
      const settled = await settledDocument(pageIdOf(documentName));
      Y.applyUpdate(document, Y.encodeStateAsUpdate(settled.document));
      stamps.set(documentName, settled.stamp);
      log(`${documentName}: a change made past the open document was taken in`);
    } catch (error) {
      if (!(error instanceof UnreadableBody)) throw error;
      unreadable.set(documentName, error.message);
      log(`${documentName}: the body was not parsed, ${error.message}`);
      document.broadcastStateless(
        JSON.stringify({ type: DOCUMENT_UNREADABLE, reason: error.message }),
      );
    }
  }

  async function refresh(document, stamp) {
    const { name } = document;
    if (!stamp || stamps.get(name) === stamp || unreadable.has(name) || lost.has(name)) return;
    try {
      await takeOutside(document);
    } catch (error) {
      log(`${name}: the outside change was not taken in (${error?.message || error})`);
    }
  }

  async function save({ documentName, document, context }) {
    const pageId = pageIdOf(documentName);
    if (!pageId) return;

    if (unreadable.has(documentName)) {
      log(`${documentName}: saving skipped, the body was not parsed`);
      return;
    }

    if (lost.has(documentName)) {
      log(`${documentName}: saving skipped, the mark is owned by another replica`);
      return;
    }

    const editors = contributors.consume(documentName);

    let answer;
    try {
      for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
        const json = TiptapTransformer.fromYdoc(document, FIELD);
        answer = await storeDocument({
          pageId,
          userId: context?.user?.id,
          content: json,
          text: textOf(json),
          ydoc: Buffer.from(Y.encodeStateAsUpdate(document)).toString('base64'),
          contributors: editors,
          stamp: stamps.get(documentName) ?? '',
        });
        if (!answer?.conflict) break;
        await takeOutside(document);
        if (unreadable.has(documentName)) {
          log(`${documentName}: saving skipped, the body was not parsed`);
          return;
        }
      }
      if (answer?.conflict) throw new Error('the page kept changing while it was being saved');
      stamps.set(documentName, answer?.stamp);
    } catch (error) {
      for (const one of editors) contributors.add(documentName, one);
      throw error;
    }

    if (answer?.saved) {
      document.broadcastStateless(
        JSON.stringify({
          type: 'page.updated',
          updatedAt: answer.updatedAt,
          lastUpdatedById: context?.user?.id,
          lastUpdatedBy: context?.user,
        }),
      );
    }
  }

  const unsaved = new Map();

  function forgetFailure(documentName) {
    clearTimeout(unsaved.get(documentName));
    unsaved.delete(documentName);
  }

  const hocuspocus = new Hocuspocus({
    debounce: DEBOUNCE_MS,
    maxDebounce: MAX_DEBOUNCE_MS,
    quiet: true,

    async onAuthenticate({ documentName, token, connectionConfig, requestParameters }) {
      const named = requestParameters?.get('documentName') ?? null;
      if (named !== documentName) {
        log(`${documentName}: the name in the connection address did not match the document name`);
        throw new Error('document name mismatch');
      }
      const answer = await authorize(token, documentName);
      await claim(documentName);
      if (!answer?.canEdit) {
        connectionConfig.readOnly = true;
      }
      return { user: answer.user, pageId: answer.pageId };
    },

    async onLoadDocument({ documentName, document: opening }) {
      const pageId = pageIdOf(documentName);
      if (!pageId) return new Y.Doc();

      try {
        const { document, stamp } = await settledDocument(pageId);
        stamps.set(documentName, stamp);
        unreadable.delete(documentName);
        return document;
      } catch (error) {
        if (!(error instanceof UnreadableBody)) {
          opening.destroy();
          throw error;
        }
        const reason = error.message;
        unreadable.set(documentName, reason);
        log(`${documentName}: the body was not parsed, ${reason}`);
        return new Y.Doc();
      }
    },

    async connected({ documentName, connection }) {
      const reason = unreadable.get(documentName);
      if (!reason) return;
      try {
        connection.sendStateless(JSON.stringify({ type: DOCUMENT_UNREADABLE, reason }));
      } catch {
      }
    },

    async onStoreDocument(payload) {
      const { documentName, document } = payload;
      forgetFailure(documentName);
      try {
        await save(payload);
      } catch (error) {
        const refused = error?.status === 403 || error?.status === 404;
        log(
          `${documentName}: not saved (${error?.message || error})${refused ? '' : ', it will be tried again'}`,
        );
        if (refused) return;
        unsaved.set(
          documentName,
          setTimeout(() => hocuspocus.storeDocumentHooks(document, payload, true), retryMs),
        );
      }
    },

    async beforeUnloadDocument({ documentName }) {
      if (unsaved.has(documentName)) throw new Error();
    },

    async onChange({ documentName, context }) {
      contributors.add(documentName, context?.user?.id);
    },

    async afterUnloadDocument({ documentName }) {
      contributors.forget(documentName);
      unreadable.delete(documentName);
      stamps.delete(documentName);
      forgetFailure(documentName);
      if (lost.delete(documentName)) return;
      try {
        await releaseDocument(documentName, replica);
      } catch (error) {
        log(`${documentName}: the ownership mark was not released (${error?.message || error}), it will expire by its lifetime`);
      }
    },
  });

  return { hocuspocus, contributors, refresh };
}

export async function sweepOnce(hocuspocus, refresh = null) {
  for (const document of hocuspocus.documents.values()) {
    const connections = document.getConnections();
    if (connections.length === 0) continue;

    const byUser = new Map();
    for (const connection of connections) {
      const userId = connection.context?.user?.id;
      if (!userId) {
        revoke(connection, document.name, 'a connection with no user');
        continue;
      }
      const known = byUser.get(userId);
      if (known) known.push(connection);
      else byUser.set(userId, [connection]);
    }

    if (byUser.size === 0) continue;

    let answer;
    try {
      answer = await rights(document.name, [...byUser.keys()]);
    } catch (error) {
      log(`the permissions for ${document.name} were not checked: ${error?.message || error}`);
      continue;
    }

    if (answer?.gone) {
      for (const connection of connections) {
        revoke(connection, document.name, 'the page was not found');
      }
      continue;
    }

    for (const [userId, userConnections] of byUser) {
      const verdict = answer?.users?.[userId];
      if (!verdict || !verdict.allowed) {
        for (const connection of userConnections) {
          revoke(connection, document.name, 'access to the page was revoked');
        }
        continue;
      }
      for (const connection of userConnections) {
        applyReadOnly(connection, !verdict.canEdit, document.name);
      }
    }

    await refresh?.(document, answer?.stamp);
  }
}

export function startSweep(hocuspocus, intervalMs = SWEEP_INTERVAL_MS, refresh = null) {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await sweepOnce(hocuspocus, refresh);
    } catch (error) {
      log(`the permission sweep was interrupted: ${error?.message || error}`);
    } finally {
      running = false;
    }
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}

export function closeCollab(hocuspocus, { timeoutMs = 5000 } = {}) {
  return new Promise((resolve) => {
    if (hocuspocus.getDocumentsCount() === 0) {
      resolve();
      return;
    }

    const guard = setTimeout(resolve, timeoutMs);
    hocuspocus.configuration.extensions.push({
      async afterUnloadDocument({ instance }) {
        if (instance.getDocumentsCount() === 0) {
          clearTimeout(guard);
          resolve();
        }
      },
    });
    hocuspocus.closeConnections();
  });
}

export function attachCollab(httpServer, hocuspocus) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    let pathname;
    try {
      pathname = new URL(request.url, `ws://${request.headers.host || 'localhost'}/`).pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname !== '/collab') {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (websocket) => {
      hocuspocus.handleConnection(websocket, request);
    });
  });

  return wss;
}
