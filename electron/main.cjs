const { app, BrowserWindow, shell, dialog } = require('electron');
const path = require('path');
const http = require('http');
const net = require('net');
const { spawn } = require('child_process');

let serverProcess = null;
const PREFERRED_PORT = 47891;

function getAppPort(preferred = PREFERRED_PORT) {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', () => {
      const fallback = net.createServer();
      fallback.listen(0, '127.0.0.1', () => {
        const { port } = fallback.address();
        fallback.close(() => resolve(port));
      });
      fallback.once('error', reject);
    });
    srv.listen(preferred, '127.0.0.1', () => {
      srv.close(() => resolve(preferred));
    });
  });
}

function waitForServer(port, timeoutMs = 25000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(`http://127.0.0.1:${port}`, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error('Next.js server timed out starting up on port ' + port));
        } else {
          setTimeout(check, 250);
        }
      });
    };
    check();
  });
}

async function createWindow() {
  try {
    const port = await getAppPort();
    const baseDir = app.isPackaged
      ? path.join(process.resourcesPath, 'standalone')
      : path.join(__dirname, '../.next/standalone');

    const serverScript = path.join(baseDir, 'server.js');
    let serverLogs = '';

    const cleanEnv = { ...process.env };
    delete cleanEnv.NODE_OPTIONS;

    serverProcess = spawn(process.execPath, [serverScript], {
      cwd: baseDir,
      env: {
        ...cleanEnv,
        ELECTRON_RUN_AS_NODE: '1',
        PORT: String(port),
        HOSTNAME: '127.0.0.1',
        NODE_ENV: 'production',
      },
      windowsHide: true,
    });

    serverProcess.stdout.on('data', (d) => { serverLogs += d.toString(); });
    serverProcess.stderr.on('data', (d) => { serverLogs += d.toString(); });
    serverProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        dialog.showErrorBox('Server Exited Early', `Code: ${code}\n\n${serverLogs}`);
      }
    });

    await waitForServer(port);

    const win = new BrowserWindow({
      width: 1280,
      height: 820,
      minWidth: 960,
      minHeight: 640,
      title: 'Spark Haus Workspace',
      autoHideMenuBar: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    win.loadURL(`http://127.0.0.1:${port}`);

    win.webContents.setWindowOpenHandler(({ url }) => {
      if (!url.startsWith(`http://127.0.0.1:${port}`)) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
      return { action: 'allow' };
    });
  } catch (err) {
    dialog.showErrorBox('Spark Haus Startup Error', err.stack || String(err));
    app.quit();
  }
}

app.whenReady().then(createWindow);

app.on('before-quit', () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
