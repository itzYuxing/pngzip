import UPNG from 'upng-js';
import type { CompressionSettings, QualityMetrics } from '../types';
import { decodeImageBytes } from './decoder';
import { wrapPngAsIco } from './icoEncoder';
import { stripJpegLossless } from './jpegLossless';
import { encodeWithMagick } from './magickLoader';
import { computeQualityMetrics, isSharpGraphic } from './metrics';

export interface EncodedCandidate {
  bytes: Uint8Array;
  format: string;
  mime: string;
  ext: string;
  encoderUsed: string;
  metrics: QualityMetrics;
  decodedPreview?: ImageData;
}

function getEffortParams(effort: CompressionSettings['effort']) {
  if (effort === 'fast') {
    return { oxiLevel: 2, webpMethod: 4, avifSpeed: 8, jxlEffort: 5, searchSteps: 2 };
  }
  if (effort === 'max') {
    return { oxiLevel: 6, webpMethod: 6, avifSpeed: 4, jxlEffort: 7, searchSteps: 4 };
  }
  return { oxiLevel: 4, webpMethod: 6, avifSpeed: 6, jxlEffort: 7, searchSteps: 3 };
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function verifyEncodedMetrics(
  orig: ImageData,
  encoded: Uint8Array,
  format: string,
  mime: string,
): Promise<{ metrics: QualityMetrics; decoded: ImageData }> {
  const dec = await decodeImageBytes(encoded, {
    format,
    mime,
    ext: format,
    animated: false,
    vector: false,
    lossySource: true,
  });
  const metrics = computeQualityMetrics(orig, dec.imageData);
  return { metrics, decoded: dec.imageData };
}

export async function encodePng(
  imageData: ImageData,
  settings: CompressionSettings,
): Promise<EncodedCandidate> {
  const { oxiLevel } = getEffortParams(settings.effort);
  const { optimise: optimisePng } = await import('@jsquash/oxipng');

  const losslessBuf = await optimisePng(imageData, {
    level: oxiLevel,
    interlace: false,
    optimiseAlpha: true,
  });
  let bestBytes = new Uint8Array(losslessBuf);
  let bestMetrics: QualityMetrics = { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 };
  let encoderUsed = `OxiPNG 无损 (L${oxiLevel})`;

  if (settings.mode !== 'lossless') {
    const target = settings.mode === 'max' ? Math.min(settings.targetSsim, 0.975) : settings.targetSsim;
    try {
      const rgbaCopy = imageData.data.buffer.slice(
        imageData.data.byteOffset,
        imageData.data.byteOffset + imageData.data.byteLength,
      );
      const quantRaw = new Uint8Array(UPNG.encode([rgbaCopy], imageData.width, imageData.height, 256));
      const quantOpt = new Uint8Array(
        await optimisePng(toArrayBuffer(quantRaw), {
          level: Math.min(oxiLevel, 4),
          interlace: false,
          optimiseAlpha: true,
        }),
      );

      if (quantOpt.byteLength < bestBytes.byteLength) {
        const verified = await verifyEncodedMetrics(imageData, quantOpt, 'png', 'image/png');
        if (verified.metrics.ssim >= target || settings.mode === 'max') {
          bestBytes = quantOpt;
          bestMetrics = verified.metrics;
          encoderUsed = '智能调色板 + OxiPNG';
        }
      }
    } catch {
      // Fall back to pure lossless OxiPNG if palette quantization fails
    }
  }

  return {
    bytes: bestBytes,
    format: 'png',
    mime: 'image/png',
    ext: 'png',
    encoderUsed,
    metrics: bestMetrics,
  };
}

export async function encodeJpeg(
  imageData: ImageData,
  settings: CompressionSettings,
  originalJpegBytes?: Uint8Array,
  wasResized = false,
): Promise<EncodedCandidate> {
  const { searchSteps } = getEffortParams(settings.effort);

  // Pure mathematically lossless JPEG metadata stripping when source is already JPEG
  if (settings.mode === 'lossless' && originalJpegBytes && !wasResized) {
    const stripped = stripJpegLossless(originalJpegBytes, {
      preserveMetadata: settings.preserveMetadata,
    });
    return {
      bytes: stripped,
      format: 'jpeg',
      mime: 'image/jpeg',
      ext: 'jpg',
      encoderUsed: 'JPEG 无损元数据剥离',
      metrics: { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 },
    };
  }

  const { encode: encodeMozJpeg } = await import('@jsquash/jpeg');
  const sharp = isSharpGraphic(imageData);
  const use444 = settings.mode === 'lossless' || (settings.chromaProtection && sharp);

  const encodeAtQ = async (quality: number): Promise<Uint8Array> => {
    const buf = await encodeMozJpeg(imageData, {
      quality,
      progressive: true,
      optimize_coding: true,
      trellis_multipass: true,
      trellis_opt_zero: true,
      trellis_opt_table: true,
      auto_subsample: false,
      chroma_subsample: use444 ? 1 : 2,
    });
    return new Uint8Array(buf);
  };

  if (settings.mode === 'lossless') {
    const bytes = await encodeAtQ(98);
    const { metrics } = await verifyEncodedMetrics(imageData, bytes, 'jpeg', 'image/jpeg');
    return {
      bytes,
      format: 'jpeg',
      mime: 'image/jpeg',
      ext: 'jpg',
      encoderUsed: 'MozJPEG Q98 (4:4:4)',
      metrics,
    };
  }

  const target = settings.mode === 'max' ? Math.min(settings.targetSsim, 0.975) : settings.targetSsim;
  let lo = settings.mode === 'max' ? 68 : 80;
  let hi = settings.mode === 'max' ? 88 : 96;

  let bestBytes: Uint8Array | null = null;
  let bestMetrics: QualityMetrics | null = null;
  let bestQ = hi;

  for (let step = 0; step < searchSteps; step++) {
    const mid = Math.round((lo + hi) / 2);
    const bytes = await encodeAtQ(mid);
    const { metrics } = await verifyEncodedMetrics(imageData, bytes, 'jpeg', 'image/jpeg');

    if (metrics.ssim >= target) {
      bestBytes = bytes;
      bestMetrics = metrics;
      bestQ = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
    if (lo > hi) break;
  }

  if (!bestBytes || !bestMetrics) {
    bestQ = settings.mode === 'max' ? 88 : 96;
    bestBytes = await encodeAtQ(bestQ);
    bestMetrics = (await verifyEncodedMetrics(imageData, bestBytes, 'jpeg', 'image/jpeg')).metrics;
  }

  // Compare with lossless-stripped original JPEG so we never inflate
  if (originalJpegBytes && !wasResized) {
    const stripped = stripJpegLossless(originalJpegBytes, {
      preserveMetadata: settings.preserveMetadata,
    });
    if (stripped.byteLength <= bestBytes.byteLength) {
      return {
        bytes: stripped,
        format: 'jpeg',
        mime: 'image/jpeg',
        ext: 'jpg',
        encoderUsed: 'JPEG 无损元数据剥离',
        metrics: { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 },
      };
    }
  }

  return {
    bytes: bestBytes,
    format: 'jpeg',
    mime: 'image/jpeg',
    ext: 'jpg',
    encoderUsed: `MozJPEG Q${bestQ}${use444 ? ' (4:4:4)' : ''}`,
    metrics: bestMetrics,
  };
}

export async function encodeWebp(
  imageData: ImageData,
  settings: CompressionSettings,
): Promise<EncodedCandidate> {
  const { webpMethod, searchSteps } = getEffortParams(settings.effort);
  const { encode: encodeLibWebp } = await import('@jsquash/webp');

  if (settings.mode === 'lossless') {
    const buf = await encodeLibWebp(imageData, {
      lossless: 1,
      quality: 100,
      method: webpMethod,
      exact: 0,
    });
    return {
      bytes: new Uint8Array(buf),
      format: 'webp',
      mime: 'image/webp',
      ext: 'webp',
      encoderUsed: 'libwebp 数学无损',
      metrics: { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 },
    };
  }

  const target = settings.mode === 'max' ? Math.min(settings.targetSsim, 0.975) : settings.targetSsim;
  const sharp = isSharpGraphic(imageData);

  let bestBytes: Uint8Array | null = null;
  let bestMetrics: QualityMetrics | null = null;
  let bestLabel = 'libwebp';

  // For sharp graphics in visually-lossless mode, test lossless & near-lossless WebP first
  if (sharp && settings.mode === 'visually-lossless') {
    const losslessBytes = new Uint8Array(
      await encodeLibWebp(imageData, { lossless: 1, quality: 100, method: webpMethod }),
    );
    bestBytes = losslessBytes;
    bestMetrics = { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 };
    bestLabel = 'libwebp 无损';

    const nearBytes = new Uint8Array(
      await encodeLibWebp(imageData, {
        lossless: 1,
        near_lossless: 72,
        quality: 100,
        method: webpMethod,
      }),
    );
    if (nearBytes.byteLength < bestBytes.byteLength) {
      const { metrics } = await verifyEncodedMetrics(imageData, nearBytes, 'webp', 'image/webp');
      if (metrics.ssim >= target) {
        bestBytes = nearBytes;
        bestMetrics = metrics;
        bestLabel = 'libwebp 近无损';
      }
    }
  }

  let lo = settings.mode === 'max' ? 70 : 84;
  let hi = settings.mode === 'max' ? 88 : 96;
  let lossyBestBytes: Uint8Array | null = null;
  let lossyBestMetrics: QualityMetrics | null = null;
  let lossyBestQ = hi;

  for (let step = 0; step < searchSteps; step++) {
    const mid = Math.round((lo + hi) / 2);
    const bytes = new Uint8Array(
      await encodeLibWebp(imageData, {
        lossless: 0,
        quality: mid,
        method: webpMethod,
        filter_sharpness: 0,
        alpha_compression: 1,
        alpha_quality: 100,
      }),
    );
    const { metrics } = await verifyEncodedMetrics(imageData, bytes, 'webp', 'image/webp');
    if (metrics.ssim >= target) {
      lossyBestBytes = bytes;
      lossyBestMetrics = metrics;
      lossyBestQ = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
    if (lo > hi) break;
  }

  if (!lossyBestBytes || !lossyBestMetrics) {
    lossyBestQ = settings.mode === 'max' ? 88 : 96;
    lossyBestBytes = new Uint8Array(
      await encodeLibWebp(imageData, {
        lossless: 0,
        quality: lossyBestQ,
        method: webpMethod,
        filter_sharpness: 0,
      }),
    );
    lossyBestMetrics = (
      await verifyEncodedMetrics(imageData, lossyBestBytes, 'webp', 'image/webp')
    ).metrics;
  }

  if (!bestBytes || !bestMetrics || lossyBestBytes.byteLength < bestBytes.byteLength) {
    bestBytes = lossyBestBytes;
    bestMetrics = lossyBestMetrics;
    bestLabel = `libwebp Q${lossyBestQ}`;
  }

  return {
    bytes: bestBytes,
    format: 'webp',
    mime: 'image/webp',
    ext: 'webp',
    encoderUsed: bestLabel,
    metrics: bestMetrics,
  };
}

export async function encodeAvif(
  imageData: ImageData,
  settings: CompressionSettings,
): Promise<EncodedCandidate> {
  const { avifSpeed, searchSteps } = getEffortParams(settings.effort);
  const { encode: encodeLibAvif } = await import('@jsquash/avif');

  if (settings.mode === 'lossless') {
    const buf = await encodeLibAvif(imageData, {
      lossless: true,
      subsample: 2,
      speed: avifSpeed,
    });
    return {
      bytes: new Uint8Array(buf),
      format: 'avif',
      mime: 'image/avif',
      ext: 'avif',
      encoderUsed: 'libavif 数学无损',
      metrics: { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 },
    };
  }

  const target = settings.mode === 'max' ? Math.min(settings.targetSsim, 0.975) : settings.targetSsim;
  const subsample = settings.chromaProtection ? 2 : 1; // 2 = 4:4:4, 1 = 4:2:0
  // Higher quality in @jsquash/avif = lower compression, range 0..100
  let lo = settings.mode === 'max' ? 58 : 74;
  let hi = settings.mode === 'max' ? 82 : 94;

  let bestBytes: Uint8Array | null = null;
  let bestMetrics: QualityMetrics | null = null;
  let bestQ = hi;

  for (let step = 0; step < searchSteps; step++) {
    const mid = Math.round((lo + hi) / 2);
    const bytes = new Uint8Array(
      await encodeLibAvif(imageData, {
        quality: mid,
        qualityAlpha: 96,
        subsample,
        speed: avifSpeed,
        sharpness: 0,
      }),
    );
    const { metrics } = await verifyEncodedMetrics(imageData, bytes, 'avif', 'image/avif');
    if (metrics.ssim >= target) {
      bestBytes = bytes;
      bestMetrics = metrics;
      bestQ = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
    if (lo > hi) break;
  }

  if (!bestBytes || !bestMetrics) {
    bestQ = settings.mode === 'max' ? 82 : 94;
    bestBytes = new Uint8Array(
      await encodeLibAvif(imageData, {
        quality: bestQ,
        qualityAlpha: 98,
        subsample,
        speed: avifSpeed,
        sharpness: 0,
      }),
    );
    bestMetrics = (await verifyEncodedMetrics(imageData, bestBytes, 'avif', 'image/avif')).metrics;
  }

  return {
    bytes: bestBytes,
    format: 'avif',
    mime: 'image/avif',
    ext: 'avif',
    encoderUsed: `libavif Q${bestQ}${subsample === 2 ? ' (4:4:4)' : ''}`,
    metrics: bestMetrics,
  };
}

export async function encodeJxl(
  imageData: ImageData,
  settings: CompressionSettings,
): Promise<EncodedCandidate> {
  const { jxlEffort } = getEffortParams(settings.effort);
  const { encode: encodeLibJxl } = await import('@jsquash/jxl');

  if (settings.mode === 'lossless') {
    const buf = await encodeLibJxl(imageData, {
      lossless: true,
      effort: jxlEffort,
    });
    return {
      bytes: new Uint8Array(buf),
      format: 'jxl',
      mime: 'image/jxl',
      ext: 'jxl',
      encoderUsed: 'libjxl 数学无损',
      metrics: { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 },
      decodedPreview: imageData,
    };
  }

  const quality = settings.mode === 'max' ? 80 : 94;
  const bytes = new Uint8Array(
    await encodeLibJxl(imageData, {
      quality,
      effort: jxlEffort,
      lossless: false,
    }),
  );
  const { metrics, decoded } = await verifyEncodedMetrics(imageData, bytes, 'jxl', 'image/jxl');
  if (settings.mode === 'visually-lossless' && metrics.ssim < settings.targetSsim) {
    const losslessBuf = await encodeLibJxl(imageData, {
      lossless: true,
      effort: jxlEffort,
    });
    return {
      bytes: new Uint8Array(losslessBuf),
      format: 'jxl',
      mime: 'image/jxl',
      ext: 'jxl',
      encoderUsed: 'libjxl 无损 (清晰度守卫回退)',
      metrics: { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 },
      decodedPreview: imageData,
    };
  }
  return {
    bytes,
    format: 'jxl',
    mime: 'image/jxl',
    ext: 'jxl',
    encoderUsed: `libjxl Q${quality}`,
    metrics,
    decodedPreview: decoded,
  };
}

export async function encodeQoi(imageData: ImageData): Promise<EncodedCandidate> {
  const { encode: encodeLibQoi } = await import('@jsquash/qoi');
  const buf = await encodeLibQoi(imageData);
  return {
    bytes: new Uint8Array(buf),
    format: 'qoi',
    mime: 'image/qoi',
    ext: 'qoi',
    encoderUsed: 'QOI 无损',
    metrics: { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 },
    decodedPreview: imageData,
  };
}

export async function encodeTiff(imageData: ImageData): Promise<EncodedCandidate> {
  const bytes = await encodeWithMagick(imageData, 'tiff');
  return {
    bytes,
    format: 'tiff',
    mime: 'image/tiff',
    ext: 'tiff',
    encoderUsed: 'TIFF Deflate 无损',
    metrics: { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 },
    decodedPreview: imageData,
  };
}

export async function encodeIco(
  imageData: ImageData,
  settings: CompressionSettings,
): Promise<EncodedCandidate> {
  let targetImg = imageData;
  if (imageData.width > 256 || imageData.height > 256) {
    const scale = Math.min(256 / imageData.width, 256 / imageData.height);
    const w = Math.max(1, Math.round(imageData.width * scale));
    const h = Math.max(1, Math.round(imageData.height * scale));
    const src = new OffscreenCanvas(imageData.width, imageData.height);
    src.getContext('2d')!.putImageData(imageData, 0, 0);
    const dst = new OffscreenCanvas(w, h);
    const ctx = dst.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, w, h);
    targetImg = ctx.getImageData(0, 0, w, h);
  }
  const pngCandidate = await encodePng(targetImg, { ...settings, mode: 'lossless' });
  const icoBytes = wrapPngAsIco(pngCandidate.bytes, targetImg.width, targetImg.height);
  return {
    bytes: icoBytes,
    format: 'ico',
    mime: 'image/x-icon',
    ext: 'ico',
    encoderUsed: 'PNG-in-ICO 无损',
    metrics: { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 },
    decodedPreview: targetImg,
  };
}

export async function encodeGifFromRgba(imageData: ImageData): Promise<EncodedCandidate> {
  const bytes = await encodeWithMagick(imageData, 'gif');
  const { metrics } = await verifyEncodedMetrics(imageData, bytes, 'gif', 'image/gif');
  return {
    bytes,
    format: 'gif',
    mime: 'image/gif',
    ext: 'gif',
    encoderUsed: 'ImageMagick GIF',
    metrics,
  };
}

export async function encodeSmartAuto(
  imageData: ImageData,
  hasAlpha: boolean,
  settings: CompressionSettings,
  originalBytes?: Uint8Array,
  originalFormat?: string,
  wasResized = false,
): Promise<EncodedCandidate> {
  const sharp = isSharpGraphic(imageData);
  const candidates: EncodedCandidate[] = [];

  if (sharp || hasAlpha) {
    candidates.push(await encodePng(imageData, settings));
    candidates.push(await encodeWebp(imageData, settings));
    if (settings.effort !== 'fast') {
      candidates.push(await encodeAvif(imageData, settings));
    }
  } else {
    candidates.push(
      await encodeJpeg(
        imageData,
        settings,
        originalFormat === 'jpeg' ? originalBytes : undefined,
        wasResized,
      ),
    );
    candidates.push(await encodeWebp(imageData, settings));
    if (settings.effort !== 'fast') {
      candidates.push(await encodeAvif(imageData, settings));
    }
  }

  candidates.sort((a, b) => a.bytes.byteLength - b.bytes.byteLength);
  const winner = candidates[0];
  return {
    ...winner,
    encoderUsed: `智能最优 (${winner.encoderUsed})`,
  };
}
