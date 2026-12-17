/*
 * LumenWall - main process
 * Owns the control window, the fullscreen output windows (one per LED screen),
 * state persistence and the network pixel sender.
 */
'use strict';
const path = require('path');
const {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  ipcMain,
  screen,
  shell,
  session,
  Menu,
  powerSaveBlocker
} = require('electron');
const store = require('./store');
const { NetworkOutput } = require('./net-output');
const { WebRemote } = require('./web-remote');

const isDev = process.argv.includes('--dev');
const RENDERER = path.join(__dirname, '..', 'renderer');

let controlWindow = null;
let lastState = null;
const outputWindows = new Map(); // screenId -> BrowserWindow
const net = new NetworkOutput();
let blocker = null;
const remote = new WebRemote({
  onCommand: (cmd) => {
    if (controlWindow && !controlWindow.isDestroyed()) {
      controlWindow.webContents.send('remote:command', cmd);
    }
  }
});

// opt-in escape hatch for GPUs that misbehave on LED processor setups
if (process.env.LW_DISABLE_GPU === '1') app.disableHardwareAcceleration();

/* -------------------------------------------------------------------- *
 * Windows
 * -------------------------------------------------------------------- */
function createControlWindow() {
  controlWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1080,
    minHeight: 680,
    backgroundColor: '#fff7f0',
    title: 'LumenWall',
    icon: path.join(__dirname, '..', '..', 'assets', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      webviewTag: true
    }
  });

  controlWindow.loadFile(path.join(RENDERER, 'control.html'));
  controlWindow.on('closed', () => {
    controlWindow = null;
    closeAllOutputs();
    app.quit();
  });
  if (isDev) controlWindow.webContents.openDevTools({ mode: 'detach' });
}

function displayById(id) {
  if (id == null) return null;
  const displays = screen.getAllDisplays();
  return displays.find((d) => d.id === id) || null;
}

function ensureOutputWindow(screenState) {
  const existing = outputWindows.get(screenState.id);
  if (existing && !existing.isDestroyed()) return existing;

  const display = displayById(screenState.displayId) || screen.getPrimaryDisplay();
  const manyDisplays = screen.getAllDisplays().length > 1;
  const bounds = manyDisplays
    ? { x: display.bounds.x, y: display.bounds.y, width: display.bounds.width, height: display.bounds.height }
    : { x: display.workArea.x + 60, y: display.workArea.y + 60, width: 1120, height: 630 };

  const win = new BrowserWindow({
    ...bounds,
    frame: !manyDisplays,
    backgroundColor: '#000000',
    title: `LumenWall Output - ${screenState.name || screenState.id}`,
    show: false,
    fullscreenable: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      offscreen: false,
      webviewTag: true
    }
  });

  win.setMenuBarVisibility(false);
  win.loadFile(path.join(RENDERER, 'output.html'), { query: { screen: screenState.id } });
  win.once('ready-to-show', () => {
    win.show();
    if (manyDisplays) {
      try {
        win.setFullScreen(true);
      } catch (e) {
        /* some window managers refuse, window mode still works */
      }
    }
    broadcastOutputStatus();
  });
  win.on('closed', () => {
    outputWindows.delete(screenState.id);
    broadcastOutputStatus();
  });
  win.on('move', broadcastOutputStatus);
  win.on('resize', broadcastOutputStatus);
  win.on('enter-full-screen', broadcastOutputStatus);
  win.on('leave-full-screen', broadcastOutputStatus);
  win.webContents.on('did-finish-load', () => {
    win.webContents.send('state:push', lastState);
    broadcastOutputStatus();
  });
  outputWindows.set(screenState.id, win);
  broadcastOutputStatus();
  return win;
}

function closeAllOutputs() {
  outputWindows.forEach((win) => {
    if (win && !win.isDestroyed()) win.destroy();
  });
  outputWindows.clear();
}

/* ---------------------------------------------------------- output status *
 * The control surface needs to know the truth: is the LED window really open,
 * and which display is it sitting on? Everything below keeps that answer live.
 */
function displayOfBounds(bounds) {
  if (!bounds) return null;
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const list = screen.getAllDisplays();
  return (
    list.find(
      (d) =>
        cx >= d.bounds.x && cx < d.bounds.x + d.bounds.width &&
        cy >= d.bounds.y && cy < d.bounds.y + d.bounds.height
    ) || null
  );
}

function outputSnapshot() {
  const shots = [];
  outputWindows.forEach((win, screenId) => {
    if (!win || win.isDestroyed()) {
      shots.push({ screenId, open: false });
      return;
    }
    const bounds = win.getBounds();
    const display = displayOfBounds(bounds);
    shots.push({
      screenId,
      open: true,
      fullscreen: win.isFullScreen(),
      bounds,
      displayId: display ? display.id : null,
      displayLabel: display ? display.label || '' : '',
      displaySize: display ? `${display.size.width}×${display.size.height}` : '',
      visible: win.isVisible()
    });
  });
  return shots;
}

