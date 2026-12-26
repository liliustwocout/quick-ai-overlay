import type { AiApiBackend, AIProvider, ProviderId } from './types';

export const DEFAULT_PROVIDERS: AIProvider[] = [
  {
    id: 'chat',
    label: 'Direct AI Chat (API — 100% Transparent)',
    shortLabel: 'Chat',
    url: '',
  },
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    shortLabel: 'GPT',
    url: 'https://chatgpt.com',
  },
  {
    id: 'gemini',
    label: 'Gemini',
    shortLabel: 'Gemini',
    url: 'https://gemini.google.com',
  },
  {
    id: 'claude',
    label: 'Claude',
    shortLabel: 'Claude',
    url: 'https://claude.ai',
  },
  {
    id: 'perplexity',
    label: 'Perplexity',
    shortLabel: 'Perp',
    url: 'https://www.perplexity.ai',
  },
];

export const DEFAULT_API_MODELS: Record<AiApiBackend, string> = {
  gemini: 'gemini-3.5-flash-lite',
  openai: 'gpt-4o-mini',
  deepseek: 'deepseek-chat',
  openrouter: 'google/gemini-3.5-flash-lite',
  custom: 'llama3.2',
};

export function getProviderById(id: ProviderId): AIProvider {
  return DEFAULT_PROVIDERS.find((p) => p.id === id) ?? DEFAULT_PROVIDERS[0];
}

export function isProviderId(value: string): value is ProviderId {
  return DEFAULT_PROVIDERS.some((p) => p.id === value);
}

export function normalizeUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
