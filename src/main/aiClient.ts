import { DEFAULT_API_MODELS } from '../shared/providers';
import type { AiApiBackend, AiApiConfig, ChatMessage } from '../shared/types';

export interface BuiltApiRequest {
  url: string;
  headers: Record<string, string>;
  body: string;
}

export interface StreamCallbacks {
  onChunk: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

function getIncludedImageIndices(messages: ChatMessage[], maxImages = 2): Set<number> {
  const imageIndices: number[] = [];
  for (let i = 0; i < messages.length; i++) {
    if (messages[i].imageBase64) {
      imageIndices.push(i);
    }
  }
  return new Set(imageIndices.slice(-maxImages));
}

export function buildApiRequest(config: AiApiConfig, messages: ChatMessage[]): BuiltApiRequest {
  const model = config.model.trim() || DEFAULT_API_MODELS[config.backend];
  const apiKey = config.apiKey.trim();
  const systemPrompt = (config.systemPrompt ?? '').trim();
  const keepImages = getIncludedImageIndices(messages, 2);

  if (config.backend === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:streamGenerateContent?alt=sse`;
    const contents = messages.map((m, idx) => {
      const parts: Array<Record<string, unknown>> = [{ text: m.content }];
      if (m.imageBase64 && keepImages.has(idx)) {
        parts.push({
          inlineData: {
            mimeType: m.imageMimeType || 'image/jpeg',
            data: m.imageBase64,
          },
        });
      }
      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });
    const payload: Record<string, unknown> = { contents };
    if (systemPrompt) {
      payload.systemInstruction = {
        parts: [{ text: systemPrompt }],
      };
    }
    return {
      url,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    };
  }

  const openaiMessages: Array<Record<string, unknown>> = [];
  if (systemPrompt) {
    openaiMessages.push({ role: 'system', content: systemPrompt });
  }
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (m.imageBase64 && keepImages.has(i)) {
      const mime = m.imageMimeType || 'image/jpeg';
      openaiMessages.push({
        role: m.role,
        content: [
          { type: 'text', text: m.content },
          {
            type: 'image_url',
            image_url: { url: `data:${mime};base64,${m.imageBase64}` },
          },
        ],
      });
    } else {
      openaiMessages.push({ role: m.role, content: m.content });
    }
  }

  const openaiBody = JSON.stringify({
    model,
    messages: openaiMessages,
    stream: true,
  });

  if (config.backend === 'openai') {
    return {
      url: 'https://api.openai.com/v1/chat/completions',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: openaiBody,
    };
  }

  if (config.backend === 'deepseek') {
    return {
      url: 'https://api.deepseek.com/chat/completions',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: openaiBody,
    };
  }

  if (config.backend === 'openrouter') {
    return {
      url: 'https://openrouter.ai/api/v1/chat/completions',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://quick-ai-overlay.local',
        'X-Title': 'Quick AI Overlay',
      },
      body: openaiBody,
    };
  }

  const base = (config.baseUrl.trim() || 'http://localhost:11434/v1').replace(/\/+$/, '');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return {
    url: `${base}/chat/completions`,
    headers,
    body: openaiBody,
  };
}

export function parseSseDelta(backend: AiApiBackend, jsonPayload: string): string | null {
  const trimmed = jsonPayload.trim();
  if (!trimmed || trimmed === '[DONE]') {
    return null;
  }

  try {
    const parsed = JSON.parse(trimmed) as any;
    if (backend === 'gemini') {
      const parts = parsed?.candidates?.[0]?.content?.parts;
      if (!Array.isArray(parts)) {
        return null;
      }
      const text = parts
        .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
        .join('');
      return text || null;
    }

    const delta = parsed?.choices?.[0]?.delta?.content;
    if (typeof delta === 'string' && delta.length > 0) {
      return delta;
    }
    return null;
  } catch {
    return null;
  }
}

export class AiClient {
  private activeAbort: AbortController | null = null;

  abort(): void {
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
  }

  async streamChat(
    config: AiApiConfig,
    messages: ChatMessage[],
    callbacks: StreamCallbacks
  ): Promise<void> {
    this.abort();

    if (config.backend !== 'custom' && !config.apiKey.trim()) {
      callbacks.onError(
        `Chưa có API key cho ${config.backend}. Mở Settings (⚙) để dán key (Gemini có gói miễn phí tại Google AI Studio).`
      );
      return;
    }

    if (config.backend === 'deepseek' && messages.some((m) => Boolean(m.imageBase64))) {
      callbacks.onError(
        'DeepSeek API hiện chỉ hỗ trợ văn bản (chưa hỗ trợ ảnh chụp màn hình). Để chụp màn hình (Ctrl+Alt+Q), hãy chọn Gemini (miễn phí), OpenAI hoặc OpenRouter trong Settings.'
      );
      return;
    }

    const controller = new AbortController();
    this.activeAbort = controller;

    try {
      const req = buildApiRequest(config, messages);
      const response = await fetch(req.url, {
        method: 'POST',
        headers: req.headers,
        body: req.body,
        signal: controller.signal,
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        const snippet = errText.replace(/\s+/g, ' ').slice(0, 260);
        callbacks.onError(`HTTP ${response.status}: ${snippet || response.statusText}`);
        return;
      }

      if (!response.body) {
        callbacks.onError('Empty response stream from API.');
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) {
            continue;
          }
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') {
            callbacks.onDone();
            return;
          }
          const delta = parseSseDelta(config.backend, payload);
          if (delta) {
            callbacks.onChunk(delta);
          }
        }
      }

      if (buffer.trim().startsWith('data:')) {
        const delta = parseSseDelta(config.backend, buffer.trim().slice(5).trim());
        if (delta) {
          callbacks.onChunk(delta);
        }
      }

      callbacks.onDone();
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      callbacks.onError(err instanceof Error ? err.message : String(err));
    } finally {
      if (this.activeAbort === controller) {
        this.activeAbort = null;
      }
    }
  }
}