function broadcastOutputStatus() {
  if (controlWindow && !controlWindow.isDestroyed()) {
    controlWindow.webContents.send('output:status', outputSnapshot());
  }
}

function syncOutputs(state, { onlyOpen = false } = {}) {
  if (!state || !Array.isArray(state.screens)) return;
  const wanted = new Set();
  state.screens.forEach((s) => {
    if (!s.enabled) return;
    wanted.add(s.id);
    ensureOutputWindow(s);
  });
  outputWindows.forEach((win, id) => {
    if (!wanted.has(id)) {
      if (win && !win.isDestroyed()) win.destroy();
      outputWindows.delete(id);
    }
  });
  if (onlyOpen) return;

  // keep the machine awake while a wall is live
  const live = wanted.size > 0;
  if (live && (!blocker || !powerSaveBlocker.isStarted(blocker))) {
    blocker = powerSaveBlocker.start('prevent-display-sleep');
  } else if (!live && blocker && powerSaveBlocker.isStarted(blocker)) {
    powerSaveBlocker.stop(blocker);
    blocker = null;
  }
  broadcastOutputStatus();
}

function broadcastDisplays() {
  const displays = screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: d.label || `Display ${i + 1}`,
    bounds: d.bounds,
    workArea: d.workArea,
    scaleFactor: d.scaleFactor,
    rotation: d.rotation,
    primary: d.id === screen.getPrimaryDisplay().id,
    internal: d.internal || false,
    size: `${d.size.width}×${d.size.height}`
  }));
  if (controlWindow && !controlWindow.isDestroyed()) {
    controlWindow.webContents.send('displays:push', displays);
  }
  // re-place output windows if a display was unplugged
  if (lastState) syncOutputs(lastState, { onlyOpen: true });
  return displays;
}

/* -------------------------------------------------------------------- *
 * IPC
 * -------------------------------------------------------------------- */
ipcMain.handle('state:get', () => lastState);
ipcMain.handle('state:save', (_e, state) => {
  lastState = state;
  store.write(state);
  applyRemoteConfig(state);
  syncOutputs(state);
  outputWindows.forEach((win) => {
    if (win && !win.isDestroyed()) win.webContents.send('state:push', state);
  });
  return true;
});
ipcMain.handle('displays:get', () =>
  screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: d.label || `Display ${i + 1}`,
    bounds: d.bounds,
    workArea: d.workArea,
    scaleFactor: d.scaleFactor,
    rotation: d.rotation,
    primary: d.id === screen.getPrimaryDisplay().id,
    internal: d.internal || false,
    size: `${d.size.width}×${d.size.height}`
  }))
);
ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  name: app.getName(),
  platform: process.platform,
  electron: process.versions.electron,
  statePath: store.location()
}));

ipcMain.handle('remote:info', () => remote.info());
ipcMain.handle('output:status:get', () => outputSnapshot());

// park an output window on another display without restarting anything
ipcMain.on('output:place', (_e, payload) => {
  const screenId = payload && payload.screenId;
  const displayId = payload && payload.displayId;
  const win = outputWindows.get(screenId);
  const display = displayById(displayId);
  if (!win || win.isDestroyed() || !display) return;
  const manyDisplays = screen.getAllDisplays().length > 1;
  try {
    win.setFullScreen(false);
  } catch (e) {
    /* ignore */
  }
  win.setBounds({
    x: display.bounds.x,
    y: display.bounds.y,
    width: display.bounds.width,
    height: display.bounds.height
  });
  win.show();
  if (manyDisplays) {
    try {
      win.setFullScreen(true);
    } catch (e) {
      /* some window managers refuse, window mode still works */
    }
  }
  broadcastOutputStatus();
});

// used by the activation screen when WebCrypto is unavailable
ipcMain.on('output:identify', (_e, screenId) => {
  const win = outputWindows.get(screenId);
  if (win && !win.isDestroyed()) win.webContents.send('identify', screenId);
});
ipcMain.on('output:open', (_e, screenId) => {
  if (!lastState) return;
  const s = (lastState.screens || []).find((x) => x.id === screenId);
  if (s) ensureOutputWindow(s);
});
ipcMain.on('output:close', (_e, screenId) => {
  const win = outputWindows.get(screenId);
  if (win && !win.isDestroyed()) win.destroy();
  outputWindows.delete(screenId);
});
ipcMain.on('output:fullscreen', (_e, { screenId, value }) => {
  const win = outputWindows.get(screenId);
  if (win && !win.isDestroyed()) win.setFullScreen(!!value);
});
/* ---------------------------------------------------------------- recording */
const recording = { active: false, screenId: null, startedAt: 0 };

function broadcastRecording(payload) {
  if (controlWindow && !controlWindow.isDestroyed()) {
    controlWindow.webContents.send('record:state', payload);
  }
}

