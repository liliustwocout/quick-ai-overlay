import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { ConfigStore, sanitizeConfig } from '../src/main/config';
import type { AppConfig } from '../src/shared/types';

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'quick-ai-config-'));
let fileCount = 0;

function tempConfigPath(): string {
  fileCount += 1;
  return path.join(tempRoot, `config-${fileCount}.json`);
}

after(() => fs.rmSync(tempRoot, { recursive: true, force: true }));

describe('ConfigStore first run', () => {
  it('is a first run only until the config has been saved', () => {
    const file = tempConfigPath();
    const store = new ConfigStore(file);
    assert.equal(store.isFirstRun(), true);
    store.saveSync();
    assert.equal(new ConfigStore(file).isFirstRun(), false);
  });

  it('does not treat an unreadable config as a first run', () => {
    const file = tempConfigPath();
    fs.writeFileSync(file, '{ broken', 'utf-8');
    const store = new ConfigStore(file);
    assert.equal(store.isFirstRun(), false);
    assert.equal(store.get().corner, 'bottom-right');
  });

  it('starts clearly visible on a new install', () => {
    const config = new ConfigStore(tempConfigPath()).get();
    assert.equal(config.panelOpacity, 1);
    assert.equal(config.dotOpacity, 0.7);
  });
});

describe('sanitizeConfig', () => {
  const savedByV1: Partial<AppConfig> = {
    configVersion: 4,
    panelOpacity: 0.15,
    dotOpacity: 0.25,
    textTheme: 'dark',
    aiApi: {
      backend: 'gemini',
      apiKey: 'test-key',
      model: 'gemini-3.5-flash-lite',
      baseUrl: 'http://localhost:11434/v1',
      systemPrompt: 'Chỉ trả lời đáp án ngắn gọn nhất có thể.',
    },
  };

  it('keeps what a 1.0 user already saved', () => {
    const config = sanitizeConfig(savedByV1);
    assert.equal(config.panelOpacity, 0.15);
    assert.equal(config.dotOpacity, 0.25);
    assert.deepEqual(config.aiApi, savedByV1.aiApi);
    assert.equal(config.hotkeyNotice, '');
  });

  it('remembers which shortcut notice was already shown', () => {
    const file = tempConfigPath();
    const store = new ConfigStore(file);
    store.update({ hotkeyNotice: 'Open or collapse: Ctrl+Alt+Space' });
    store.saveSync();
    assert.equal(new ConfigStore(file).get().hotkeyNotice, 'Open or collapse: Ctrl+Alt+Space');
  });
});
