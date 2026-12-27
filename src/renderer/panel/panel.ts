export {};

type AiApiBackend = 'gemini' | 'openai' | 'deepseek' | 'openrouter' | 'custom';

interface AiApiConfig {
  backend: AiApiBackend;
  apiKey: string;
  model: string;
  baseUrl: string;
  systemPrompt: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  imageBase64?: string;
  imageMimeType?: string;
}

interface ScreenshotPayload {
  prompt: string;
  label: string;
  imageBase64: string;
  imageMimeType: string;
}

interface AIProvider {
  id: string;
  label: string;
  shortLabel: string;
  url: string;
}

interface AppConfig {
  corner: string;
  panelWidth: number;
  panelHeight: number;
  panelOpacity: number;
  dotOpacity: number;
  activeProvider: string;
  visibleProviders: string[];
  browser: string;
  textTheme: 'dark' | 'light';
  aiApi: AiApiConfig;
  pinned: boolean;
}

interface ActiveHotkeys {
  toggle: string | null;
  captureRegion: string | null;
  captureScreen: string | null;
  theme: string | null;
  pin: string | null;
}

interface PanelState {
  config: AppConfig;
  detectedBrowser: string;
  isLaunching: boolean;
  isChatMode: boolean;
  statusMessage: string | null;
  hidden: boolean;
  hotkeys: ActiveHotkeys | null;
  providers: AIProvider[];
}

interface PanelAPI {
  getState: () => Promise<PanelState>;
  onStateChange: (callback: (state: PanelState) => void) => void;
  switchProvider: (id: string) => void;
  toggleProviderVisibility: (id: string) => void;
  setOpacity: (value: number) => void;
  togglePin: () => void;
  toggleTextTheme: () => void;
  cycleCorner: () => void;
  collapse: () => void;
  reopenTab: () => void;
  navigateUrl: (url: string) => void;
  openExternal: () => void;
  openUrlExternal: (url: string) => void;
  setInteracting: (interacting: boolean) => void;
  updateApiConfig: (patch: Partial<AiApiConfig>) => void;
  movePanel: (x: number, y: number) => void;
  resizePanel: (width: number, height: number) => void;
  captureAndAsk: (prompt?: string) => void;
  captureRegion: (prompt?: string) => void;
  sendChat: (messages: ChatMessage[]) => void;
  abortChat: () => void;
  onChatChunk: (callback: (text: string) => void) => void;
  onChatDone: (callback: () => void) => void;
  onChatError: (callback: (message: string) => void) => void;
  onScreenshotTriggered: (callback: (payload: ScreenshotPayload) => void) => void;
}

declare global {
  interface Window {
    panelAPI: PanelAPI;
  }
}

const DEFAULT_MODELS: Record<AiApiBackend, string> = {
  gemini: 'gemini-3.5-flash-lite',
  openai: 'gpt-4o-mini',
  deepseek: 'deepseek-chat',
  openrouter: 'google/gemini-3.5-flash-lite',
  custom: 'llama3.2',
};

const API_KEY_LINKS: Record<AiApiBackend, { label: string; url: string } | null> = {
  gemini: { label: 'Get free Gemini key ↗', url: 'https://aistudio.google.com/apikey' },
  openai: { label: 'Get OpenAI key ↗', url: 'https://platform.openai.com/api-keys' },
  deepseek: { label: 'Get DeepSeek key ↗', url: 'https://platform.deepseek.com/api_keys' },
  openrouter: { label: 'Get OpenRouter key ↗', url: 'https://openrouter.ai/keys' },
  custom: null,
};

function updateGetKeyLink(backend: AiApiBackend): void {
  const link = API_KEY_LINKS[backend];
  if (!link) {
    btnGetKey.classList.add('hidden');
    return;
  }
  btnGetKey.classList.remove('hidden');
  btnGetKey.textContent = link.label;
}

type SubBarMode = 'opacity' | 'url' | 'settings';