ipcMain.on('record:start', (_e, screenId) => {
  if (recording.active) return;
  let target = screenId ? outputWindows.get(screenId) : null;
  if (!target || target.isDestroyed()) {
    target = Array.from(outputWindows.values()).find((w) => w && !w.isDestroyed()) || null;
  }
  if (!target) {
    broadcastRecording({ active: false, error: 'no-output' });
    return;
  }
  recording.active = true;
  recording.screenId = screenId;
  recording.startedAt = Date.now();
  target.webContents.send('record:start');
  broadcastRecording({ active: true, startedAt: recording.startedAt });
});

ipcMain.on('record:stop', () => {
  if (!recording.active) return;
  const win = outputWindows.get(recording.screenId);
  if (win && !win.isDestroyed()) win.webContents.send('record:stop');
  else recording.active = false;
});

ipcMain.handle('recording:save', async (_e, payload) => {
  recording.active = false;
  const bytes = payload && payload.bytes;
  if (!bytes) {
    broadcastRecording({ active: false });
    return { ok: false };
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const result = await dialog.showSaveDialog(controlWindow || undefined, {
    title: 'Save recording',
    defaultPath: path.join(app.getPath('videos'), `lumenwall-${stamp}.webm`),
    filters: [{ name: 'WebM video', extensions: ['webm'] }]
  });
  if (result.canceled || !result.filePath) {
    broadcastRecording({ active: false });
    return { ok: false };
  }
  try {
    require('fs').writeFileSync(result.filePath, Buffer.from(bytes));
    broadcastRecording({ active: false, saved: result.filePath });
    return { ok: true, path: result.filePath };
  } catch (err) {
    console.error('[record] write failed', err.message);
    broadcastRecording({ active: false });
    return { ok: false, error: err.message };
  }
});

/* ------------------------------------------------------------------ media */
const { pathToFileURL } = require('url');

// screens and windows that can be captured and put on the LED
ipcMain.handle('screen:sources', async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 0, height: 0 }
    });
    return sources.map((src) => ({ id: src.id, name: src.name, kind: src.id.startsWith('screen') ? 'screen' : 'window' }));
  } catch (err) {
    return [];
  }
});

ipcMain.handle('media:url', (_e, filePath) => {
  if (!filePath || typeof filePath !== 'string') return '';
  try {
    return pathToFileURL(filePath).href;
  } catch (err) {
    return '';
  }
});

ipcMain.handle('media:pick', async () => {
  const result = await dialog.showOpenDialog(controlWindow || undefined, {
    title: 'Add images or videos',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif'] },
      { name: 'Videos', extensions: ['mp4', 'webm', 'mov', 'm4v', 'ogv', 'mkv'] },
      { name: 'All files', extensions: ['*'] }
    ]
  });
  if (result.canceled || !result.filePaths) return [];
  const videoExt = /^(mp4|webm|mov|m4v|ogv|mkv)$/i;
  return result.filePaths.map((filePath) => {
    const ext = (filePath.split('.').pop() || '').toLowerCase();
    let size = 0;
    try {
      size = require('fs').statSync(filePath).size;
    } catch (err) {
      size = 0;
    }
    return {
      path: filePath,
      url: pathToFileURL(filePath).href,
      name: require('path').basename(filePath),
      type: videoExt.test(ext) ? 'video' : 'image',
      size
    };
  });
});

ipcMain.on('net:frame', (_e, payload) => {
  if (!payload) return;
  net.sendFrame(payload);
});
ipcMain.on('shell:open', (_e, url) => {
  if (typeof url === 'string' && /^https?:\/\//.test(url)) shell.openExternal(url);
});

/* -------------------------------------------------------------------- *
 * App lifecycle
 * -------------------------------------------------------------------- */
app.whenReady().then(() => {
  Menu.setApplicationMenu(
    app.isPackaged
      ? null
      : Menu.buildFromTemplate([
          {
            label: 'View',
            submenu: [
              { role: 'reload' },
              { role: 'forceReload' },
              { role: 'toggleDevTools' },
              { type: 'separator' },
              { role: 'togglefullscreen' }
            ]
          }
        ])
  );

  // camera / capture-card layers need media permission for our own windows
  try {
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(['media', 'display-capture', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write'].includes(permission));
    });
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => ['media', 'display-capture'].includes(permission));
  } catch (err) {
    console.error('[main] permission handler failed', err.message);
  }

  lastState = store.read();
  createControlWindow();

  // a show that was live when the app was closed comes straight back up
  if (lastState) syncOutputs(lastState, { onlyOpen: true });

  // start the phone remote if the saved show had it enabled
  if (lastState) applyRemoteConfig(lastState);

  screen.on('display-added', broadcastDisplays);
  screen.on('display-removed', broadcastDisplays);
  screen.on('display-metrics-changed', broadcastDisplays);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createControlWindow();
  });
});

app.on('window-all-closed', () => {
  store.flush();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  remote.stop();
  store.flush();
  if (blocker && powerSaveBlocker.isStarted(blocker)) powerSaveBlocker.stop(blocker);
});

process.on('uncaughtException', (err) => {
  console.error('[main] uncaught', err);
});
