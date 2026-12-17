'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

/** Resolve a picked File to an absolute path (Electron >= 32 API). */
function getFilePath(file) {
  try {
    if (webUtils && typeof webUtils.getPathForFile === 'function') {
      return webUtils.getPathForFile(file) || null;
    }
    return file && file.path ? file.path : null;
  } catch (err) {
    return null;
  }
}

const listeners = new Map();

function on(channel, cb) {
  const wrapped = (_event, payload) => cb(payload);
  ipcRenderer.on(channel, wrapped);
  listeners.set(cb, { channel, wrapped });
  return () => {
    const entry = listeners.get(cb);
    if (entry) ipcRenderer.removeListener(entry.channel, entry.wrapped);
  };
}

contextBridge.exposeInMainWorld('lw', {
  isElectron: true,
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node
  },
  getState: () => ipcRenderer.invoke('state:get'),
  saveState: (state) => ipcRenderer.invoke('state:save', state),
  getDisplays: () => ipcRenderer.invoke('displays:get'),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  getFilePath,
  hasWebview: true,
  mediaUrl: (filePath) => ipcRenderer.invoke('media:url', filePath),
  listScreens: () => ipcRenderer.invoke('screen:sources'),
  pickMedia: () => ipcRenderer.invoke('media:pick'),
  identify: (screenId) => ipcRenderer.send('output:identify', screenId),
  getOutputStatus: () => ipcRenderer.invoke('output:status:get'),
  onOutputStatus: (cb) => on('output:status', cb),
  placeOutput: (screenId, displayId) => ipcRenderer.send('output:place', { screenId, displayId }),
  onIdentify: (cb) => on('identify', cb),
  openOutput: (screenId) => ipcRenderer.send('output:open', screenId),
  closeOutput: (screenId) => ipcRenderer.send('output:close', screenId),
  netFrame: (payload) => ipcRenderer.send('net:frame', payload),
  startRecording: (screenId) => ipcRenderer.send('record:start', screenId),
  stopRecording: () => ipcRenderer.send('record:stop'),
  saveRecording: (bytes, mime) => ipcRenderer.invoke('recording:save', { bytes, mime }),
  onRecording: (cb) => on('record:state', cb),
  onRecordStart: (cb) => on('record:start', cb),
  onRecordStop: (cb) => on('record:stop', cb),
  setFullscreen: (screenId, value) => ipcRenderer.send('output:fullscreen', { screenId, value }),
  remoteInfo: () => ipcRenderer.invoke('remote:info'),
  onRemoteCommand: (cb) => on('remote:command', cb),
  onState: (cb) => on('state:push', cb),
  onDisplays: (cb) => on('displays:push', cb),
  onRole: (cb) => on('role', cb)
});

contextBridge.exposeInMainWorld('lwRole', { value: 'control' });
