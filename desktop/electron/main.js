const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain } = require('electron');
const path = require('node:path');
const { spawn } = require('node:child_process');

let mainWindow = null;
let tray = null;
let backendProcess = null;
const isDev = !app.isPackaged;
const BACKEND_PORT = 8432;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100, height: 720, minWidth: 860, minHeight: 560,
    frame: false, titleBarStyle: 'hidden',
    backgroundColor: '#0f0f13', show: false,
    webPreferences: {
      nodeIntegration: false, contextIsolation: true, sandbox: true,
      preload: path.join(__dirname, 'preload.js')
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', event => event.preventDefault());
  mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('close', (e) => {
    if (!app.isQuiting) { e.preventDefault(); mainWindow.hide(); }
  });
}

function createTray() {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    buf[i*4]=99; buf[i*4+1]=102; buf[i*4+2]=241; buf[i*4+3]=255;
  }
  tray = new Tray(nativeImage.createFromBuffer(buf, { width: size, height: size }));
  tray.setToolTip('Orion Notes');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show Orion Notes', click: () => { mainWindow?.show(); mainWindow?.focus(); }},
    { type: 'separator' },
    { label: 'Quit', click: () => { app.isQuiting = true; stopBackend(); app.quit(); }},
  ]));
  tray.on('double-click', () => { mainWindow?.show(); mainWindow?.focus(); });
}

function startBackend() {
  const http = require('node:http');
  http.get(`http://127.0.0.1:${BACKEND_PORT}/api/config`, () => {}).on('error', () => {
    const py = 'C:\\Users\\terry\\AppData\\Local\\Programs\\Python\\Python312\\python.exe';
    backendProcess = spawn(py, ['-m', 'orion_voice', '--mode', 'server', '--port', String(BACKEND_PORT)], {
      cwd: path.join(__dirname, '..', '..'), stdio: 'pipe',
    });
    backendProcess.on('error', (err) => console.error('Backend:', err.message));
  });
}

function stopBackend() {
  if (backendProcess) { backendProcess.kill(); backendProcess = null; }
}

ipcMain.on('window-minimize', () => mainWindow?.minimize());
ipcMain.on('window-maximize', () => mainWindow?.isMaximized() ? mainWindow.unmaximize() : mainWindow?.maximize());
ipcMain.on('window-close', () => mainWindow?.close());
ipcMain.handle('window-is-maximized', () => mainWindow?.isMaximized() ?? false);

app.whenReady().then(() => { createWindow(); createTray(); startBackend(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') { stopBackend(); app.quit(); }});
app.on('before-quit', () => { app.isQuiting = true; stopBackend(); });
