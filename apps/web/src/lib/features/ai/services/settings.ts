import { post } from '$lib/api/client';

export const AI_DRIVERS = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'openrouter', label: 'OpenRouter' },
  { value: 'gemini', label: 'Google Gemini' },
  { value: 'ollama', label: 'Ollama (self-hosted)' },
  { value: 'openai-compatible', label: 'OpenAI-compatible endpoint' }
] as const;

export const WEB_SEARCH_DRIVERS = [
  { value: 'searxng', label: 'Bundled search service (no key needed)' },
  { value: 'tavily', label: 'Tavily' },
  { value: 'brave', label: 'Brave Search' },
  { value: 'off', label: 'Disabled' }
] as const;

export type AiSettings = {
  driver: string | null;
  baseUrl: string | null;
  apiKeyPreview: string | null;
  hasApiKey: boolean;
  chatModel: string | null;
  completionModel: string | null;
  embeddingDriver: string | null;
  embeddingBaseUrl: string | null;
  embeddingApiKeyPreview: string | null;
  hasEmbeddingApiKey: boolean;
  embeddingModel: string | null;
  webSearchDriver: string | null;
  webSearchBaseUrl: string | null;
  hasWebSearchApiKey: boolean;
  resolved: {
    driver: string | null;
    chatModel: string | null;
    completionModel: string | null;
    usable: boolean;
    fromEnvironment: boolean;
    embeddingDriver: string | null;
    embeddingModel: string | null;
    embeddingUsable: boolean;
  };
};

export type AiPatch = Partial<{
  driver: string;
  baseUrl: string;
  apiKey: string;
  chatModel: string;
  completionModel: string;
  embeddingDriver: string;
  embeddingBaseUrl: string;
  embeddingApiKey: string;
  embeddingModel: string;
  webSearchDriver: string;
  webSearchBaseUrl: string;
  webSearchApiKey: string;
}>;

export function aiSettings(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return post<AiSettings>('/api/ai/settings', {}, { fetcher, headers });
}

export function updateAiSettings(values: AiPatch, fetcher?: typeof fetch) {
  return post<AiSettings & { reindexScheduled: boolean }>('/api/ai/settings/update', values, {
    fetcher
  });
}

export type AiModel = { id: string; label: string };

export function aiModels(
  values: { driver?: string; baseUrl?: string; apiKey?: string; kind?: 'chat' | 'embedding' },
  fetcher?: typeof fetch
) {
  return post<{ models: AiModel[] }>('/api/ai/settings/models', values, { fetcher });
}

export function testAiConnection(fetcher?: typeof fetch) {
  return post<{ ok: boolean; message: string }>('/api/ai/settings/test', {}, { fetcher });
}

export function resetAiSettings(fetcher?: typeof fetch) {
  return post<AiSettings>('/api/ai/settings/reset', {}, { fetcher });
}
