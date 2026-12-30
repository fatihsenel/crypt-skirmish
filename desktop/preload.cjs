// Secure Electron preload bridge: exposes `window.cryptDesktop` to the renderer with contextIsolation.
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cryptDesktop', Object.freeze({
  isDesktop: true,
  platform: process.platform,
  getInfo: () => ipcRenderer.invoke('desktop:get-info'),
  setDisplayMode: (mode) => ipcRenderer.invoke('desktop:set-display-mode', mode),
  setResolution: (width, height) => ipcRenderer.invoke('desktop:set-resolution', { width, height }),
  openSavesFolder: () => ipcRenderer.invoke('desktop:open-saves'),
  quit: () => ipcRenderer.invoke('desktop:quit'),
  steam: Object.freeze({
    status: () => ipcRenderer.invoke('steam:status'),
    unlockAchievement: (id) => ipcRenderer.invoke('steam:unlock-achievement', id),
    syncAchievements: (ids) => ipcRenderer.invoke('steam:sync-achievements', ids),
    setRichPresence: (status, details) => ipcRenderer.invoke('steam:rich-presence', { status, details }),
    cloudSave: (payload) => ipcRenderer.invoke('steam:cloud-save', payload),
    cloudLoad: () => ipcRenderer.invoke('steam:cloud-load'),
  }),
}));
