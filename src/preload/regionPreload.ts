import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('regionAPI', {
  select: (startX: number, startY: number, endX: number, endY: number): void =>
    ipcRenderer.send('region:selected', startX, startY, endX, endY),
  cancel: (): void => ipcRenderer.send('region:cancelled'),
});
