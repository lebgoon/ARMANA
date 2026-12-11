import { app, globalShortcut, Menu, nativeImage, Tray } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { createCompanionWindow } from '../windows/companionWindow.js';
import { createStudioWindow } from '../windows/studioWindow.js';
import { registerIpcHandlers } from '../ipc/handlers.js';
import { isLaunchedFromWindowsStartup } from '../startup/windowsStartup.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
let companionWin = null;
let studioWin = null;
let tray = null;
let serverStarted = false;
const isDev = Boolean(process.env.ARMANA_DEV_URL);
const serverPort = Number(process.env.ARMANA_PORT || 3456);
const targetUrl = process.env.ARMANA_DEV_URL || `http://127.0.0.1:${serverPort}`;
function resolveAssetPath(...segments) {
    const resourcesPath = process.resourcesPath;
    if (app.isPackaged && resourcesPath) {
        return path.join(resourcesPath, ...segments);
    }
    return path.resolve(__dirname, '../../', ...segments);
}
async function ensureEmbeddedBackend() {
    if (isDev || serverStarted)
        return;
    process.env.PORT = String(serverPort);
    process.env.ARMANA_PACKAGED = '1';
    process.env.ARMANA_USER_DATA = app.getPath('userData');
    // Dynamically boot the standalone Express + Gemini backend inside Electron packaged builds
    const backendEntry = path.resolve(__dirname, '../../server.ts');
    await import(backendEntry);
    serverStarted = true;
}
function openStudio() {
    if (studioWin && !studioWin.isDestroyed()) {
        studioWin.show();
        studioWin.focus();
        return;
    }
    studioWin = createStudioWindow({
        preloadPath: path.join(__dirname, '../preload/index.js'),
        targetUrl,
        iconPath: resolveAssetPath('build', 'icon.ico'),
    });
    studioWin.on('closed', () => {
        studioWin = null;
    });
}
function toggleCompanion() {
    if (!companionWin || companionWin.isDestroyed())
        return false;
    if (companionWin.isVisible()) {
        companionWin.hide();
        return false;
    }
    companionWin.show();
    companionWin.focus();
    return true;
}
function createTray() {
    const iconFile = resolveAssetPath('build', 'icon.ico');
    const icon = nativeImage.createFromPath(iconFile);
    tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon.resize({ width: 16, height: 16 }));
    tray.setToolTip('ARMANA AI — Windows Desktop Companion');
    const menu = Menu.buildFromTemplate([
        { label: 'Show / Hide Armana', click: () => toggleCompanion() },
        { label: 'Open Customization Studio', click: () => openStudio() },
        { type: 'separator' },
        {
            label: 'Trigger Startup Greeting',
            click: () => companionWin?.webContents.send('armana:command', 'startup-greeting'),
        },
        {
            label: 'Toggle Sleep Mode',
            click: () => companionWin?.webContents.send('armana:command', 'toggle-sleep'),
        },
        {
            label: 'Mute Microphone',
            click: () => companionWin?.webContents.send('armana:command', 'toggle-mute'),
        },
        { type: 'separator' },
        { label: 'Exit ARMANA', click: () => app.quit() },
    ]);
    tray.setContextMenu(menu);
    tray.on('double-click', () => toggleCompanion());
}
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
    app.quit();
}
else {
    app.on('second-instance', () => {
        if (companionWin && !companionWin.isDestroyed()) {
            companionWin.show();
            companionWin.focus();
        }
    });
    app.whenReady().then(async () => {
        await ensureEmbeddedBackend();
        registerIpcHandlers({
            getCompanionWindow: () => companionWin,
            openStudioWindow: openStudio,
            toggleCompanionVisible: toggleCompanion,
        });
        companionWin = createCompanionWindow({
            preloadPath: path.join(__dirname, '../preload/index.js'),
            targetUrl,
            userDataPath: app.getPath('userData'),
            iconPath: resolveAssetPath('build', 'icon.ico'),
        });
        companionWin.webContents.on('did-finish-load', () => {
            if (isLaunchedFromWindowsStartup()) {
                companionWin?.webContents.send('armana:command', 'startup-greeting');
            }
        });
        createTray();
        globalShortcut.register('CommandOrControl+Shift+A', () => toggleCompanion());
        globalShortcut.register('CommandOrControl+Shift+M', () => {
            companionWin?.webContents.send('armana:command', 'toggle-mute');
        });
    });
    app.on('will-quit', () => {
        globalShortcut.unregisterAll();
    });
    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin') {
            app.quit();
        }
    });
}
