import { BrowserWindow, screen } from 'electron';
import fs from 'fs';
import path from 'path';

export interface WindowBoundsState {
  displayId?: number;
  alwaysOnTop: boolean;
  clickThrough: boolean;
}

const DEFAULT_STATE: WindowBoundsState = {
  alwaysOnTop: true,
  clickThrough: false,
};

export function loadSavedBounds(userDataPath: string): WindowBoundsState {
  const filePath = path.join(userDataPath, 'companion-window.json');
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      return {
        displayId: typeof parsed.displayId === 'number' ? parsed.displayId : undefined,
        alwaysOnTop:
          typeof parsed.alwaysOnTop === 'boolean' ? parsed.alwaysOnTop : DEFAULT_STATE.alwaysOnTop,
        clickThrough:
          typeof parsed.clickThrough === 'boolean' ? parsed.clickThrough : DEFAULT_STATE.clickThrough,
      };
    }
  } catch {
    // Fallback to defaults if file is corrupt
  }
  return { ...DEFAULT_STATE };
}

export function saveWindowBounds(userDataPath: string, bounds: Partial<WindowBoundsState>): void {
  const filePath = path.join(userDataPath, 'companion-window.json');
  const current = loadSavedBounds(userDataPath);
  const next = { ...current, ...bounds };
  fs.mkdirSync(userDataPath, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(next, null, 2), 'utf-8');
}

export function createCompanionWindow(options: {
  preloadPath: string;
  targetUrl: string;
  userDataPath: string;
  iconPath: string;
}): BrowserWindow {
  const saved = loadSavedBounds(options.userDataPath);
  const displays = screen.getAllDisplays();
  const targetDisplay =
    displays.find((d) => d.id === saved.displayId) || screen.getPrimaryDisplay();

  const { x, y, width, height } = targetDisplay.workArea;

  const win = new BrowserWindow({
    width,
    height,
    x,
    y,
    transparent: true,
    frame: false,
    alwaysOnTop: saved.alwaysOnTop,
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    backgroundColor: '#00000000',
    icon: options.iconPath,
    title: 'ARMANA Desktop Companion',
    webPreferences: {
      preload: options.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  if (saved.alwaysOnTop) {
    win.setAlwaysOnTop(true, 'floating');
  }

  // Transparent empty pixels pass clicks straight to desktop icons and apps underneath
  win.setIgnoreMouseEvents(true, { forward: true });

  win.loadURL(`${options.targetUrl}?mode=companion`);

  const syncDisplayWorkArea = () => {
    if (win.isDestroyed()) return;
    const latest = loadSavedBounds(options.userDataPath);
    const active =
      screen.getAllDisplays().find((d) => d.id === latest.displayId) || screen.getPrimaryDisplay();
    win.setBounds(active.workArea);
  };

  screen.on('display-metrics-changed', syncDisplayWorkArea);
  screen.on('display-added', syncDisplayWorkArea);
  screen.on('display-removed', syncDisplayWorkArea);

  return win;
}
