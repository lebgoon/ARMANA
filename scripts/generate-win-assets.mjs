import fs from 'fs';
import path from 'path';

// Generates valid Windows ICO (32x32 RGBA) and NSIS BMP (164x314) assets for ARMANA-Setup.exe
const buildDir = path.resolve(process.cwd(), 'build');
fs.mkdirSync(buildDir, { recursive: true });

function createArmanaIco() {
  const size = 32;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = ICO
  header.writeUInt16LE(1, 4); // count = 1

  const xorSize = size * size * 4;
  const andRowBytes = Math.ceil(size / 8);
  const andPaddedRow = Math.ceil(andRowBytes / 4) * 4;
  const andSize = andPaddedRow * size;
  const bmpHeaderSize = 40;
  const imageSize = bmpHeaderSize + xorSize + andSize;

  const entry = Buffer.alloc(16);
  entry.writeUInt8(size, 0);
  entry.writeUInt8(size, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(imageSize, 8);
  entry.writeUInt32LE(6 + 16, 12);

  const bmpInfo = Buffer.alloc(40);
  bmpInfo.writeUInt32LE(40, 0);
  bmpInfo.writeInt32LE(size, 4);
  bmpInfo.writeInt32LE(size * 2, 8); // ICO height is 2x
  bmpInfo.writeUInt16LE(1, 12);
  bmpInfo.writeUInt16LE(32, 14);
  bmpInfo.writeUInt32LE(0, 16);
  bmpInfo.writeUInt32LE(xorSize + andSize, 20);

  const pixels = Buffer.alloc(xorSize);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Bottom-up BMP order
      const row = size - 1 - y;
      const idx = (row * size + x) * 4;
      const dx = x - 15.5;
      const dy = y - 15.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= 14.5) {
        // Armana signature sakura-pink & crimson ribbon badge
        const isBorder = dist > 12.6;
        const isRibbon = Math.abs(dx - dy) < 2.1 || Math.abs(dx + dy) < 2.1;
        if (isBorder) {
          pixels[idx] = 0x5c;     // B
          pixels[idx + 1] = 0x3b; // G
          pixels[idx + 2] = 0xe6; // R (#E63B5C)
          pixels[idx + 3] = 0xff;
        } else if (isRibbon && dist < 8.5) {
          pixels[idx] = 0x4b;     // B
          pixels[idx + 1] = 0x22; // G
          pixels[idx + 2] = 0xc9; // R (#C9224B)
          pixels[idx + 3] = 0xff;
        } else {
          pixels[idx] = 0xb8;     // B
          pixels[idx + 1] = 0x8e; // G
          pixels[idx + 2] = 0xf4; // R (#F48EB8)
          pixels[idx + 3] = 0xff;
        }
      } else {
        pixels[idx] = 0;
        pixels[idx + 1] = 0;
        pixels[idx + 2] = 0;
        pixels[idx + 3] = 0;
      }
    }
  }

  const andMask = Buffer.alloc(andSize, 0x00);
  return Buffer.concat([header, entry, bmpInfo, pixels, andMask]);
}

function createSidebarBmp() {
  const width = 164;
  const height = 314;
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelBytes = rowSize * height;
  const fileSize = 54 + pixelBytes;

  const header = Buffer.alloc(54);
  header.write('BM', 0, 2, 'ascii');
  header.writeUInt32LE(fileSize, 2);
  header.writeUInt32LE(54, 10);
  header.writeUInt32LE(40, 14);
  header.writeInt32LE(width, 18);
  header.writeInt32LE(height, 22);
  header.writeUInt16LE(1, 26);
  header.writeUInt16LE(24, 28);
  header.writeUInt32LE(pixelBytes, 34);

  const body = Buffer.alloc(pixelBytes);
  for (let y = 0; y < height; y++) {
    const t = y / height;
    const r = Math.round(18 + t * 28);
    const g = Math.round(18 + t * 14);
    const b = Math.round(28 + t * 34);
    const rowStart = y * rowSize;
    for (let x = 0; x < width; x++) {
      const idx = rowStart + x * 3;
      const accentStripe = x >= width - 4;
      body[idx] = accentStripe ? 0x9c : b;
      body[idx + 1] = accentStripe ? 0x7b : g;
      body[idx + 2] = accentStripe ? 0xf4 : r;
    }
  }
  return Buffer.concat([header, body]);
}

const icoPath = path.join(buildDir, 'icon.ico');
const sidebarPath = path.join(buildDir, 'sidebar.bmp');

if (!fs.existsSync(icoPath) || fs.statSync(icoPath).size < 16384) {
  fs.writeFileSync(icoPath, createArmanaIco());
  console.log('Generated fallback icon.ico in build/');
} else {
  console.log('Using bundled Natsuki desktop icon in build/icon.ico');
}

if (!fs.existsSync(sidebarPath) || fs.statSync(sidebarPath).size < 4096) {
  fs.writeFileSync(sidebarPath, createSidebarBmp());
  console.log('Generated fallback sidebar.bmp in build/');
} else {
  console.log('Using bundled Natsuki NSIS sidebar in build/sidebar.bmp');
}
