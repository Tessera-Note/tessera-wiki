function settings() {
  return {
    apiUrl: (process.env.API_URL || 'http://tessera-v2-api:3000').replace(/\/+$/, ''),
    token: process.env.COLLAB_INTERNAL_TOKEN || '',
    timeoutMs: Number(process.env.COLLAB_BACKEND_TIMEOUT_MS || 10000),
  };
}

export class BackendError extends Error {
  constructor(status, code, message, params) {
    super(message || code || `HTTP ${status}`);
    this.name = 'BackendError';
    this.status = status;
    this.code = code;
    this.params = params || {};
  }
}

async function call(path, payload) {
  const { apiUrl, token: internalToken, timeoutMs } = settings();

  if (!internalToken) {
    throw new BackendError(0, 'collab.internal_token_missing', 'COLLAB_INTERNAL_TOKEN is not set');
  }

  if (!/^[\x21-\x7e]+$/.test(internalToken)) {
    throw new BackendError(
      0,
      'collab.internal_token_invalid',
      'COLLAB_INTERNAL_TOKEN must consist of visible Latin characters',
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-internal-token': internalToken,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    throw new BackendError(0, 'collab.backend_unreachable', String(error?.message || error));
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }

  if (!response.ok) {
    throw new BackendError(response.status, body?.code, body?.message, body?.params);
  }
  return body;
}

export function authorize(token, documentName) {
  return call('/api/internal/collab/authorize', { token, documentName });
}

export function loadDocument(pageId) {
  return call('/api/internal/collab/document', { pageId });
}

export function storeDocument(payload) {
  return call('/api/internal/collab/store', payload);
}

export function keepState(payload) {
  return call('/api/internal/collab/state', payload);
}

export function rights(documentName, userIds) {
  return call('/api/internal/collab/rights', { documentName, userIds });
}

export function claimDocument(documentName, replica) {
  return call('/api/internal/collab/owner', { documentName, replica });
}

export function renewDocuments(documents, replica) {
  return call('/api/internal/collab/owner/renew', { documents, replica });
}

export function releaseDocument(documentName, replica) {
  return call('/api/internal/collab/owner/release', { documentName, replica });
}
