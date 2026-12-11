import { contextBridge, ipcRenderer } from 'electron';
const armanaElectronApi = {
    isElectron: true,
    platform: process.platform,
    getDisplays: () => ipcRenderer.invoke('armana:get-displays'),
    moveToDisplay: (displayId) => ipcRenderer.invoke('armana:move-to-display', displayId),
    setAlwaysOnTop: (enabled) => ipcRenderer.invoke('armana:set-always-on-top', enabled),
    setClickThrough: (enabled) => ipcRenderer.invoke('armana:set-click-through', enabled),
    setHoverPassthrough: (ignore) => ipcRenderer.send('armana:set-hover-passthrough', ignore),
    dragWindowDelta: (dx, dy) => ipcRenderer.send('armana:window-drag-delta', dx, dy),
    minimizeCompanion: () => ipcRenderer.invoke('armana:minimize-companion'),
    toggleCompanionVisible: () => ipcRenderer.invoke('armana:toggle-companion-visible'),
    openStudio: () => ipcRenderer.invoke('armana:open-studio'),
    getStartupStatus: () => ipcRenderer.invoke('armana:get-startup-status'),
    setStartupEnabled: (enabled) => ipcRenderer.invoke('armana:set-startup-enabled', enabled),
    pickDirectory: () => ipcRenderer.invoke('armana:pick-directory'),
    openExternalUrl: (url) => ipcRenderer.invoke('armana:open-external-url', url),
    launchApp: (appId, targetPath) => ipcRenderer.invoke('armana:launch-app', appId, targetPath),
    quitApp: () => ipcRenderer.invoke('armana:quit-app'),
    onCommand: (callback) => {
        const listener = (_event, command, payload) => {
            callback(command, payload);
        };
        ipcRenderer.on('armana:command', listener);
        return () => ipcRenderer.removeListener('armana:command', listener);
    },
};
contextBridge.exposeInMainWorld('armanaElectron', armanaElectronApi);
