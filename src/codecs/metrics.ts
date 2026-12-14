import type { QualityMetrics } from '../types';

export interface PixelSurface {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Computes windowed SSIM (luminance + chroma weighted), exact PSNR, max channel delta,
 * and changed pixel ratio between two equal-dimension RGBA surfaces.
 */
export function computeQualityMetrics(orig: PixelSurface, comp: PixelSurface): QualityMetrics {
  const { width, height } = orig;
  const a = orig.data;
  const b = comp.data;

  if (width !== comp.width || height !== comp.height || a.length !== b.length || width === 0 || height === 0) {
    return { ssim: 0, psnr: 0, maxDelta: 255, changedRatio: 1 };
  }

  const totalPixels = width * height;
  let mseSum = 0;
  let maxDelta = 0;
  let changedPixels = 0;

  for (let i = 0; i < a.length; i += 4) {
    // Fully transparent pixels in both images are visually identical regardless of hidden RGB
    if (a[i + 3] === 0 && b[i + 3] === 0) continue;

    const dr = Math.abs(a[i] - b[i]);
    const dg = Math.abs(a[i + 1] - b[i + 1]);
    const db = Math.abs(a[i + 2] - b[i + 2]);
    const da = Math.abs(a[i + 3] - b[i + 3]);

    if (dr | dg | db | da) {
      changedPixels++;
      const m = Math.max(dr, dg, db, da);
      if (m > maxDelta) maxDelta = m;
      mseSum += dr * dr + dg * dg + db * db + da * da;
    }
  }

  if (changedPixels === 0) {
    return { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 };
  }

  const mse = mseSum / (totalPixels * 4);
  const psnr = mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse);

  // Windowed 8x8 SSIM on luminance (Y) + chroma (Cb, Cr) with adaptive block stride for huge images
  const win = 8;
  const blockCountApprox = Math.floor(width / win) * Math.floor(height / win);
  const strideBlocks = blockCountApprox > 12000 ? Math.ceil(Math.sqrt(blockCountApprox / 12000)) : 1;
  const step = win * strideBlocks;

  const C1 = (0.01 * 255) ** 2;
  const C2 = (0.03 * 255) ** 2;

  let ssimTotal = 0;
  let windows = 0;

  for (let by = 0; by + win <= height; by += step) {
    for (let bx = 0; bx + win <= width; bx += step) {
      let sumYa = 0, sumYb = 0;
      let sumYa2 = 0, sumYb2 = 0, sumYaYb = 0;
      let sumCba = 0, sumCbb = 0, sumCba2 = 0, sumCbb2 = 0, sumCbaCbb = 0;
      let sumCra = 0, sumCrb = 0, sumCra2 = 0, sumCrb2 = 0, sumCraCrb = 0;

      for (let dy = 0; dy < win; dy++) {
        let idx = ((by + dy) * width + bx) * 4;
        for (let dx = 0; dx < win; dx++, idx += 4) {
          const ra = a[idx], ga = a[idx + 1], ba = a[idx + 2];
          const rb = b[idx], gb = b[idx + 1], bb = b[idx + 2];

          const ya = 0.299 * ra + 0.587 * ga + 0.114 * ba;
          const yb = 0.299 * rb + 0.587 * gb + 0.114 * bb;
          sumYa += ya; sumYb += yb;
          sumYa2 += ya * ya; sumYb2 += yb * yb; sumYaYb += ya * yb;

          const cba = 128 - 0.168736 * ra - 0.331264 * ga + 0.5 * ba;
          const cbb = 128 - 0.168736 * rb - 0.331264 * gb + 0.5 * bb;
          sumCba += cba; sumCbb += cbb;
          sumCba2 += cba * cba; sumCbb2 += cbb * cbb; sumCbaCbb += cba * cbb;

          const cra = 128 + 0.5 * ra - 0.418688 * ga - 0.081312 * ba;
          const crb = 128 + 0.5 * rb - 0.418688 * gb - 0.081312 * bb;
          sumCra += cra; sumCrb += crb;
          sumCra2 += cra * cra; sumCrb2 += crb * crb; sumCraCrb += cra * crb;
        }
      }

      const n = win * win;
      const ssimY = windowSsim(sumYa, sumYb, sumYa2, sumYb2, sumYaYb, n, C1, C2);
      const ssimCb = windowSsim(sumCba, sumCbb, sumCba2, sumCbb2, sumCbaCbb, n, C1, C2);
      const ssimCr = windowSsim(sumCra, sumCrb, sumCra2, sumCrb2, sumCraCrb, n, C1, C2);

      // Weight luminance heavily (0.8) and chroma (0.2) to catch chroma subsampling blur
      ssimTotal += 0.8 * ssimY + 0.1 * ssimCb + 0.1 * ssimCr;
      windows++;
    }
  }

