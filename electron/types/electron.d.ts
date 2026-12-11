declare module 'electron' {
  export interface Rectangle {
    x: number;
    y: number;
    width: number;
    height: number;
  }

  export interface Display {
    id: number;
    label: string;
    bounds: Rectangle;
    workArea: Rectangle;
    scaleFactor: number;
    rotation: number;
    internal: boolean;
  }

  export interface BrowserWindowConstructorOptions {
    width?: number;
    height?: number;
    x?: number;
    y?: number;
    minWidth?: number;
    minHeight?: number;
    transparent?: boolean;
    frame?: boolean;
    alwaysOnTop?: boolean;
    skipTaskbar?: boolean;
    hasShadow?: boolean;
    resizable?: boolean;
    minimizable?: boolean;
    maximizable?: boolean;
    fullscreenable?: boolean;
    show?: boolean;
    backgroundColor?: string;
    icon?: string | NativeImage;
    title?: string;
    webPreferences?: {
      preload?: string;
      contextIsolation?: boolean;
      nodeIntegration?: boolean;
      sandbox?: boolean;
      backgroundThrottling?: boolean;
    };
  }

  export class BrowserWindow {
    constructor(options?: BrowserWindowConstructorOptions);
    id: number;
    webContents: {
      send(channel: string, ...args: unknown[]): void;
      on(event: string, listener: (...args: unknown[]) => void): void;
      openDevTools(options?: { mode?: string }): void;
    };
    loadURL(url: string): Promise<void>;
    loadFile(filePath: string, options?: { hash?: string; query?: Record<string, string> }): Promise<void>;
    show(): void;
    hide(): void;
    focus(): void;
    minimize(): void;
    close(): void;
    destroy(): void;
    isDestroyed(): boolean;
    isVisible(): boolean;
    setAlwaysOnTop(flag: boolean, level?: string): void;
    setIgnoreMouseEvents(ignore: boolean, options?: { forward?: boolean }): void;
    setBounds(bounds: Partial<Rectangle>): void;
    getBounds(): Rectangle;
    setPosition(x: number, y: number): void;
    getPosition(): [number, number];
    setSize(width: number, height: number): void;
    getSize(): [number, number];
    on(event: string, listener: (...args: unknown[]) => void): this;
    once(event: string, listener: (...args: unknown[]) => void): this;
  }

  export interface NativeImage {
    isEmpty(): boolean;
    resize(options: { width?: number; height?: number }): NativeImage;
  }

  export const nativeImage: {
    createFromPath(path: string): NativeImage;
    createEmpty(): NativeImage;
  };

  export interface MenuItemConstructorOptions {
    label?: string;
    type?: 'normal' | 'separator' | 'submenu' | 'checkbox' | 'radio';
    checked?: boolean;
    enabled?: boolean;
    accelerator?: string;
    click?: () => void;
    submenu?: MenuItemConstructorOptions[];
  }

  export class Menu {
    static buildFromTemplate(template: MenuItemConstructorOptions[]): Menu;
    popup(options?: { window?: BrowserWindow }): void;
  }

  export class Tray {
    constructor(image: string | NativeImage);
    setToolTip(toolTip: string): void;
    setContextMenu(menu: Menu | null): void;
    on(event: string, listener: (...args: unknown[]) => void): this;
    destroy(): void;
  }

  export const app: {
    isPackaged: boolean;
    requestSingleInstanceLock(): boolean;
    quit(): void;
    exit(exitCode?: number): void;
    getPath(name: 'home' | 'appData' | 'userData' | 'desktop' | 'documents' | 'downloads'): string;
    getAppPath(): string;
    getVersion(): string;
    setLoginItemSettings(settings: {
      openAtLogin: boolean;
      openAsHidden?: boolean;
      path?: string;
      args?: string[];
    }): void;
    getLoginItemSettings(options?: { path?: string; args?: string[] }): { openAtLogin: boolean };
    whenReady(): Promise<void>;
    on(event: string, listener: (...args: unknown[]) => void): void;
    commandLine: {
      appendSwitch(switchName: string, value?: string): void;
    };
  };

  export const ipcMain: {
    handle(channel: string, listener: (event: IpcMainInvokeEvent, ...args: any[]) => unknown): void;
    on(channel: string, listener: (event: IpcMainEvent, ...args: any[]) => void): void;
  };

  export interface IpcMainInvokeEvent {
    sender: BrowserWindow['webContents'];
  }

  export interface IpcMainEvent {
    sender: BrowserWindow['webContents'];
    reply(channel: string, ...args: any[]): void;
  }

  export const ipcRenderer: {
    invoke(channel: string, ...args: unknown[]): Promise<unknown>;
    send(channel: string, ...args: unknown[]): void;
    on(channel: string, listener: (event: unknown, ...args: any[]) => void): () => void;
    removeListener(channel: string, listener: (...args: any[]) => void): void;
  };

  export const contextBridge: {
    exposeInMainWorld(apiKey: string, api: unknown): void;
  };

  export const screen: {
    getPrimaryDisplay(): Display;
    getAllDisplays(): Display[];
    getDisplayMatching(rect: Rectangle): Display;
    getCursorScreenPoint(): { x: number; y: number };
    on(event: string, listener: (...args: unknown[]) => void): void;
  };

  export const shell: {
    openExternal(url: string): Promise<void>;
    openPath(fullPath: string): Promise<string>;
    showItemInFolder(fullPath: string): void;
  };

  export const dialog: {
    showOpenDialog(
      window: BrowserWindow | undefined,
      options: {
        title?: string;
        properties?: Array<'openFile' | 'openDirectory' | 'multiSelections' | 'createDirectory'>;
      }
    ): Promise<{ canceled: boolean; filePaths: string[] }>;
  };

  export const globalShortcut: {
    register(accelerator: string, callback: () => void): boolean;
    unregisterAll(): void;
  };
}

declare global {
  namespace NodeJS {
    interface Process {
      resourcesPath?: string;
    }
  }
}
