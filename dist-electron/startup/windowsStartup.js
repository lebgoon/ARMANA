import { app } from 'electron';
export function isLaunchedFromWindowsStartup() {
    return process.argv.includes('--startup');
}
export function setWindowsStartupEnabled(enabled) {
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
export function getWindowsStartupStatus() {
    let openAtLogin = false;
    try {
        if (process.platform === 'win32' || process.platform === 'darwin') {
            const settings = app.getLoginItemSettings({
                ...(app.isPackaged ? { path: process.execPath } : {}),
                args: ['--startup'],
            });
            openAtLogin = Boolean(settings.openAtLogin);
        }
    }
    catch {
        openAtLogin = false;
    }
    return {
        openAtLogin,
        launchedAtStartup: isLaunchedFromWindowsStartup(),
        platform: process.platform,
    };
}