const toolbarEl = document.getElementById('toolbar') as HTMLElement;
const tabsEl = document.getElementById('tabs') as HTMLDivElement;
const badgeEl = document.getElementById('browser-badge') as HTMLSpanElement;
const btnReopen = document.getElementById('btn-reopen') as HTMLButtonElement;
const btnRegion = document.getElementById('btn-region') as HTMLButtonElement;
const btnCapture = document.getElementById('btn-capture') as HTMLButtonElement;
const btnUrlToggle = document.getElementById('btn-url-toggle') as HTMLButtonElement;
const btnSettings = document.getElementById('btn-settings') as HTMLButtonElement;
const btnPin = document.getElementById('btn-pin') as HTMLButtonElement;
const btnTheme = document.getElementById('btn-theme') as HTMLButtonElement;
const btnCollapse = document.getElementById('btn-collapse') as HTMLButtonElement;

const opacityBar = document.getElementById('opacity-bar') as HTMLDivElement;
const opacitySlider = document.getElementById('opacity-slider') as HTMLInputElement;
const opacityValue = document.getElementById('opacity-value') as HTMLSpanElement;
const presetButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#presets .chip'));

const urlBar = document.getElementById('url-bar') as HTMLFormElement;
const urlInput = document.getElementById('url-input') as HTMLInputElement;
const btnOpenExt = document.getElementById('btn-open-ext') as HTMLButtonElement;
const btnUrlClose = document.getElementById('btn-url-close') as HTMLButtonElement;

const settingsBar = document.getElementById('settings-bar') as HTMLDivElement;
const settingsProvidersEl = document.getElementById('settings-providers') as HTMLDivElement;
const btnSettingsClose = document.getElementById('btn-settings-close') as HTMLButtonElement;

// Chat UI
const chatBody = document.getElementById('chat-body') as HTMLElement;
const chatView = document.getElementById('chat-view') as HTMLElement;
const chatSettingsView = document.getElementById('chat-settings-view') as HTMLElement;
const chatSettingsProvidersEl = document.getElementById('chat-settings-providers') as HTMLDivElement;
const backendButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#api-backends .chip'));
const apiKeyInput = document.getElementById('api-key-input') as HTMLInputElement;
const apiModelInput = document.getElementById('api-model-input') as HTMLInputElement;
const apiBaseField = document.getElementById('api-base-field') as HTMLDivElement;
const apiBaseInput = document.getElementById('api-base-input') as HTMLInputElement;
const apiSystemPromptInput = document.getElementById('api-system-prompt') as HTMLTextAreaElement;
const btnGetKey = document.getElementById('btn-get-key') as HTMLButtonElement;
const btnApiSave = document.getElementById('btn-api-save') as HTMLButtonElement;
const btnApiCancel = document.getElementById('btn-api-cancel') as HTMLButtonElement;

const chatOnboarding = document.getElementById('chat-onboarding') as HTMLDivElement;
const onboardToggle = document.getElementById('onboard-toggle') as HTMLSpanElement;
const btnSetupKey = document.getElementById('btn-setup-key') as HTMLButtonElement;
const btnOnboardGemini = document.getElementById('btn-onboard-gemini') as HTMLButtonElement;
const chatMessagesEl = document.getElementById('chat-messages') as HTMLDivElement;
const chatComposer = document.getElementById('chat-composer') as HTMLFormElement;
const chatInput = document.getElementById('chat-input') as HTMLTextAreaElement;
const btnChatClear = document.getElementById('btn-chat-clear') as HTMLButtonElement;
const btnChatStop = document.getElementById('btn-chat-stop') as HTMLButtonElement;
const btnChatSend = document.getElementById('btn-chat-send') as HTMLButtonElement;
const resizeHandle = document.getElementById('resize-handle') as HTMLDivElement;

let currentState: PanelState | null = null;
let mode: SubBarMode = 'opacity';
let lastVisibleKey = '';
let draftBackend: AiApiBackend = 'gemini';

interface DisplayMessage extends ChatMessage {
  error?: boolean;
  /** Shown instead of the content when the app wrote the question itself. */
  label?: string;
}

const messages: DisplayMessage[] = [];
let isStreaming = false;
let activeAssistantEl: HTMLDivElement | null = null;

