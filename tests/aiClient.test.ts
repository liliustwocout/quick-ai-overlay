import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AiClient, buildApiRequest, parseSseDelta } from '../src/main/aiClient';
import { DEFAULT_API_CONFIG, type AiApiConfig, type ChatMessage } from '../src/shared/types';

describe('buildApiRequest', () => {
  it('builds Gemini SSE request with x-goog-api-key, systemInstruction, and role mapping', () => {
    const req = buildApiRequest(
      {
        backend: 'gemini',
        apiKey: 'gm-test-key',
        model: 'gemini-3.5-flash-lite',
        baseUrl: '',
        systemPrompt: 'Only return the shortest answer.',
      },
      [
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello' },
        { role: 'user', content: 'Help' },
      ]
    );
    assert.ok(req.url.includes('gemini-3.5-flash-lite:streamGenerateContent?alt=sse'));
    assert.equal(req.headers['x-goog-api-key'], 'gm-test-key');
    const body = JSON.parse(req.body);
    assert.deepEqual(
      body.contents.map((c: any) => c.role),
      ['user', 'model', 'user']
    );
    assert.deepEqual(body.systemInstruction, {
      parts: [{ text: 'Only return the shortest answer.' }],
    });
  });

  it('builds Gemini multimodal vision request with inlineData', () => {
    const req = buildApiRequest(
      {
        backend: 'gemini',
        apiKey: 'gm-test-key',
        model: 'gemini-3.5-flash-lite',
        baseUrl: '',
        systemPrompt: '',
      },
      [
        {
          role: 'user',
          content: 'Solve this',
          imageBase64: 'AAA=',
          imageMimeType: 'image/jpeg',
        },
      ]
    );
    const body = JSON.parse(req.body);
    assert.equal(body.systemInstruction, undefined);
    assert.deepEqual(body.contents[0].parts, [
      { text: 'Solve this' },
      { inlineData: { mimeType: 'image/jpeg', data: 'AAA=' } },
    ]);
  });

  it('builds OpenAI streaming request with system prompt and image_url', () => {
    const req = buildApiRequest(
      {
        backend: 'openai',
        apiKey: 'sk-test',
        model: 'gpt-4o-mini',
        baseUrl: '',
        systemPrompt: 'Be brief.',
      },
      [
        {
          role: 'user',
          content: 'Answer?',
          imageBase64: 'BBB=',
          imageMimeType: 'image/jpeg',
        },
      ]
    );
    assert.equal(req.url, 'https://api.openai.com/v1/chat/completions');
    assert.equal(req.headers.Authorization, 'Bearer sk-test');
    const body = JSON.parse(req.body);
    assert.equal(body.stream, true);
    assert.equal(body.model, 'gpt-4o-mini');
    assert.deepEqual(body.messages[0], { role: 'system', content: 'Be brief.' });
    assert.deepEqual(body.messages[1].content, [
      { type: 'text', text: 'Answer?' },
      { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,BBB=' } },
    ]);
  });

  it('builds DeepSeek streaming request with system prompt', () => {
    const req = buildApiRequest(
      {
        backend: 'deepseek',
        apiKey: 'ds-test',
        model: 'deepseek-chat',
        baseUrl: '',
        systemPrompt: 'Chỉ trả lời ngắn gọn.',
      },
      [{ role: 'user', content: '2+2=?' }]
    );
    assert.equal(req.url, 'https://api.deepseek.com/chat/completions');
    assert.equal(req.headers.Authorization, 'Bearer ds-test');
    const body = JSON.parse(req.body);
    assert.equal(body.stream, true);
    assert.equal(body.model, 'deepseek-chat');
    assert.deepEqual(body.messages[0], { role: 'system', content: 'Chỉ trả lời ngắn gọn.' });
  });

  it('builds OpenRouter request with referer headers', () => {
    const req = buildApiRequest(
      {
        backend: 'openrouter',
        apiKey: 'or-test',
        model: 'google/gemini-3.5-flash-lite',
        baseUrl: '',
        systemPrompt: '',
      },
      [{ role: 'user', content: 'Ping' }]
    );
    assert.equal(req.url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.ok(req.headers['HTTP-Referer']);
  });

  it('builds custom OpenAI-compatible request without key when empty', () => {
    const req = buildApiRequest(
      {
        backend: 'custom',
        apiKey: '',
        model: 'llama3.2',
        baseUrl: 'http://localhost:11434/v1/',
        systemPrompt: '',
      },
      [{ role: 'user', content: 'Ping' }]
    );
    assert.equal(req.url, 'http://localhost:11434/v1/chat/completions');
    assert.equal(req.headers.Authorization, undefined);
    const body = JSON.parse(req.body);
    assert.equal(body.messages.length, 1);
  });
});

describe('parseSseDelta', () => {
  it('parses Gemini SSE chunk text', () => {
    const payload = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'Xin ' }, { text: 'chao' }] } }],
    });
    assert.equal(parseSseDelta('gemini', payload), 'Xin chao');
  });

  it('parses OpenAI SSE chunk delta', () => {
    const payload = JSON.stringify({
      choices: [{ delta: { content: 'Hello!' } }],
    });
    assert.equal(parseSseDelta('openai', payload), 'Hello!');
    assert.equal(parseSseDelta('openrouter', payload), 'Hello!');
  });

  it('returns null on [DONE], empty, or invalid JSON', () => {
    assert.equal(parseSseDelta('openai', '[DONE]'), null);
    assert.equal(parseSseDelta('gemini', ''), null);
    assert.equal(parseSseDelta('gemini', '{not json'), null);
  });
});

describe('AiClient setup errors', () => {
  async function errorFor(config: AiApiConfig, messages: ChatMessage[]): Promise<string> {
    let error = '';
    await new AiClient().streamChat(config, messages, {
      onChunk: () => assert.fail('no request should be sent'),
      onDone: () => assert.fail('no request should be sent'),
      onError: (message) => {
        error = message;
      },
    });
    return error;
  }

  it('explains a missing API key in English', async () => {
    const error = await errorFor({ ...DEFAULT_API_CONFIG }, [{ role: 'user', content: 'Hi' }]);
    assert.match(error, /No API key for gemini/);
    assert.match(error, /Settings/);
  });

  it('explains in English that DeepSeek cannot read screenshots', async () => {
    const error = await errorFor({ ...DEFAULT_API_CONFIG, backend: 'deepseek', apiKey: 'test-key' }, [
      { role: 'user', content: 'Hi', imageBase64: 'AAA=', imageMimeType: 'image/jpeg' },
    ]);
    assert.match(error, /DeepSeek only accepts text/);
  });
});
