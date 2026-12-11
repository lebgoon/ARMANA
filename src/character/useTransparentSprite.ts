import { useEffect, useState } from 'react';

const transparentSpriteCache = new Map<string, string>();

/**
 * Flood-fills exterior near-white background pixels starting from the image perimeter
 * so Armana sits transparently over the Windows desktop while preserving white collars,
 * teeth, and eye highlights inside her silhouette.
 */
async function removeOuterWhiteBackground(src: string): Promise<string> {
  const cached = transparentSpriteCache.get(src);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        const isNearWhite = (idx: number) => {
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const a = data[idx + 3];
          return a > 10 && r >= 232 && g >= 232 && b >= 232;
        };

        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        const enqueue = (x: number, y: number) => {
          const p = y * w + x;
          if (visited[p]) return;
          if (!isNearWhite(p * 4)) return;
          visited[p] = 1;
          queue[tail++] = p;
        };

        for (let x = 0; x < w; x++) {
          enqueue(x, 0);
          enqueue(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          enqueue(0, y);
          enqueue(w - 1, y);
        }

        while (head < tail) {
          const p = queue[head++];
          const px = p % w;
          const py = (p - px) / w;
          const idx = p * 4;
          data[idx + 3] = 0;

          if (px > 0) enqueue(px - 1, py);
          if (px < w - 1) enqueue(px + 1, py);
          if (py > 0) enqueue(px, py - 1);
          if (py < h - 1) enqueue(px, py + 1);
        }

        // Soften 1px fringe bordering cleared background
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const p = y * w + x;
            if (visited[p]) continue;
            const hasClearedNeighbor =
              visited[p - 1] || visited[p + 1] || visited[p - w] || visited[p + w];
            if (hasClearedNeighbor) {
              const idx = p * 4;
              const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
              if (lum > 205) {
                data[idx + 3] = Math.round(data[idx + 3] * 0.45);
              }
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        const outUrl = canvas.toDataURL('image/png');
        transparentSpriteCache.set(src, outUrl);
        resolve(outUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

export function useTransparentSprites(sources: Record<string, string>): Record<string, string> {
  const [resolved, setResolved] = useState<Record<string, string>>(sources);

  useEffect(() => {
    let active = true;
    Promise.all(
      Object.entries(sources).map(async ([key, src]) => {
        const clean = await removeOuterWhiteBackground(src);
        return [key, clean] as const;
      })
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const [k, v] of entries) next[k] = v;
      setResolved(next);
    });
    return () => {
      active = false;
    };
  }, [sources]);

  return resolved;
}