function setMode(nextMode: SubBarMode): void {
  mode = nextMode;
  const inChat = Boolean(currentState?.isChatMode);

  if (inChat) {
    opacityBar.classList.toggle('hidden', mode === 'url');
    urlBar.classList.toggle('hidden', mode !== 'url');
    settingsBar.classList.add('hidden');
    chatSettingsView.classList.toggle('hidden', mode !== 'settings');
    chatView.classList.toggle('hidden', mode === 'settings');
    if (mode === 'settings' && currentState) {
      populateApiForm(currentState.config.aiApi);
    }
  } else {
    opacityBar.classList.toggle('hidden', mode !== 'opacity');
    urlBar.classList.toggle('hidden', mode !== 'url');
    settingsBar.classList.toggle('hidden', mode !== 'settings');
    chatSettingsView.classList.add('hidden');
    chatView.classList.remove('hidden');
  }

  btnUrlToggle.classList.toggle('active', mode === 'url');
  btnSettings.classList.toggle('active', mode === 'settings');
  window.panelAPI.setInteracting(mode !== 'opacity');

  if (mode === 'url') {
    urlInput.focus();
    urlInput.select();
  }
}

function populateApiForm(api: AiApiConfig): void {
  draftBackend = api.backend;
  for (const btn of backendButtons) {
    btn.classList.toggle('active', btn.dataset.backend === api.backend);
  }
  apiKeyInput.value = api.apiKey;
  apiModelInput.value = api.model || DEFAULT_MODELS[api.backend];
  apiBaseInput.value = api.baseUrl || 'http://localhost:11434/v1';
  apiSystemPromptInput.value = api.systemPrompt ?? '';
  apiBaseField.classList.toggle('hidden', api.backend !== 'custom');
  updateGetKeyLink(api.backend);
}

function applyToolbarOpacity(value: number): void {
  const clamped = Math.max(0.01, Math.min(1, value));
  toolbarEl.style.opacity = String(clamped);
}

function renderTabs(providers: AIProvider[], visibleIds: string[], activeId: string): void {
  const visible = providers.filter((p) => visibleIds.includes(p.id));
  const key = visible.map((p) => p.id).join(',');

  if (key !== lastVisibleKey) {
    lastVisibleKey = key;
    tabsEl.innerHTML = '';
    for (const provider of visible) {
      const btn = document.createElement('button');
      btn.className = 'tab-btn';
      btn.dataset.provider = provider.id;
      btn.textContent = provider.shortLabel;
      btn.title = provider.label;
      btn.addEventListener('click', () => {
        window.panelAPI.switchProvider(provider.id);
      });
      tabsEl.appendChild(btn);
    }
  }

  for (const child of Array.from(tabsEl.children)) {
    const btn = child as HTMLButtonElement;
    btn.classList.toggle('active', btn.dataset.provider === activeId);
  }
}

