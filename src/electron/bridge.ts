import type { MonitorInfo } from '../shared/types';

export interface ArmanaElectronBridge {
  isElectron: boolean;
  platform: string;
  getDisplays: () => Promise<MonitorInfo[]>;
  moveToDisplay: (displayId: number) => Promise<boolean>;
  setAlwaysOnTop: (enabled: boolean) => Promise<boolean>;
  setClickThrough: (enabled: boolean) => Promise<boolean>;
  setHoverPassthrough: (ignore: boolean) => void;
  dragWindowDelta: (dx: number, dy: number) => void;
  minimizeCompanion: () => Promise<void>;
  toggleCompanionVisible: () => Promise<boolean>;
  openStudio: () => Promise<boolean>;
  getStartupStatus: () => Promise<{ openAtLogin: boolean; launchedAtStartup: boolean; platform: string }>;
  setStartupEnabled: (enabled: boolean) => Promise<{ openAtLogin: boolean; launchedAtStartup: boolean; platform: string }>;
  pickDirectory: () => Promise<string | null>;
  openExternalUrl: (url: string) => Promise<boolean>;
  launchApp: (appId: string, targetPath?: string) => Promise<{ launched: string; target?: string }>;
  quitApp: () => Promise<void>;
  onCommand: (callback: (command: string, payload?: unknown) => void) => () => void;
}

declare global {
  interface Window {
    armanaElectron?: ArmanaElectronBridge;
  }
}

export function isElectronRuntime(): boolean {
  return Boolean(typeof window !== 'undefined' && window.armanaElectron?.isElectron);
}

export function getElectronBridge(): ArmanaElectronBridge | null {
  if (typeof window !== 'undefined' && window.armanaElectron?.isElectron) {
    return window.armanaElectron;
  }
  return null;
}
