export interface SparkDesktopAppInfo {
  version: string;
  platform: string;
  encryptionAvailable: boolean;
}

export interface SparkDesktopBridge {
  isDesktop: boolean;
  getApiToken: () => Promise<string>;
  getAppInfo: () => Promise<SparkDesktopAppInfo>;
  openExternalUrl: (url: string) => Promise<{ ok: boolean; error?: string }>;
  selectAuthorizedFolder: () => Promise<{ ok: boolean; path?: string; error?: string }>;
  openAuthorizedFile: (filePath: string) => Promise<{ ok: boolean; error?: string }>;
}

declare global {
  interface Window {
    sparkDesktop?: SparkDesktopBridge;
  }
}

export function getSparkDesktop(): SparkDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  if (window.sparkDesktop && window.sparkDesktop.isDesktop === true) {
    return window.sparkDesktop;
  }
  return null;
}
