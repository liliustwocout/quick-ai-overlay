import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('dotAPI', {
  getInitialOpacity: (): Promise<number> => ipcRenderer.invoke('dot:get-opacity'),
  getInitialTheme: (): Promise<'dark' | 'light'> => ipcRenderer.invoke('dot:get-theme'),
  onHoverEnter: (): void => ipcRenderer.send('dot:hover-enter'),
  onHoverLeave: (): void => ipcRenderer.send('dot:hover-leave'),
  onClick: (): void => ipcRenderer.send('dot:click'),
  onContextMenu: (): void => ipcRenderer.send('dot:context-menu'),
  onOpacityChange: (callback: (opacity: number) => void): void => {
    ipcRenderer.on('dot:opacity-changed', (_event, value: number) => callback(value));
  },
  onThemeChange: (callback: (theme: 'dark' | 'light') => void): void => {
    ipcRenderer.on('dot:theme-changed', (_event, value: 'dark' | 'light') => callback(value));
  },
});
