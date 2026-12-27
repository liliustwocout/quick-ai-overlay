import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { clampOpacity, CORNERS } from '../shared/geometry';
import { DEFAULT_API_MODELS, isProviderId } from '../shared/providers';
import {
  DEFAULT_API_CONFIG,
  DEFAULT_CONFIG,
  type AiApiBackend,
  type AiApiConfig,
  type AppConfig,
  type BrowserPreference,
  type ProviderId,
} from '../shared/types';

const BROWSER_PREFS: readonly BrowserPreference[] = ['auto', 'chrome', 'edge'];
const API_BACKENDS: readonly AiApiBackend[] = [
  'gemini',
  'openai',
  'deepseek',
  'openrouter',
  'custom',
];

function getConfigPath(): string {
  return path.join(app.getPath('userData'), 'config.json');
}

function sanitizeAiApi(raw: Partial<AiApiConfig> | null | undefined): AiApiConfig {
  const out: AiApiConfig = { ...DEFAULT_API_CONFIG };
  if (!raw || typeof raw !== 'object') {
    return out;
  }
  if (typeof raw.backend === 'string' && (API_BACKENDS as readonly string[]).includes(raw.backend)) {
    out.backend = raw.backend as AiApiBackend;
  }
  if (typeof raw.apiKey === 'string') {
    out.apiKey = raw.apiKey.trim();
  }
  if (typeof raw.model === 'string' && raw.model.trim()) {
    out.model = raw.model.trim();
  } else {
    out.model = DEFAULT_API_MODELS[out.backend];
  }
  if (typeof raw.baseUrl === 'string' && raw.baseUrl.trim()) {
    out.baseUrl = raw.baseUrl.trim();
  }
  if (typeof raw.systemPrompt === 'string') {
    out.systemPrompt = raw.systemPrompt;
  }
  return out;
}

export function sanitizeConfig(raw: Partial<AppConfig> | null | undefined): AppConfig {
  const merged: AppConfig = {
    ...DEFAULT_CONFIG,
    visibleProviders: [...DEFAULT_CONFIG.visibleProviders],
    aiApi: { ...DEFAULT_API_CONFIG },
  };
  if (!raw || typeof raw !== 'object') {
    return merged;
  }

  const loadedVersion = typeof raw.configVersion === 'number' ? raw.configVersion : 1;

  if (typeof raw.corner === 'string' && (CORNERS as readonly string[]).includes(raw.corner)) {
    merged.corner = raw.corner;
  }
  if (typeof raw.panelWidth === 'number' && Number.isFinite(raw.panelWidth)) {
    merged.panelWidth = Math.max(320, Math.min(1920, Math.round(raw.panelWidth)));
  }
  if (typeof raw.panelHeight === 'number' && Number.isFinite(raw.panelHeight)) {
    merged.panelHeight = Math.max(300, Math.min(1440, Math.round(raw.panelHeight)));
  }
  if (typeof raw.panelX === 'number' && Number.isFinite(raw.panelX)) {
    merged.panelX = Math.round(raw.panelX);
  } else if (raw.panelX === null) {
    merged.panelX = null;
  }
  if (typeof raw.panelY === 'number' && Number.isFinite(raw.panelY)) {
    merged.panelY = Math.round(raw.panelY);
  } else if (raw.panelY === null) {
    merged.panelY = null;
  }
  if (typeof raw.panelOpacity === 'number') {
    merged.panelOpacity = clampOpacity(raw.panelOpacity);
  }
  if (typeof raw.dotOpacity === 'number') {
    merged.dotOpacity = clampOpacity(raw.dotOpacity);
  }
  if (Array.isArray(raw.visibleProviders)) {
    const valid = Array.from(
      new Set(
        raw.visibleProviders.filter(
          (id): id is ProviderId => typeof id === 'string' && isProviderId(id)
        )
      )
    );
    merged.visibleProviders = valid.length > 0 ? valid : [...DEFAULT_CONFIG.visibleProviders];
  } else {
    merged.visibleProviders = [...DEFAULT_CONFIG.visibleProviders];
  }

  // Migration v1 -> v2: ensure the new transparent 'chat' tab is visible immediately.
  if (loadedVersion < 2 && !merged.visibleProviders.includes('chat')) {
    merged.visibleProviders = ['chat', ...merged.visibleProviders];
  }
  merged.configVersion = 4;

  if (typeof raw.activeProvider === 'string' && isProviderId(raw.activeProvider)) {
    merged.activeProvider = raw.activeProvider;
  }
  if (!merged.visibleProviders.includes(merged.activeProvider)) {
    merged.activeProvider = merged.visibleProviders[0];
  }
  if (
    typeof raw.browser === 'string' &&
    (BROWSER_PREFS as readonly string[]).includes(raw.browser)
  ) {
    merged.browser = raw.browser;
  }
  if (raw.textTheme === 'dark' || raw.textTheme === 'light') {
    merged.textTheme = raw.textTheme;
  }
  merged.aiApi = sanitizeAiApi(raw.aiApi);
  if (loadedVersion < 3 && raw.aiApi?.systemPrompt === undefined) {
    merged.aiApi.systemPrompt = DEFAULT_API_CONFIG.systemPrompt;
  }
  // Migration v3 -> v4: upgrade removed gemini-2.5-flash default to gemini-3.5-flash-lite.
  if (loadedVersion < 4) {
    if (merged.aiApi.model === 'gemini-2.5-flash') {
      merged.aiApi.model = 'gemini-3.5-flash-lite';
    } else if (merged.aiApi.model === 'google/gemini-2.5-flash') {
      merged.aiApi.model = 'google/gemini-3.5-flash-lite';
    }
  }
  if (typeof raw.hoverOpenDelayMs === 'number' && Number.isFinite(raw.hoverOpenDelayMs)) {
    merged.hoverOpenDelayMs = Math.max(0, Math.min(1000, Math.round(raw.hoverOpenDelayMs)));
  }
  if (typeof raw.collapseDelayMs === 'number' && Number.isFinite(raw.collapseDelayMs)) {
    merged.collapseDelayMs = Math.max(100, Math.min(5000, Math.round(raw.collapseDelayMs)));
  }
  if (typeof raw.pinned === 'boolean') {
    merged.pinned = raw.pinned;
  }
  if (typeof raw.startWithWindows === 'boolean') {
    merged.startWithWindows = raw.startWithWindows;
  }
  if (typeof raw.hotkeyNotice === 'string') {
    merged.hotkeyNotice = raw.hotkeyNotice;
  }

  return merged;
}

