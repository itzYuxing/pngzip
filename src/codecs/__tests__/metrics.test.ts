import { describe, expect, it } from 'vitest';
import { buildDiffHeatmap, computeQualityMetrics, detectHasAlpha, isSharpGraphic } from '../metrics';

function makeSolid(w: number, h: number, rgba: [number, number, number, number]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rgba[0];
    data[i + 1] = rgba[1];
    data[i + 2] = rgba[2];
    data[i + 3] = rgba[3];
  }
  return { data, width: w, height: h };
}

function makePattern(w: number, h: number) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = (x * 7 + y * 3) & 255;
      data[i + 1] = (x * 3 + y * 11) & 255;
      data[i + 2] = ((x ^ y) * 5) & 255;
      data[i + 3] = 255;
    }
  }
  return { data, width: w, height: h };
}

describe('computeQualityMetrics', () => {
  it('returns SSIM 1.0 and PSNR Infinity for identical buffers', () => {
    const img = makePattern(64, 64);
    const copy = { data: new Uint8ClampedArray(img.data), width: 64, height: 64 };
    const m = computeQualityMetrics(img, copy);
    expect(m.ssim).toBe(1);
    expect(m.psnr).toBe(Infinity);
    expect(m.maxDelta).toBe(0);
    expect(m.changedRatio).toBe(0);
  });

  it('decreases SSIM monotonically as distortion increases', () => {
    const orig = makePattern(64, 64);
    const mild = { data: new Uint8ClampedArray(orig.data), width: 64, height: 64 };
    const heavy = { data: new Uint8ClampedArray(orig.data), width: 64, height: 64 };

    for (let i = 0; i < orig.data.length; i += 4) {
      mild.data[i] = Math.min(255, orig.data[i] + 2);
      heavy.data[i] = Math.min(255, orig.data[i] + 45);
      heavy.data[i + 1] = Math.max(0, orig.data[i + 1] - 40);
    }

    const mMild = computeQualityMetrics(orig, mild);
    const mHeavy = computeQualityMetrics(orig, heavy);
    expect(mMild.ssim).toBeGreaterThan(0.99);
    expect(mHeavy.ssim).toBeLessThan(mMild.ssim);
    expect(mHeavy.psnr).toBeLessThan(mMild.psnr);
  });

  it('produces a pure black heatmap for identical images', () => {
    const img = makePattern(32, 32);
    const heat = buildDiffHeatmap(img, img, 10);
    for (let i = 0; i < heat.length; i += 4) {
      expect(heat[i]).toBe(0);
      expect(heat[i + 1]).toBe(0);
      expect(heat[i + 2]).toBe(0);
      expect(heat[i + 3]).toBe(255);
    }
  });

  it('detects alpha channel and sharp flat graphics accurately', () => {
    const opaque = makeSolid(32, 32, [20, 40, 60, 255]);
    const translucent = makeSolid(32, 32, [20, 40, 60, 128]);
    expect(detectHasAlpha(opaque)).toBe(false);
    expect(detectHasAlpha(translucent)).toBe(true);
    expect(isSharpGraphic(opaque)).toBe(true);
  });
});
