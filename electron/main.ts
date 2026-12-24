import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, session, shell } from 'electron';
import { getProtectedSecret, isOsSecretEncryptionAvailable } from './secret-store';
import {
  buildDesktopCsp,
  isAllowedPopupAuthUrl,
  validateIpcSenderUrl,
  validateLocalFileForOpen,
  validateSafeExternalUrl,
} from './security';

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
  process.exit(0);
}

const PREFERRED_LOOPBACK_PORTS = [41731, 41732, 41733, 41734, 41735];

let mainWindow: BrowserWindow | null = null;
let nextServerProcess: ChildProcess | null = null;
let localOrigin = '';
let isQuitting = false;
const sessionApiToken = crypto.randomBytes(32).toString('hex');
const authorizedFolders = new Set<string>();

function resolveStandaloneServerPath(): string {
  const candidates = app.isPackaged
    ? [
        path.join(process.resourcesPath, 'standalone', 'server.js'),
        path.join(app.getAppPath(), 'build-standalone', 'server.js'),
        path.join(app.getAppPath(), '.next', 'standalone', 'server.js'),
      ]
    : [
        path.join(app.getAppPath(), 'build-standalone', 'server.js'),
        path.join(__dirname, '..', 'build-standalone', 'server.js'),
        path.join(app.getAppPath(), '.next', 'standalone', 'server.js'),
        path.join(__dirname, '..', '.next', 'standalone', 'server.js'),
      ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    'Compiled Next.js standalone server not found. Run "npm run desktop:prepare" before launching the desktop app.'
  );
}

function tryBindLoopbackPort(port: number): Promise<number | null> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE' || err.code === 'EACCES') {
        resolve(null);
      } else {
        reject(err);
      }
    });
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        const boundPort = addr.port;
        server.close(() => resolve(boundPort));
      } else {
        server.close(() => resolve(null));
      }
    });
  });
}

async function acquireLoopbackPort(): Promise<number> {
  // Prefer deterministic loopback ports so IndexedDB & localStorage retain the exact
  // same origin (http://127.0.0.1:41731) across restarts of NSIS & portable .exe builds.
  for (const candidate of PREFERRED_LOOPBACK_PORTS) {
    const bound = await tryBindLoopbackPort(candidate);
    if (bound !== null) return bound;
  }
  const ephemeral = await tryBindLoopbackPort(0);
  if (ephemeral !== null) return ephemeral;
  throw new Error('Could not acquire a local loopback port for Spark Haus.');
}

function waitForServerReady(
  url: string,
  child: ChildProcess,
  getLogsTail: () => string,
  timeoutMs = 25_000
): Promise<void> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    let settled = false;

    const onEarlyExit = (code: number | null) => {
      if (settled) return;
      settled = true;
      const tail = getLogsTail();
      reject(
        new Error(
          `Local server exited before startup (code ${code ?? 'unknown'}).${tail ? `\n${tail}` : ''}`
        )
      );
    };

    child.once('exit', onEarlyExit);

    const attempt = () => {
      if (settled) return;
      const req = http.get(url, (res) => {
        res.resume();
        if (!settled) {
          settled = true;
          child.removeListener('exit', onEarlyExit);
          resolve();
        }
      });
      req.on('error', () => {
        if (settled) return;
        if (Date.now() - started >= timeoutMs) {
          settled = true;
          child.removeListener('exit', onEarlyExit);
          reject(new Error('Timed out waiting for local Spark Haus server to start.'));
        } else {
          setTimeout(attempt, 160);
        }
      });
      req.setTimeout(1500, () => {
        req.destroy();
      });
    };
    attempt();
  });
}

