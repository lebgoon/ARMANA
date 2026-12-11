import { BrowserWindow, screen } from 'electron';
import fs from 'fs';
import path from 'path';

export interface WindowBoundsState {
  x?: number;
  y?: number;
  width: number;
  height: number;
  displayId?: number;
  alwaysOnTop: boolean;
  clickThrough: boolean;
}

const DEFAULT_BOUNDS: WindowBoundsState = {
  width: 920,
  height: 620,
  alwaysOnTop: true,
  clickThrough: false,
};

export function loadSavedBounds(userDataPath: string): WindowBoundsState {
  const filePath = path.join(userDataPath, 'companion-window.json');
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      return { ...DEFAULT_BOUNDS, ...parsed };
    }
  } catch {
    // Fallback to defaults if file is corrupt
  }
  return { ...DEFAULT_BOUNDS };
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

  const x =
    typeof saved.x === 'number'
      ? saved.x
      : targetDisplay.workArea.x + targetDisplay.workArea.width - saved.width - 36;
  const y =
    typeof saved.y === 'number'
      ? saved.y
      : targetDisplay.workArea.y + targetDisplay.workArea.height - saved.height - 24;

  const win = new BrowserWindow({
    width: saved.width,
    height: saved.height,
    x,
    y,
    minWidth: 520,
    minHeight: 420,
    transparent: true,
    frame: false,
    alwaysOnTop: saved.alwaysOnTop,
    hasShadow: false,
    resizable: true,
    skipTaskbar: false,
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
    win.setAlwaysOnTop(true, 'screen-saver');
  }

  if (saved.clickThrough) {
    win.setIgnoreMouseEvents(true, { forward: true });
  }

  win.loadURL(`${options.targetUrl}?mode=companion`);

  const persist = () => {
    if (win.isDestroyed()) return;
    const rect = win.getBounds();
    const display = screen.getDisplayMatching(rect);
    saveWindowBounds(options.userDataPath, {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      displayId: display.id,
    });
  };

  win.on('moved', persist);
  win.on('resized', persist);

  return win;
}
