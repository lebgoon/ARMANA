import { app, dialog, ipcMain, screen, shell } from 'electron';
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { saveWindowBounds } from '../windows/companionWindow.js';
import { getWindowsStartupStatus, setWindowsStartupEnabled } from '../startup/windowsStartup.js';
const execFileAsync = promisify(execFile);
export function registerIpcHandlers(ctx) {
    ipcMain.handle('armana:get-displays', () => {
        const primaryId = screen.getPrimaryDisplay().id;
        return screen.getAllDisplays().map((d, index) => ({
            id: d.id,
            label: d.label || `Display ${index + 1}`,
            width: d.workArea.width,
            height: d.workArea.height,
            x: d.workArea.x,
            y: d.workArea.y,
            isPrimary: d.id === primaryId,
        }));
    });
    ipcMain.handle('armana:move-to-display', (_event, displayId) => {
        const win = ctx.getCompanionWindow();
        if (!win || win.isDestroyed())
            return false;
        const target = screen.getAllDisplays().find((d) => d.id === displayId);
        if (!target)
            return false;
        win.setBounds(target.workArea);
        saveWindowBounds(app.getPath('userData'), { displayId });
        return true;
    });
    ipcMain.handle('armana:set-always-on-top', (_event, enabled) => {
        const win = ctx.getCompanionWindow();
        if (!win || win.isDestroyed())
            return false;
        win.setAlwaysOnTop(enabled, 'floating');
        saveWindowBounds(app.getPath('userData'), { alwaysOnTop: enabled });
        return true;
    });
    ipcMain.handle('armana:set-click-through', (_event, enabled) => {
        const win = ctx.getCompanionWindow();
        if (!win || win.isDestroyed())
            return false;
        win.setIgnoreMouseEvents(enabled, { forward: true });
        saveWindowBounds(app.getPath('userData'), { clickThrough: enabled });
        return true;
    });
    ipcMain.on('armana:set-hover-passthrough', (_event, ignore) => {
        const win = ctx.getCompanionWindow();
        if (!win || win.isDestroyed())
            return;
        win.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
    });
    ipcMain.on('armana:window-drag-delta', (_event, deltaX, deltaY) => {
        const win = ctx.getCompanionWindow();
        if (!win || win.isDestroyed())
            return;
        const [x, y] = win.getPosition();
        win.setPosition(Math.round(x + deltaX), Math.round(y + deltaY));
    });
    ipcMain.handle('armana:minimize-companion', () => {
        const win = ctx.getCompanionWindow();
        if (win && !win.isDestroyed())
            win.hide();
    });
    ipcMain.handle('armana:toggle-companion-visible', () => {
        return ctx.toggleCompanionVisible();
    });
    ipcMain.handle('armana:open-studio', () => {
        ctx.openStudioWindow();
        return true;
    });
    ipcMain.handle('armana:get-startup-status', () => {
        return getWindowsStartupStatus();
    });
    ipcMain.handle('armana:set-startup-enabled', (_event, enabled) => {
        return setWindowsStartupEnabled(Boolean(enabled));
    });
    ipcMain.handle('armana:pick-directory', async () => {
        const win = ctx.getCompanionWindow() || undefined;
        const result = await dialog.showOpenDialog(win, {
            title: 'Authorize Directory for ARMANA',
            properties: ['openDirectory', 'createDirectory'],
        });
        if (result.canceled || result.filePaths.length === 0)
            return null;
        return result.filePaths[0];
    });
    ipcMain.handle('armana:open-external-url', async (_event, url) => {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            throw new Error('Blocked unsafe URL protocol');
        }
        await shell.openExternal(parsed.toString());
        return true;
    });
    ipcMain.handle('armana:launch-app', async (_event, appId, targetPath) => {
        const normalized = appId.toLowerCase();
        if (process.platform === 'win32') {
            if (normalized === 'explorer') {
                const safePath = targetPath ? path.resolve(targetPath) : app.getPath('home');
                await shell.openPath(safePath);
                return { launched: 'explorer', target: safePath };
            }
            if (normalized === 'terminal') {
                await execFileAsync('wt.exe', targetPath ? ['-d', path.resolve(targetPath)] : []);
                return { launched: 'Windows Terminal' };
            }
            if (normalized === 'chrome') {
                await execFileAsync('cmd.exe', ['/c', 'start', '', 'chrome']);
                return { launched: 'Google Chrome' };
            }
            if (normalized === 'vscode') {
                await execFileAsync('cmd.exe', ['/c', 'start', '', 'code', targetPath ? path.resolve(targetPath) : '.']);
                return { launched: 'Visual Studio Code' };
            }
            if (normalized === 'notepad') {
                await execFileAsync('notepad.exe', targetPath ? [path.resolve(targetPath)] : []);
                return { launched: 'Notepad' };
            }
        }
        throw new Error(`Application launch "${appId}" is only available natively on Windows.`);
    });
    ipcMain.handle('armana:quit-app', () => {
        app.quit();
    });
}
