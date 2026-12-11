import { app } from 'electron';

export interface StartupStatus {
  openAtLogin: boolean;
  launchedAtStartup: boolean;
  platform: string;
}

export function isLaunchedFromWindowsStartup(): boolean {
  return process.argv.includes('--startup');
}

export function setWindowsStartupEnabled(enabled: boolean): StartupStatus {
  if (process.platform === 'win32' || process.platform === 'darwin') {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      openAsHidden: false,
      ...(app.isPackaged ? { path: process.execPath } : {}),
      args: ['--startup'],
    });
  }
  return getWindowsStartupStatus();
}

export function getWindowsStartupStatus(): StartupStatus {
  let openAtLogin = false;
  try {
    if (process.platform === 'win32' || process.platform === 'darwin') {
      const settings = app.getLoginItemSettings({
        ...(app.isPackaged ? { path: process.execPath } : {}),
        args: ['--startup'],
      });
      openAtLogin = Boolean(settings.openAtLogin);
    }
  } catch {
    openAtLogin = false;
  }
  return {
    openAtLogin,
    launchedAtStartup: isLaunchedFromWindowsStartup(),
    platform: process.platform,
  };
}
