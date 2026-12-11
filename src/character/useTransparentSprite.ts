import { useEffect, useState } from 'react';

const cleanSpriteCache = new Map<string, string>();

/**
 * Trims residual 1px near-white halo pixels bordering already-transparent alpha edges
 * while keeping Natsuki's face, collar, eyes, and teeth completely intact.
 */
async function polishTransparentEdges(src: string): Promise<string> {
  const cached = cleanSpriteCache.get(src);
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

        // Check if corners are already transparent
        const topLeftAlpha = data[3];
        if (topLeftAlpha === 0) {
          // Only soften 1px neutral near-white pixels touching alpha=0
          const alphaSnapshot = new Uint8Array(w * h);
          for (let p = 0; p < w * h; p++) {
            alphaSnapshot[p] = data[p * 4 + 3];
          }

          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const p = y * w + x;
              if (alphaSnapshot[p] === 0) continue;
              const touchesTransparent =
                alphaSnapshot[p - 1] === 0 ||
                alphaSnapshot[p + 1] === 0 ||
                alphaSnapshot[p - w] === 0 ||
                alphaSnapshot[p + w] === 0;
              if (!touchesTransparent) continue;

              const idx = p * 4;
              const r = data[idx];
              const g = data[idx + 1];
              const b = data[idx + 2];
              const minC = Math.min(r, g, b);
              const maxC = Math.max(r, g, b);
              if (minC >= 220 && maxC - minC <= 18) {
                data[idx + 3] = 0;
              }
            }
          }
          ctx.putImageData(imageData, 0, 0);
          const out = canvas.toDataURL('image/png');
          cleanSpriteCache.set(src, out);
          resolve(out);
          return;
        }

        resolve(src);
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
        const clean = await polishTransparentEdges(src);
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
