import { createRequire } from 'node:module';

import { tiptapExtensions } from './extensions.js';

const require = createRequire(import.meta.url);

const { pageNodeToDocxBuffer } = require('@tessera/editor-ext');
const { getSchema } = require('@tiptap/core');
const { Node } = require('@tiptap/pm/model');

const MISSING = new Uint8Array(0);

export function nodeFromJson(json) {
  const schema = getSchema(tiptapExtensions);
  try {
    return Node.fromJSON(schema, json);
  } catch (error) {
    if (!String(error?.message || '').includes('Unknown node type')) {
      throw error;
    }
    return Node.fromJSON(schema, stripUnknown(json, schema));
  }
}

function stripUnknown(json, schema) {
  if (!json || typeof json !== 'object') return json;
  if (!Array.isArray(json.content)) return json;

  const content = [];
  for (const child of json.content) {
    const cleaned = stripUnknown(child, schema);
    if (!cleaned || typeof cleaned !== 'object') continue;
    if (cleaned.type === 'text' || schema.nodes[cleaned.type]) {
      content.push(cleaned);
      continue;
    }
    if (Array.isArray(cleaned.content)) content.push(...cleaned.content);
  }
  return { ...json, content };
}

export async function docxFromJson(json, images = {}) {
  const doc = nodeFromJson(json);

  const decoded = new Map();
  for (const [src, value] of Object.entries(images || {})) {
    if (typeof value !== 'string' || !value) continue;
    decoded.set(src, new Uint8Array(Buffer.from(value, 'base64')));
  }

  return pageNodeToDocxBuffer(doc, (src) => decoded.get(src) || MISSING);
}
