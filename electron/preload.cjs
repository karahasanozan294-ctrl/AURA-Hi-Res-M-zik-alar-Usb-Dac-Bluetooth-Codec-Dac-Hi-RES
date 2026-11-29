const { contextBridge, ipcRenderer } = require('electron');

ipcRenderer.on('aura:media-command', (_event, payload) => {
  if (typeof window !== 'undefined' && payload && payload.command) {
    window.dispatchEvent(new CustomEvent('aurasub-media-command', { detail: payload }));
  }
});

contextBridge.exposeInMainWorld('AuraWinNative', {
  isWindowsExe: true,
  platform: process.platform,
  pickMusicFolder: (includeSubfolders = true) =>
    ipcRenderer.invoke('aura:pick-music-folder', { includeSubfolders: !!includeSubfolders }),
  scanDefaultMusic: (includeSubfolders = true) =>
    ipcRenderer.invoke('aura:scan-default-music', { includeSubfolders: !!includeSubfolders }),
  scanSpecificFolders: (folderPaths, includeSubfolders = true) =>
    ipcRenderer.invoke('aura:scan-specific-folders', {
      folderPaths: Array.isArray(folderPaths) ? folderPaths : [],
      includeSubfolders: !!includeSubfolders,
    }),
  listDirectoryChildren: (dirPath = '') =>
    ipcRenderer.invoke('aura:list-directory-children', typeof dirPath === 'string' ? dirPath : ''),
  readLyricText: (filePath) =>
    ipcRenderer.invoke('aura:read-lyric', typeof filePath === 'string' ? filePath : ''),
  saveLibraryJson: (json) =>
    ipcRenderer.invoke('aura:save-library', typeof json === 'string' ? json : '[]'),
  loadLibraryJson: () => ipcRenderer.invoke('aura:load-library'),
  getSystemInfo: () => ipcRenderer.invoke('aura:get-system-info'),
  updatePlaybackState: (state) => {
    if (state && typeof state === 'object') {
      ipcRenderer.send('aura:update-playback', state);
    }
  },
  toggleFullscreen: () => ipcRenderer.invoke('aura:toggle-fullscreen'),
});