function renderProviderToggles(
  container: HTMLElement,
  providers: AIProvider[],
  visibleIds: string[]
): void {
  container.innerHTML = '';
  for (const provider of providers) {
    const isShown = visibleIds.includes(provider.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = isShown ? 'chip active' : 'chip';
    btn.textContent = isShown ? `✓ ${provider.shortLabel}` : provider.shortLabel;
    btn.title = isShown ? `Hide ${provider.label} from toolbar` : `Show ${provider.label} on toolbar`;
    if (isShown && visibleIds.length <= 1) {
      btn.disabled = true;
    }
    btn.addEventListener('click', () => {
      window.panelAPI.toggleProviderVisibility(provider.id);
    });
    container.appendChild(btn);
  }
}

function withHotkey(title: string, hotkey: string | null | undefined): string {
  return hotkey ? `${title} (${hotkey})` : title;
}

function renderHotkeys(hotkeys: ActiveHotkeys | null, isLightText: boolean): void {
  btnRegion.title = withHotkey('Ask About an Area', hotkeys?.captureRegion);
  btnCapture.title = withHotkey('Ask About the Whole Screen', hotkeys?.captureScreen);
  btnPin.title = withHotkey('Pin Open', hotkeys?.pin);
  btnTheme.title = withHotkey(`Switch to ${isLightText ? 'Black' : 'White'} Text`, hotkeys?.theme);
  btnCollapse.title = withHotkey('Collapse to Dot', hotkeys?.toggle);
  onboardToggle.textContent = hotkeys?.toggle ? ` or press ${hotkeys.toggle}` : '';
}

function shortBrowserName(name: string): string {
  if (name.includes('Chrome')) return 'Chrome';
  if (name.includes('Edge')) return 'Edge';
  return name;
}

function renderState(state: PanelState): void {
  currentState = state;
  const visibleIds =
    Array.isArray(state.config.visibleProviders) && state.config.visibleProviders.length > 0
      ? state.config.visibleProviders
      : ['chat', 'chatgpt', 'gemini'];

  applyToolbarOpacity(state.config.panelOpacity);
  renderTabs(state.providers, visibleIds, state.config.activeProvider);
  renderProviderToggles(settingsProvidersEl, state.providers, visibleIds);
  renderProviderToggles(chatSettingsProvidersEl, state.providers, visibleIds);

  const percent = Math.round(state.config.panelOpacity * 100);
  opacitySlider.value = String(percent);
  opacityValue.textContent = `${percent}%`;

  for (const btn of presetButtons) {
    const target = Number(btn.dataset.opacity);
    btn.classList.toggle('active', Math.abs(state.config.panelOpacity - target) < 0.005);
  }

  const isLightText = state.config.textTheme === 'light';
  document.body.classList.toggle('theme-light', isLightText);
  renderHotkeys(state.hotkeys, isLightText);

  btnPin.classList.toggle('active', state.config.pinned);
  btnReopen.classList.toggle('spinning', state.isLaunching);
  btnReopen.classList.toggle('hidden', state.isChatMode);

  chatBody.classList.toggle('hidden', !state.isChatMode);
  if (state.isChatMode) {
    const needsKey = state.config.aiApi.backend !== 'custom' && !state.config.aiApi.apiKey.trim();
    chatOnboarding.classList.toggle('hidden', !needsKey);
  }

  setMode(mode);

  badgeEl.classList.remove('launching', 'error');
  if (state.isChatMode) {
    badgeEl.textContent = state.config.aiApi.backend;
    badgeEl.title = `${state.config.aiApi.backend} · ${state.config.aiApi.model}`;
  } else if (state.isLaunching) {
    badgeEl.textContent = state.statusMessage || 'Opening...';
    badgeEl.classList.add('launching');
    badgeEl.title = state.statusMessage || 'Opening browser window...';
  } else if (state.statusMessage) {
    badgeEl.textContent = 'Error';
    badgeEl.classList.add('error');
    badgeEl.title = state.statusMessage;
  } else {
    badgeEl.textContent = shortBrowserName(state.detectedBrowser);
    badgeEl.title = `Using ${state.detectedBrowser} (--app mode)`;
  }
}

// Lightweight safe Markdown renderer (DOM-only, zero innerHTML injection)
function appendInlineMarkdown(parent: HTMLElement, text: string): void {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      const strong = document.createElement('strong');
      strong.textContent = token.slice(2, -2);
      parent.appendChild(strong);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      const code = document.createElement('code');
      code.textContent = token.slice(1, -1);
      parent.appendChild(code);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

function renderMarkdownInto(container: HTMLElement, raw: string): void {
  container.innerHTML = '';
  const parts = raw.split(/```/);

  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 1) {
      const lines = parts[i].split(/\r?\n/);
      // Strip optional language tag on first line if present
      if (lines.length > 1 && /^[a-zA-Z0-9_+-]{1,20}$/.test(lines[0].trim())) {
        lines.shift();
      }
      const codeText = lines.join('\n').replace(/^\n+|\n+$/g, '');
      const block = document.createElement('div');
      block.className = 'code-block';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'chip code-copy';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', () => {
        void navigator.clipboard.writeText(codeText).then(() => {
          copyBtn.textContent = 'Copied';
          window.setTimeout(() => {
            copyBtn.textContent = 'Copy';
          }, 1200);
        });
      });

      const pre = document.createElement('pre');
      pre.textContent = codeText;
      block.appendChild(copyBtn);
      block.appendChild(pre);
      container.appendChild(block);
    } else {
      const lines = parts[i].split(/\r?\n/);
      let listEl: HTMLUListElement | null = null;
      for (const line of lines) {
        const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);
        if (bulletMatch) {
          if (!listEl) {
            listEl = document.createElement('ul');
            container.appendChild(listEl);
          }
          const li = document.createElement('li');
          appendInlineMarkdown(li, bulletMatch[1]);
          listEl.appendChild(li);
        } else {
          listEl = null;
          if (line.trim().length === 0) {
            continue;
          }
          const p = document.createElement('p');
          appendInlineMarkdown(p, line);
          container.appendChild(p);
        }
      }
    }
  }
}

function appendMessageElement(msg: DisplayMessage): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = msg.error ? 'msg error' : 'msg';

  const roleEl = document.createElement('div');
  roleEl.className = 'msg-role';
  roleEl.textContent = msg.role === 'user' ? 'You' : 'AI';

  const contentEl = document.createElement('div');
  contentEl.className = 'msg-content';
  if (msg.role === 'assistant') {
    renderMarkdownInto(contentEl, msg.content);
  } else {
    if (msg.imageBase64) {
      const tag = document.createElement('span');
      tag.className = 'msg-tag';
      tag.textContent = '[Screen]';
      contentEl.appendChild(tag);
    }
    contentEl.appendChild(document.createTextNode(msg.label ?? msg.content));
  }

  wrap.appendChild(roleEl);
  wrap.appendChild(contentEl);
  chatMessagesEl.appendChild(wrap);
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
  return contentEl;
}

function setStreaming(streaming: boolean): void {
  isStreaming = streaming;
  btnChatStop.classList.toggle('hidden', !streaming);
  btnChatSend.classList.toggle('hidden', streaming);
}

function dispatchChatMessages(): void {
  const assistantMsg: DisplayMessage = { role: 'assistant', content: '' };
  messages.push(assistantMsg);
  activeAssistantEl = appendMessageElement(assistantMsg);
  activeAssistantEl.textContent = '...';

  setStreaming(true);
  window.panelAPI.setInteracting(true);
  const payload: ChatMessage[] = messages
    .filter((m) => !m.error && (m.content.trim().length > 0 || Boolean(m.imageBase64)))
    .map((m) => ({
      role: m.role,
      content: m.content,
      ...(m.imageBase64
        ? { imageBase64: m.imageBase64, imageMimeType: m.imageMimeType || 'image/jpeg' }
        : {}),
    }));
  window.panelAPI.sendChat(payload);
}

function submitChat(): void {
  const text = chatInput.value.trim();
  if (!text || isStreaming) {
    return;
  }
  chatInput.value = '';

  const userMsg: DisplayMessage = { role: 'user', content: text };
  messages.push(userMsg);
  appendMessageElement(userMsg);

  dispatchChatMessages();
}

function releaseInteractingIfIdle(): void {
  if (mode === 'opacity' && document.activeElement !== chatInput) {
    window.panelAPI.setInteracting(false);
  }
}

window.panelAPI.onChatChunk((chunk) => {
  const last = messages[messages.length - 1];
  if (!last || last.role !== 'assistant' || !activeAssistantEl) {
    return;
  }
  last.content += chunk;
  renderMarkdownInto(activeAssistantEl, last.content);
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
});

window.panelAPI.onChatDone(() => {
  setStreaming(false);
  activeAssistantEl = null;
  releaseInteractingIfIdle();
});

window.panelAPI.onChatError((message) => {
  setStreaming(false);
  const last = messages[messages.length - 1];
  if (last && last.role === 'assistant' && activeAssistantEl) {
    last.error = true;
    last.content = message;
    activeAssistantEl.parentElement?.classList.add('error');
    activeAssistantEl.textContent = message;
  } else {
    const errMsg: DisplayMessage = { role: 'assistant', content: message, error: true };
    messages.push(errMsg);
    appendMessageElement(errMsg);
  }
  activeAssistantEl = null;
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
  releaseInteractingIfIdle();
});

window.panelAPI.onScreenshotTriggered(({ prompt, label, imageBase64, imageMimeType }) => {
  if (isStreaming) {
    window.panelAPI.abortChat();
    setStreaming(false);
    activeAssistantEl = null;
  }
  setMode('opacity');
  if (chatInput.value.trim() === label) {
    // Cleared only now, so backing out of the area picker keeps what was typed.
    chatInput.value = '';
  }
  const userMsg: DisplayMessage = {
    role: 'user',
    content: prompt,
    label,
    imageBase64,
    imageMimeType,
  };
  messages.push(userMsg);
  appendMessageElement(userMsg);
  dispatchChatMessages();
});

// Toolbar event bindings
btnReopen.addEventListener('click', () => window.panelAPI.reopenTab());

/** A question already typed in the composer goes along with the screenshot. */
function typedQuestion(): string | undefined {
  return chatInput.value.trim() || undefined;
}

btnRegion.addEventListener('click', () => window.panelAPI.captureRegion(typedQuestion()));
btnCapture.addEventListener('click', () => window.panelAPI.captureAndAsk(typedQuestion()));
btnPin.addEventListener('click', () => window.panelAPI.togglePin());
btnTheme.addEventListener('click', () => window.panelAPI.toggleTextTheme());
btnCollapse.addEventListener('click', () => window.panelAPI.collapse());
btnUrlToggle.addEventListener('click', () => setMode(mode === 'url' ? 'opacity' : 'url'));
btnUrlClose.addEventListener('click', () => setMode('opacity'));
btnSettings.addEventListener('click', () => setMode(mode === 'settings' ? 'opacity' : 'settings'));
btnSettingsClose.addEventListener('click', () => setMode('opacity'));
btnOpenExt.addEventListener('click', () => window.panelAPI.openExternal());

opacitySlider.addEventListener('pointerdown', () => window.panelAPI.setInteracting(true));
opacitySlider.addEventListener('pointerup', () => window.panelAPI.setInteracting(false));
opacitySlider.addEventListener('change', () => window.panelAPI.setInteracting(false));
opacitySlider.addEventListener('input', () => {
  const val = Number(opacitySlider.value) / 100;
  opacityValue.textContent = `${opacitySlider.value}%`;
  applyToolbarOpacity(val);
  window.panelAPI.setOpacity(val);
});

for (const btn of presetButtons) {
  btn.addEventListener('click', () => {
    const val = Number(btn.dataset.opacity);
    if (Number.isFinite(val)) {
      applyToolbarOpacity(val);
      window.panelAPI.setOpacity(val);
    }
  });
}

urlBar.addEventListener('submit', (event) => {
  event.preventDefault();
  window.panelAPI.navigateUrl(urlInput.value);
  setMode('opacity');
});

urlInput.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    setMode('opacity');
  }
});

// API Settings events
for (const btn of backendButtons) {
  btn.addEventListener('click', () => {
    const backend = btn.dataset.backend as AiApiBackend;
    draftBackend = backend;
    for (const b of backendButtons) {
      b.classList.toggle('active', b === btn);
    }
    apiBaseField.classList.toggle('hidden', backend !== 'custom');
    apiModelInput.value = DEFAULT_MODELS[backend];
    updateGetKeyLink(backend);
  });
}

btnGetKey.addEventListener('click', () => {
  const link = API_KEY_LINKS[draftBackend];
  if (link) {
    window.panelAPI.openUrlExternal(link.url);
  }
});
btnOnboardGemini.addEventListener('click', () =>
  window.panelAPI.openUrlExternal('https://aistudio.google.com/apikey')
);
btnSetupKey.addEventListener('click', () => setMode('settings'));

btnApiSave.addEventListener('click', () => {
  window.panelAPI.updateApiConfig({
    backend: draftBackend,
    apiKey: apiKeyInput.value.trim(),
    model: apiModelInput.value.trim() || DEFAULT_MODELS[draftBackend],
    baseUrl: apiBaseInput.value.trim() || 'http://localhost:11434/v1',
    systemPrompt: apiSystemPromptInput.value.trim(),
  });
  setMode('opacity');
});

btnApiCancel.addEventListener('click', () => setMode('opacity'));

// Chat composer events
chatComposer.addEventListener('submit', (event) => {
  event.preventDefault();
  submitChat();
});

chatInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    submitChat();
  }
});

chatInput.addEventListener('focus', () => window.panelAPI.setInteracting(true));
chatInput.addEventListener('blur', () => {
  if (mode === 'opacity') {
    window.panelAPI.setInteracting(false);
  }
});

btnChatStop.addEventListener('click', () => {
  window.panelAPI.abortChat();
  setStreaming(false);
  activeAssistantEl = null;
});

btnChatClear.addEventListener('click', () => {
  window.panelAPI.abortChat();
  setStreaming(false);
  activeAssistantEl = null;
  messages.length = 0;
  chatMessagesEl.innerHTML = '';
});

// Pure JS window drag on .row-top (avoids Windows 11 DWM white/blue HTCAPTION backdrop)
const rowTop = document.querySelector('.row-top') as HTMLDivElement;
let dragging = false;
let dragStartMouseX = 0;
let dragStartMouseY = 0;
let dragStartWinX = 0;
let dragStartWinY = 0;

rowTop.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) {
    return;
  }
  const target = event.target as HTMLElement | null;
  if (target && target.closest('button, input, textarea, a')) {
    return;
  }
  event.preventDefault();
  dragging = true;
  dragStartMouseX = event.screenX;
  dragStartMouseY = event.screenY;
  dragStartWinX = window.screenX;
  dragStartWinY = window.screenY;
  rowTop.classList.add('dragging');
  rowTop.setPointerCapture(event.pointerId);
  window.panelAPI.setInteracting(true);
});

rowTop.addEventListener('pointermove', (event) => {
  if (!dragging) {
    return;
  }
  const nextX = dragStartWinX + (event.screenX - dragStartMouseX);
  const nextY = dragStartWinY + (event.screenY - dragStartMouseY);
  window.panelAPI.movePanel(nextX, nextY);
});

const stopDrag = (event: PointerEvent) => {
  if (!dragging) {
    return;
  }
  dragging = false;
  rowTop.classList.remove('dragging');
  try {
    rowTop.releasePointerCapture(event.pointerId);
  } catch {
    // Ignore.
  }
  if (mode === 'opacity') {
    window.panelAPI.setInteracting(false);
  }
};

rowTop.addEventListener('pointerup', stopDrag);
rowTop.addEventListener('pointercancel', stopDrag);

// Bottom-right corner resize drag in chat mode
let resizing = false;
let startX = 0;
let startY = 0;
let startW = 0;
let startH = 0;

resizeHandle.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  resizing = true;
  startX = event.screenX;
  startY = event.screenY;
  startW = window.outerWidth;
  startH = window.outerHeight;
  resizeHandle.setPointerCapture(event.pointerId);
  window.panelAPI.setInteracting(true);
});

resizeHandle.addEventListener('pointermove', (event) => {
  if (!resizing) {
    return;
  }
  const nextW = startW + (event.screenX - startX);
  const nextH = startH + (event.screenY - startY);
  window.panelAPI.resizePanel(nextW, nextH);
});

const stopResize = (event: PointerEvent) => {
  if (!resizing) {
    return;
  }
  resizing = false;
  try {
    resizeHandle.releasePointerCapture(event.pointerId);
  } catch {
    // Ignore.
  }
  if (mode === 'opacity') {
    window.panelAPI.setInteracting(false);
  }
};

resizeHandle.addEventListener('pointerup', stopResize);
resizeHandle.addEventListener('pointercancel', stopResize);

window.panelAPI.onStateChange(renderState);
window.panelAPI
  .getState()
  .then(renderState)
  .catch((err) => {
    console.error('Failed to get initial panel state:', err);
  });