export class ConfigStore {
  private config: AppConfig;
  private saveTimer: NodeJS.Timeout | null = null;
  private readonly configPath: string;
  private readonly firstRun: boolean;

  constructor(customPath?: string) {
    this.configPath = customPath ?? getConfigPath();
    this.firstRun = !fs.existsSync(this.configPath);
    this.config = this.load();
  }

  private load(): AppConfig {
    try {
      if (fs.existsSync(this.configPath)) {
        const text = fs.readFileSync(this.configPath, 'utf-8');
        return sanitizeConfig(JSON.parse(text));
      }
    } catch (err) {
      console.warn('[config] Failed to read config, using defaults:', err);
    }
    return {
      ...DEFAULT_CONFIG,
      visibleProviders: [...DEFAULT_CONFIG.visibleProviders],
      aiApi: { ...DEFAULT_API_CONFIG },
    };
  }

  /** True when no config had been saved before this launch. */
  isFirstRun(): boolean {
    return this.firstRun;
  }

  get(): AppConfig {
    return this.config;
  }

  update(patch: Partial<AppConfig>): AppConfig {
    this.config = sanitizeConfig({ ...this.config, ...patch });
    this.scheduleSave();
    return this.config;
  }

  updateApiConfig(patch: Partial<AiApiConfig>): AppConfig {
    const nextApi = sanitizeAiApi({ ...this.config.aiApi, ...patch });
    this.config = { ...this.config, aiApi: nextApi };
    this.scheduleSave();
    return this.config;
  }

  reset(): AppConfig {
    this.config = {
      ...DEFAULT_CONFIG,
      visibleProviders: [...DEFAULT_CONFIG.visibleProviders],
      aiApi: { ...DEFAULT_API_CONFIG },
    };
    this.saveSync();
    return this.config;
  }

  scheduleSave(delayMs = 250): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveSync();
    }, delayMs);
  }

  saveSync(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[config] Failed to save config:', err);
    }
  }
}
