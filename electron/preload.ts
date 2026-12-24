import { contextBridge, ipcRenderer } from 'electron';

/**
 * Minimal, hardened preload bridge.
 * Never exposes ipcRenderer, Node fs/path/process, shell, or secrets.
 */
contextBridge.exposeInMainWorld('sparkDesktop', Object.freeze({
  isDesktop: true,
  getApiToken: (): Promise<string> => ipcRenderer.invoke('spark-desktop:get-api-token'),
  getAppInfo: (): Promise<{
    version: string;
    platform: string;
    encryptionAvailable: boolean;
  }> => ipcRenderer.invoke('spark-desktop:get-app-info'),
  openExternalUrl: (url: string): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('spark-desktop:open-external-url', url),
  selectAuthorizedFolder: (): Promise<{ ok: boolean; path?: string; error?: string }> =>
    ipcRenderer.invoke('spark-desktop:select-authorized-folder'),
  openAuthorizedFile: (filePath: string): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('spark-desktop:open-authorized-file', filePath),
}));