async function startLocalNextServer(): Promise<string> {
  const serverPath = resolveStandaloneServerPath();
  const serverDir = path.dirname(serverPath);
  const port = await acquireLoopbackPort();
  const origin = `http://127.0.0.1:${port}`;

  const geminiApiKey =
    process.env.GEMINI_API_KEY?.trim() || getProtectedSecret('GEMINI_API_KEY') || '';

  const childEnv: NodeJS.ProcessEnv = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    NODE_ENV: 'production',
    HOSTNAME: '127.0.0.1',
    PORT: String(port),
    APP_URL: origin,
    SPARK_HAUS_LOCAL_TOKEN: sessionApiToken,
  };

  if (geminiApiKey && geminiApiKey !== 'MY_GEMINI_API_KEY') {
    childEnv.GEMINI_API_KEY = geminiApiKey;
  }

  const logLines: string[] = [];
  const appendLog = (chunk: Buffer) => {
    const text = chunk.toString('utf8').trim();
    if (!text) return;
    logLines.push(text.slice(0, 300));
    if (logLines.length > 12) logLines.shift();
  };

  nextServerProcess = spawn(process.execPath, [serverPath], {
    cwd: serverDir,
    env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  nextServerProcess.stdout?.on('data', appendLog);
  nextServerProcess.stderr?.on('data', appendLog);

  nextServerProcess.on('exit', (code) => {
    nextServerProcess = null;
    if (code !== 0 && code !== null && !isQuitting) {
      console.error(`Local server exited unexpectedly with code ${code}`);
    }
  });

  await waitForServerReady(origin, nextServerProcess, () => logLines.join('\n'));
  return origin;
}

function installGlobalWebSecurityGuards() {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    // Deny sensitive hardware/location permissions by default
    const allowedPermissions = new Set(['clipboard-read', 'clipboard-sanitized-write']);
    callback(allowedPermissions.has(permission));
  });

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...(details.responseHeaders ?? {}) };
    if (localOrigin && details.url.startsWith(localOrigin)) {
      responseHeaders['Content-Security-Policy'] = [buildDesktopCsp(localOrigin)];
      responseHeaders['X-Frame-Options'] = ['DENY'];
      responseHeaders['X-Content-Type-Options'] = ['nosniff'];
      responseHeaders['Referrer-Policy'] = ['no-referrer'];
    }
    callback({ responseHeaders });
  });

  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => {
      event.preventDefault();
    });

    contents.on('will-navigate', (event, targetUrl) => {
      if (localOrigin && targetUrl.startsWith(localOrigin)) return;
      if (isAllowedPopupAuthUrl(targetUrl)) return;
      event.preventDefault();
    });

    contents.setWindowOpenHandler(({ url }) => {
      if (isAllowedPopupAuthUrl(url)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 660,
            autoHideMenuBar: true,
            webPreferences: {
              nodeIntegration: false,
              contextIsolation: true,
              sandbox: true,
              webSecurity: true,
              allowRunningInsecureContent: false,
            },
          },
        };
      }
      return { action: 'deny' };
    });
  });
}

function registerIpcHandlers() {
  const assertTrustedSender = (senderUrl: string | undefined) => {
    if (!validateIpcSenderUrl(senderUrl, localOrigin)) {
      throw new Error('Unauthorized IPC sender origin.');
    }
  };

  ipcMain.handle('spark-desktop:get-api-token', (event) => {
    assertTrustedSender(event.senderFrame?.url);
    return sessionApiToken;
  });

  ipcMain.handle('spark-desktop:get-app-info', (event) => {
    assertTrustedSender(event.senderFrame?.url);
    return {
      version: app.getVersion(),
      platform: process.platform,
      encryptionAvailable: isOsSecretEncryptionAvailable(),
    };
  });

  ipcMain.handle('spark-desktop:open-external-url', async (event, rawUrl: unknown) => {
    assertTrustedSender(event.senderFrame?.url);
    const checked = validateSafeExternalUrl(rawUrl);
    if (!checked.valid || !checked.normalized) {
      return { ok: false, error: checked.reason || 'Invalid external URL.' };
    }
    await shell.openExternal(checked.normalized);
    return { ok: true };
  });

  ipcMain.handle('spark-desktop:select-authorized-folder', async (event) => {
    assertTrustedSender(event.senderFrame?.url);
    const parent = BrowserWindow.fromWebContents(event.sender) ?? mainWindow ?? undefined;
    const res = await dialog.showOpenDialog(parent as BrowserWindow, {
      title: 'Authorize Local Workspace Folder',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return { ok: false, error: 'Folder selection cancelled.' };
    }
    const selected = path.resolve(res.filePaths[0]);
    authorizedFolders.add(selected);
    return { ok: true, path: selected };
  });

  ipcMain.handle('spark-desktop:open-authorized-file', async (event, rawFilePath: unknown) => {
    assertTrustedSender(event.senderFrame?.url);
    const validation = validateLocalFileForOpen(rawFilePath, Array.from(authorizedFolders));
    if (!validation.allowed || !validation.resolvedPath) {
      return { ok: false, error: validation.reason || 'File cannot be opened.' };
    }
    const openError = await shell.openPath(validation.resolvedPath);
    if (openError) {
      return { ok: false, error: openError };
    }
    return { ok: true };
  });
}

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    title: 'Spark Haus',
    backgroundColor: '#08101E',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(localOrigin);
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  try {
    localOrigin = await startLocalNextServer();
    installGlobalWebSecurityGuards();
    registerIpcHandlers();
    await createMainWindow();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to initialize Spark Haus desktop shell.';
    dialog.showErrorBox('Spark Haus Startup Error', message);
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  if (nextServerProcess && !nextServerProcess.killed) {
    nextServerProcess.kill();
    nextServerProcess = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
