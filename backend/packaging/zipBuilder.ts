import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-electron',
  'release',
  '.git',
  'armana_data',
  'armana_workspace',
  '.aistudio',
]);

const EXCLUDED_FILES = new Set(['.env', '.DS_Store', 'Thumbs.db']);

export interface ZipEntryInput {
  archivePath: string;
  content: Buffer;
}

function collectProjectEntries(rootDir: string, currentDir: string, entries: ZipEntryInput[]): void {
  const items = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const item of items) {
    const fullPath = path.resolve(currentDir, item.name);
    if (!fullPath.startsWith(rootDir + path.sep)) continue;

    if (item.isDirectory()) {
      if (EXCLUDED_DIRS.has(item.name)) continue;
      collectProjectEntries(rootDir, fullPath, entries);
    } else if (item.isFile()) {
      if (EXCLUDED_FILES.has(item.name)) continue;
      const rel = path.relative(rootDir, fullPath).split(path.sep).join('/');
      entries.push({
        archivePath: `armana-desktop-companion/${rel}`,
        content: fs.readFileSync(fullPath),
      });
    }
  }
}

export function buildZipArchive(entries: ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.archivePath, 'utf-8');
    const crc = crc32(entry.content);
    const compressed = zlib.deflateRawSync(entry.content);
    const useStore = compressed.length >= entry.content.length;
    const payload = useStore ? entry.content : compressed;
    const method = useStore ? 0 : 8;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(entry.content.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(entry.content.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

export function buildArmanaWindowsKitZip(projectRoot: string): {
  zipBuffer: Buffer;
  fileCount: number;
} {
  const resolvedRoot = path.resolve(projectRoot);
  const entries: ZipEntryInput[] = [];
  collectProjectEntries(resolvedRoot, resolvedRoot, entries);

  // Add convenient one-click Windows Setup Launcher batch file at root of extracted folder
  const setupBat = [
    '@echo off',
    'title ARMANA AI - Windows x64 Setup Builder',
    'echo ==================================================',
    'echo   ARMANA AI - Building ARMANA-Setup.exe (x64)',
    'echo ==================================================',
    'powershell -ExecutionPolicy Bypass -File "%~dp0scripts\\build-windows.ps1"',
    'if %ERRORLEVEL% NEQ 0 (',
    '  echo.',
    '  echo Build encountered an error. Check Node.js 20+ is installed.',
    '  pause',
    '  exit /b 1',
    ')',
    'if exist "%~dp0release\\ARMANA-Setup.exe" (',
    '  echo Launching ARMANA-Setup.exe...',
    '  start "" "%~dp0release\\ARMANA-Setup.exe"',
    ')',
    'pause',
    '',
  ].join('\r\n');

  entries.push({
    archivePath: 'armana-desktop-companion/Build-And-Run-ARMANA-Setup.bat',
    content: Buffer.from(setupBat, 'utf-8'),
  });

  return {
    zipBuffer: buildZipArchive(entries),
    fileCount: entries.length,
  };
}
