import { BrowserWindow } from 'electron';

export function createStudioWindow(options: {
  preloadPath: string;
  targetUrl: string;
  iconPath: string;
}): BrowserWindow {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 680,
    frame: true,
    transparent: false,
    alwaysOnTop: false,
    backgroundColor: '#0B0D13',
    icon: options.iconPath,
    title: 'ARMANA Customization Studio',
    webPreferences: {
      preload: options.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadURL(`${options.targetUrl}?mode=studio`);
  return win;
}
