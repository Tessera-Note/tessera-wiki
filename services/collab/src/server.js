import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

import { attachCollab, closeCollab, createCollabServer, startSweep } from './collab.js';
import { docxFromJson } from './docx.js';
import { htmlFromPdf } from './pdf.js';

import {
  addUniqueIdsToDoc,
  htmlToMarkdown,
  markdownToHtml,
  tiptapExtensions,
} from './extensions.js';

const require = createRequire(import.meta.url);
const { generateHTML, generateJSON } = require('@tiptap/html/server');
const { generateText } = require('@tiptap/core');

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';

const MAX_BODY = 8 * 1024 * 1024;

const MAX_PDF_BODY = Number(process.env.MAX_PDF_BODY || 280 * 1024 * 1024);

function jsonFromHtml(html) {
  const document = generateJSON(html || '', tiptapExtensions);
  try {
    return addUniqueIdsToDoc(document, tiptapExtensions);
  } catch {
    return document;
  }
}

const handlers = {
  'markdown-to-json': async (body) => ({
    content: jsonFromHtml(await markdownToHtml(body.markdown || '')),
  }),
  'html-to-json': async (body) => ({ content: jsonFromHtml(body.html || '') }),
  'json-to-html': async (body) => ({
    html: generateHTML(body.content || emptyDocument(), tiptapExtensions),
  }),
  'json-to-markdown': async (body) => ({
    markdown: htmlToMarkdown(
      generateHTML(body.content || emptyDocument(), tiptapExtensions),
    ),
  }),
  'json-to-text': async (body) => ({
    text: generateText(body.content || emptyDocument(), tiptapExtensions),
  }),
  'json-to-docx': async (body) => ({
    docx: (await docxFromJson(body.content || emptyDocument(), body.images)).toString(
      'base64',
    ),
  }),
  'pdf-to-html': async (body) => ({ html: await htmlFromPdf(body.pdf || '') }),
};

const MAX_DOCX_BODY = 144 * 1024 * 1024;

const LIMITS = { 'pdf-to-html': MAX_PDF_BODY, 'json-to-docx': MAX_DOCX_BODY };

function emptyDocument() {
  return { type: 'doc', content: [] };
}

async function readBody(request, limit = MAX_BODY) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size <= limit) chunks.push(chunk);
    else chunks.length = 0;
  }
  if (size > limit) throw new Error('body too large');
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function send(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  });
  response.end(body);
}

export function createTransformServer(stats = () => ({ connections: 0, documents: 0 })) {
  return createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
      send(response, 200, { status: 'ok' });
      return;
    }

    if (request.method === 'GET' && request.url === '/stats') {
      send(response, 200, stats());
      return;
    }

    const name = (request.url || '').replace(/^\/transform\//, '').split('?')[0];
    const handler = handlers[name];
    if (request.method !== 'POST' || !handler) {
      send(response, 404, { error: 'unknown endpoint' });
      return;
    }

    try {
      const body = await readBody(request, LIMITS[name] ?? MAX_BODY);
      send(response, 200, await handler(body));
    } catch (error) {
      send(response, 400, { error: String(error?.message || error) });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { hocuspocus, refresh } = createCollabServer();

  const server = createTransformServer(() => ({
    connections: hocuspocus.getConnectionsCount(),
    documents: hocuspocus.getDocumentsCount(),
  }));
  const channel = attachCollab(server, hocuspocus);
  const stopSweep = startSweep(hocuspocus, undefined, refresh);

  server.listen(PORT, HOST, () => {
    console.log(`Content conversion is listening on ${HOST}:${PORT}`);
    console.log(`Collaborative editing is listening on ${HOST}:${PORT}/collab`);
  });

  const stop = async () => {
    stopSweep();
    const closed = new Promise((resolve) => server.close(resolve));
    try {
      const unloaded = closeCollab(hocuspocus);
      for (const socket of channel.clients) socket.terminate();
      await unloaded;
    } catch (error) {
      console.error(error);
    }
    await closed;
    process.exit(0);
  };

  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
