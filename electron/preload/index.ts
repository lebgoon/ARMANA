import { contextBridge, ipcRenderer } from 'electron';

const armanaElectronApi = {
  isElectron: true,
  platform: process.platform,
  getDisplays: () => ipcRenderer.invoke('armana:get-displays'),
  moveToDisplay: (displayId: number) => ipcRenderer.invoke('armana:move-to-display', displayId),
  setAlwaysOnTop: (enabled: boolean) => ipcRenderer.invoke('armana:set-always-on-top', enabled),
  setClickThrough: (enabled: boolean) => ipcRenderer.invoke('armana:set-click-through', enabled),
  setHoverPassthrough: (ignore: boolean) => ipcRenderer.send('armana:set-hover-passthrough', ignore),
  dragWindowDelta: (dx: number, dy: number) => ipcRenderer.send('armana:window-drag-delta', dx, dy),
  minimizeCompanion: () => ipcRenderer.invoke('armana:minimize-companion'),
  toggleCompanionVisible: () => ipcRenderer.invoke('armana:toggle-companion-visible'),
  openStudio: () => ipcRenderer.invoke('armana:open-studio'),
  getStartupStatus: () => ipcRenderer.invoke('armana:get-startup-status'),
  setStartupEnabled: (enabled: boolean) => ipcRenderer.invoke('armana:set-startup-enabled', enabled),
  pickDirectory: () => ipcRenderer.invoke('armana:pick-directory'),
  openExternalUrl: (url: string) => ipcRenderer.invoke('armana:open-external-url', url),
  launchApp: (appId: string, targetPath?: string) => ipcRenderer.invoke('armana:launch-app', appId, targetPath),
  quitApp: () => ipcRenderer.invoke('armana:quit-app'),
  onCommand: (callback: (command: string, payload?: unknown) => void) => {
    const listener = (_event: unknown, command: string, payload?: unknown) => {
      callback(command, payload);
    };
    ipcRenderer.on('armana:command', listener);
    return () => ipcRenderer.removeListener('armana:command', listener);
  },
};

contextBridge.exposeInMainWorld('armanaElectron', armanaElectronApi);
