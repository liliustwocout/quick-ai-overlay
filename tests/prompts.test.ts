import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildScreenshotPrompt, SCREENSHOT_QUESTION } from '../src/shared/prompts';
import { DEFAULT_SYSTEM_PROMPT } from '../src/shared/types';

describe('buildScreenshotPrompt', () => {
  it('opens with the question the chat shows', () => {
    assert.ok(buildScreenshotPrompt('', 'en-US').startsWith(`${SCREENSHOT_QUESTION} `));
    assert.ok(buildScreenshotPrompt('Be formal.', 'vi-VN').startsWith(`${SCREENSHOT_QUESTION} `));
  });

  it('asks for the Windows language while the system prompt is the default', () => {
    assert.match(buildScreenshotPrompt(DEFAULT_SYSTEM_PROMPT, 'en-US'), /Reply in English\.$/);
    assert.match(buildScreenshotPrompt(DEFAULT_SYSTEM_PROMPT, 'vi-VN'), /Reply in Vietnamese\.$/);
    assert.match(buildScreenshotPrompt(DEFAULT_SYSTEM_PROMPT, 'de'), /Reply in German\.$/);
  });

  it('keeps the two Chinese scripts apart', () => {
    assert.match(buildScreenshotPrompt('', 'zh-CN'), /Reply in Simplified Chinese\.$/);
    assert.match(buildScreenshotPrompt('', 'zh-TW'), /Reply in Traditional Chinese\.$/);
  });

  it('falls back to English when Windows reports no usable language', () => {
    assert.match(buildScreenshotPrompt(DEFAULT_SYSTEM_PROMPT, ''), /Reply in English\.$/);
    assert.match(buildScreenshotPrompt(DEFAULT_SYSTEM_PROMPT, 'not a locale'), /Reply in English\.$/);
  });

  it('lets a customized system prompt decide the language', () => {
    const prompt = buildScreenshotPrompt('Chỉ trả lời đáp án ngắn gọn nhất có thể.', 'en-US');
    assert.doesNotMatch(prompt, /Reply in English/);
    assert.match(prompt, /system instructions/);
  });
});