  let ssim = windows > 0 ? ssimTotal / windows : 1 - mse / (255 * 255);
  ssim = Math.max(0, Math.min(1, ssim));

  return {
    ssim,
    psnr,
    maxDelta,
    changedRatio: changedPixels / totalPixels,
  };
}

function windowSsim(
  sumA: number,
  sumB: number,
  sumA2: number,
  sumB2: number,
  sumAB: number,
  n: number,
  c1: number,
  c2: number,
): number {
  const meanA = sumA / n;
  const meanB = sumB / n;
  const varA = Math.max(0, sumA2 / n - meanA * meanA);
  const varB = Math.max(0, sumB2 / n - meanB * meanB);
  const cov = sumAB / n - meanA * meanB;
  const num = (2 * meanA * meanB + c1) * (2 * cov + c2);
  const den = (meanA * meanA + meanB * meanB + c1) * (varA + varB + c2);
  return den === 0 ? 1 : num / den;
}

/**
 * Generates an amplified RGB difference heatmap for pixel-level inspection.
 * Identical pixels render pure black; tiny 1-3 level deltas render cool blue;
 * larger deltas shift to amber/red.
 */
export function buildDiffHeatmap(
  orig: PixelSurface,
  comp: PixelSurface,
  gain = 10,
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(new ArrayBuffer(orig.data.length));
  const a = orig.data;
  const b = comp.data;

  for (let i = 0; i < a.length; i += 4) {
    // Fully transparent pixels in both images are visually identical regardless of hidden RGB
    if (a[i + 3] === 0 && b[i + 3] === 0) continue;

    const dr = Math.abs(a[i] - b[i]);
    const dg = Math.abs(a[i + 1] - b[i + 1]);
    const db = Math.abs(a[i + 2] - b[i + 2]);
    const da = Math.abs(a[i + 3] - b[i + 3]);
    const d = Math.max(dr, dg, db, da);

    if (d === 0) {
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = 255;
    } else {
      const scaled = Math.min(255, d * gain);
      if (scaled < 85) {
        // Subtle difference: deep blue to cyan
        out[i] = 16;
        out[i + 1] = Math.round(scaled * 2.2);
        out[i + 2] = Math.min(255, 110 + scaled);
      } else if (scaled < 170) {
        // Moderate difference: ochre/amber
        const t = (scaled - 85) / 85;
        out[i] = Math.round(180 + t * 75);
        out[i + 1] = Math.round(180 - t * 40);
        out[i + 2] = Math.round(60 - t * 40);
      } else {
        // High difference: crimson
        out[i] = 245;
        out[i + 1] = Math.round(80 * (1 - (scaled - 170) / 85));
        out[i + 2] = 48;
      }
      out[i + 3] = 255;
    }
  }
  return out;
}

/**
 * Heuristic to distinguish sharp graphics/UI screenshots/diagrams from continuous-tone photos.
 */
export function isSharpGraphic(img: PixelSurface): boolean {
  const { data, width, height } = img;
  const uniqueColors = new Set<number>();
  let flatPairs = 0;
  let sharpEdges = 0;
  let pairs = 0;

  const stepX = Math.max(1, Math.floor(width / 128));
  const stepY = Math.max(1, Math.floor(height / 128));

  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x + 1 < width; x += stepX) {
      const i = (y * width + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (uniqueColors.size <= 4096) {
        uniqueColors.add(((r >> 1) << 15) | ((g >> 1) << 8) | (b >> 1) | ((a >> 6) << 22));
      }
      const j = i + 4;
      const diff = Math.abs(r - data[j]) + Math.abs(g - data[j + 1]) + Math.abs(b - data[j + 2]);
      if (diff === 0) flatPairs++;
      else if (diff > 90) sharpEdges++;
      pairs++;
    }
  }

  if (pairs === 0) return false;
  const flatRatio = flatPairs / pairs;
  const edgeRatio = sharpEdges / pairs;
  return uniqueColors.size < 1800 || flatRatio > 0.45 || (flatRatio > 0.25 && edgeRatio > 0.04);
}

export function detectHasAlpha(img: PixelSurface): boolean {
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) {
    if (d[i] < 255) return true;
  }
  return false;
}
