import { contextBridge, ipcRenderer } from 'electron';
import type {
  AiApiConfig,
  ChatMessage,
  PanelState,
  ProviderId,
  ScreenshotPayload,
} from '../shared/types';

contextBridge.exposeInMainWorld('panelAPI', {
  getState: (): Promise<PanelState> => ipcRenderer.invoke('panel:get-state'),
  onStateChange: (callback: (state: PanelState) => void): void => {
    ipcRenderer.on('panel:state-changed', (_event, state: PanelState) => callback(state));
  },
  switchProvider: (id: ProviderId): void => ipcRenderer.send('panel:switch-provider', id),
  toggleProviderVisibility: (id: ProviderId): void =>
    ipcRenderer.send('panel:toggle-provider-visibility', id),
  setOpacity: (value: number): void => ipcRenderer.send('panel:set-opacity', value),
  togglePin: (): void => ipcRenderer.send('panel:toggle-pin'),
  toggleTextTheme: (): void => ipcRenderer.send('panel:toggle-text-theme'),
  cycleCorner: (): void => ipcRenderer.send('panel:cycle-corner'),
  collapse: (): void => ipcRenderer.send('panel:collapse'),
  reopenTab: (): void => ipcRenderer.send('panel:reopen-tab'),
  navigateUrl: (url: string): void => ipcRenderer.send('panel:navigate-url', url),
  openExternal: (): void => ipcRenderer.send('panel:open-external'),
  openUrlExternal: (url: string): void => ipcRenderer.send('panel:open-url-external', url),
  setInteracting: (interacting: boolean): void =>
    ipcRenderer.send('panel:set-interacting', interacting),
  updateApiConfig: (patch: Partial<AiApiConfig>): void =>
    ipcRenderer.send('panel:update-api-config', patch),
  movePanel: (x: number, y: number): void => ipcRenderer.send('panel:move-panel', { x, y }),
  resizePanel: (width: number, height: number): void =>
    ipcRenderer.send('panel:resize-panel', { width, height }),
  captureAndAsk: (prompt?: string): void => ipcRenderer.send('panel:capture-and-ask', prompt),
  captureRegion: (prompt?: string): void => ipcRenderer.send('panel:capture-region', prompt),

  sendChat: (messages: ChatMessage[]): void => ipcRenderer.send('chat:send', messages),
  abortChat: (): void => ipcRenderer.send('chat:abort'),
  onChatChunk: (callback: (text: string) => void): void => {
    ipcRenderer.on('chat:chunk', (_event, text: string) => callback(text));
  },
  onChatDone: (callback: () => void): void => {
    ipcRenderer.on('chat:done', () => callback());
  },
  onChatError: (callback: (message: string) => void): void => {
    ipcRenderer.on('chat:error', (_event, message: string) => callback(message));
  },
  onScreenshotTriggered: (callback: (payload: ScreenshotPayload) => void): void => {
    ipcRenderer.on('chat:screenshot-triggered', (_event, payload: ScreenshotPayload) =>
      callback(payload)
    );
  },
});
