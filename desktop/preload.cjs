// Secure Electron preload bridge: exposes `window.cryptDesktop` to the renderer with contextIsolation.
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cryptDesktop', Object.freeze({
  isDesktop: true,
  platform: process.platform,
  getInfo: () => ipcRenderer.invoke('desktop:get-info'),
  setDisplayMode: (mode) => ipcRenderer.invoke('desktop:set-display-mode', mode),
  setResolution: (width, height) => ipcRenderer.invoke('desktop:set-resolution', { width, height }),
  onWindowStateChange: (cb) => {
    if (typeof cb !== 'function') return () => {};
    const listener = (_ev, state) => cb(state);
    ipcRenderer.on('desktop:window-state', listener);
    return () => ipcRenderer.removeListener('desktop:window-state', listener);
  },
  openSavesFolder: () => ipcRenderer.invoke('desktop:open-saves'),
  quit: () => ipcRenderer.invoke('desktop:quit'),
  steam: Object.freeze({
    status: () => ipcRenderer.invoke('steam:status'),
    unlockAchievement: (id) => ipcRenderer.invoke('steam:unlock-achievement', id),
    syncAchievements: (ids) => ipcRenderer.invoke('steam:sync-achievements', ids),
    setRichPresence: (status, details) => ipcRenderer.invoke('steam:rich-presence', { status, details }),
    cloudSave: (payload) => ipcRenderer.invoke('steam:cloud-save', payload),
    cloudLoad: () => ipcRenderer.invoke('steam:cloud-load'),
    openStoreOverlay: (appId) => ipcRenderer.invoke('steam:open-store', appId),
    openCommunityHub: (appId) => ipcRenderer.invoke('steam:open-community', appId),
    submitLeaderboard: (board, score, details) => ipcRenderer.invoke('steam:leaderboard-submit', { board, score, details }),
    getLeaderboard: (board, scope) => ipcRenderer.invoke('steam:leaderboard-get', { board, scope }),
    publishWorkshop: (payload) => ipcRenderer.invoke('steam:workshop-publish', payload),
  }),
}));
