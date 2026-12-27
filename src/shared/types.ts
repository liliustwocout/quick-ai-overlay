import type { ActiveHotkeys } from './hotkeys';

export type Corner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export type ProviderId = 'chat' | 'chatgpt' | 'gemini' | 'claude' | 'perplexity';

export type BrowserPreference = 'auto' | 'chrome' | 'edge';

export type TextTheme = 'dark' | 'light';

export type AiApiBackend = 'gemini' | 'openai' | 'deepseek' | 'openrouter' | 'custom';

export interface AiApiConfig {
  backend: AiApiBackend;
  apiKey: string;
  model: string;
  baseUrl: string;
  systemPrompt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export interface ScreenshotPayload {
  prompt: string;
  /** What the chat shows as the question. */
  label: string;
  imageBase64: string;
  imageMimeType: string;
}

export interface AIProvider {
  id: ProviderId;
  label: string;
  shortLabel: string;
  url: string;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface AppConfig {
  configVersion: number;
  corner: Corner;
  panelWidth: number;
  panelHeight: number;
  panelX: number | null;
  panelY: number | null;
  panelOpacity: number;
  dotOpacity: number;
  activeProvider: ProviderId;
  visibleProviders: ProviderId[];
  browser: BrowserPreference;
  textTheme: TextTheme;
  aiApi: AiApiConfig;
  hoverOpenDelayMs: number;
  collapseDelayMs: number;
  pinned: boolean;
  startWithWindows: boolean;
  /** The shortcut changes the user has already been told about. */
  hotkeyNotice: string;
}

export interface PanelState {
  config: AppConfig;
  detectedBrowser: string;
  isLaunching: boolean;
  isChatMode: boolean;
  statusMessage: string | null;
  hidden: boolean;
  hotkeys: ActiveHotkeys | null;
  providers: AIProvider[];
}

export const DEFAULT_SYSTEM_PROMPT =
  'Answer as briefly as possible and go straight to the result. Do not explain unless asked. Reply in the language the user writes in.';

export const DEFAULT_API_CONFIG: AiApiConfig = {
  backend: 'gemini',
  apiKey: '',
  model: 'gemini-3.5-flash-lite',
  baseUrl: 'http://localhost:11434/v1',
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
};

export const DEFAULT_CONFIG: AppConfig = {
  configVersion: 4,
  corner: 'bottom-right',
  panelWidth: 440,
  panelHeight: 620,
  panelX: null,
  panelY: null,
  panelOpacity: 1,
  dotOpacity: 0.7,
  activeProvider: 'chat',
  visibleProviders: ['chat', 'chatgpt', 'gemini'],
  browser: 'auto',
  textTheme: 'dark',
  aiApi: { ...DEFAULT_API_CONFIG },
  hoverOpenDelayMs: 80,
  collapseDelayMs: 450,
  pinned: false,
  startWithWindows: false,
  hotkeyNotice: '',
};

export const IPC = {
  DOT_HOVER_ENTER: 'dot:hover-enter',
  DOT_HOVER_LEAVE: 'dot:hover-leave',
  DOT_CLICK: 'dot:click',
  DOT_CONTEXT_MENU: 'dot:context-menu',
  DOT_GET_OPACITY: 'dot:get-opacity',
  DOT_OPACITY_CHANGED: 'dot:opacity-changed',
  DOT_GET_THEME: 'dot:get-theme',
  DOT_THEME_CHANGED: 'dot:theme-changed',

  PANEL_GET_STATE: 'panel:get-state',
  PANEL_STATE_CHANGED: 'panel:state-changed',
  PANEL_SWITCH_PROVIDER: 'panel:switch-provider',
  PANEL_TOGGLE_PROVIDER_VISIBILITY: 'panel:toggle-provider-visibility',
  PANEL_SET_OPACITY: 'panel:set-opacity',
  PANEL_TOGGLE_PIN: 'panel:toggle-pin',
  PANEL_TOGGLE_TEXT_THEME: 'panel:toggle-text-theme',
  PANEL_CYCLE_CORNER: 'panel:cycle-corner',
  PANEL_COLLAPSE: 'panel:collapse',
  PANEL_REOPEN_TAB: 'panel:reopen-tab',
  PANEL_NAVIGATE_URL: 'panel:navigate-url',
  PANEL_OPEN_EXTERNAL: 'panel:open-external',
  PANEL_OPEN_URL_EXTERNAL: 'panel:open-url-external',
  PANEL_SET_INTERACTING: 'panel:set-interacting',
  PANEL_UPDATE_API_CONFIG: 'panel:update-api-config',
  PANEL_MOVE_PANEL: 'panel:move-panel',
  PANEL_RESIZE_PANEL: 'panel:resize-panel',
  PANEL_CAPTURE_AND_ASK: 'panel:capture-and-ask',
  PANEL_CAPTURE_REGION: 'panel:capture-region',

  REGION_SELECTED: 'region:selected',
  REGION_CANCELLED: 'region:cancelled',

  CHAT_SEND: 'chat:send',
  CHAT_ABORT: 'chat:abort',
  CHAT_CHUNK: 'chat:chunk',
  CHAT_DONE: 'chat:done',
  CHAT_ERROR: 'chat:error',
  CHAT_SCREENSHOT_TRIGGERED: 'chat:screenshot-triggered',
} as const;
