import type { CompressionResult, CompressionSettings, ImageFormatInfo } from '../types';
import { decodeImageBytes, resizeImageDataIfNeeded } from './decoder';
import { detectImageFormat } from './detectFormat';
import {
  encodeAvif,
  encodeGifFromRgba,
  encodeIco,
  encodeJpeg,
  encodeJxl,
  encodePng,
  encodeQoi,
  encodeSmartAuto,
  encodeTiff,
  encodeWebp,
  type EncodedCandidate,
} from './encoders';
import { optimizeSvgBytes } from './svgOptimizer';

export interface PipelineOutput {
  result: CompressionResult;
  originalPreviewRgba?: { data: Uint8ClampedArray; width: number; height: number };
  compressedPreviewRgba?: { data: Uint8ClampedArray; width: number; height: number };
}

export type ProgressCallback = (phase: string, progress: number) => void;

const DIRECT_PRESERVABLE = new Set([
  'png',
  'jpeg',
  'webp',
  'avif',
  'jxl',
  'qoi',
  'gif',
  'tiff',
  'ico',
  'svg',
]);

function resolveTargetFormat(
  source: ImageFormatInfo,
  requested: CompressionSettings['outputFormat'],
): string {
  if (requested === 'auto') return 'auto';
  if (requested !== 'original') return requested;
  if (DIRECT_PRESERVABLE.has(source.format)) return source.format;
  // Uncompressed / design / camera formats default to lossless PNG when keeping original
  return 'png';
}

export async function runCompressionPipeline(
  inputBytes: Uint8Array,
  filename: string,
  settings: CompressionSettings,
  onProgress?: ProgressCallback,
): Promise<PipelineOutput> {
  const start = performance.now();
  const detected = detectImageFormat(inputBytes, filename);
  const target = resolveTargetFormat(detected, settings.outputFormat);

  // Fast lossless SVG vector path
  if (detected.format === 'svg' && (target === 'svg' || target === 'auto')) {
    onProgress?.('正在无损优化 SVG 矢量路径', 55);
    const opt = optimizeSvgBytes(inputBytes);
    const keptOriginal = opt.bytes.byteLength >= inputBytes.byteLength;
    const finalBytes = keptOriginal ? inputBytes : opt.bytes;
    return {
      result: {
        blob: new Blob([finalBytes.buffer.slice(finalBytes.byteOffset, finalBytes.byteOffset + finalBytes.byteLength) as ArrayBuffer], {
          type: 'image/svg+xml',
        }),
        bytes: finalBytes,
        format: 'svg',
        mime: 'image/svg+xml',
        ext: 'svg',
        width: opt.width,
        height: opt.height,
        originalWidth: opt.width,
        originalHeight: opt.height,
        encoderUsed: keptOriginal ? '原矢量已是最优' : 'SVGO 无损优化',
        decoderUsed: 'SVG 矢量解析',
        metrics: { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 },
        keptOriginal,
        durationMs: performance.now() - start,
      },
    };
  }

  onProgress?.(`正在解码 ${detected.format.toUpperCase()}`, 22);
  const decoded = await decodeImageBytes(inputBytes, detected);
  const origWidth = decoded.width;
  const origHeight = decoded.height;

  let workingImage = decoded.imageData;
  let wasResized = false;
  if (settings.resizeEnabled) {
    const resized = resizeImageDataIfNeeded(workingImage, settings.maxWidth, settings.maxHeight);
    wasResized = resized.width !== origWidth || resized.height !== origHeight;
    workingImage = resized;
  }

  onProgress?.(`正在执行 ${target.toUpperCase()} 清晰度守卫压缩`, 58);

  let candidate: EncodedCandidate;
  switch (target) {
    case 'auto':
      candidate = await encodeSmartAuto(
        workingImage,
        decoded.hasAlpha,
        settings,
        inputBytes,
        detected.format,
        wasResized,
      );
      break;
    case 'png':
      candidate = await encodePng(workingImage, settings);
      break;
    case 'jpeg':
      candidate = await encodeJpeg(
        workingImage,
        settings,
        detected.format === 'jpeg' ? inputBytes : undefined,
        wasResized,
      );
      break;
    case 'webp':
      candidate = await encodeWebp(workingImage, settings);
      break;
    case 'avif':
      candidate = await encodeAvif(workingImage, settings);
      break;
    case 'jxl':
      candidate = await encodeJxl(workingImage, settings);
      break;
    case 'qoi':
      candidate = await encodeQoi(workingImage);
      break;
    case 'tiff':
      candidate = await encodeTiff(workingImage);
      break;
    case 'ico':
      candidate = await encodeIco(workingImage, settings);
      break;
    case 'gif':
      candidate = await encodeGifFromRgba(workingImage);
      break;
    default:
      candidate = await encodePng(workingImage, settings);
      break;
  }

  onProgress?.('正在核验体积与清晰度指标', 92);

  // Never-inflate guarantee when keeping same format and original resolution
  const sameFormat = candidate.format === detected.format;
  const keptOriginal = sameFormat && !wasResized && candidate.bytes.byteLength >= inputBytes.byteLength;
  const finalBytes = keptOriginal ? inputBytes : candidate.bytes;
  const finalMetrics = keptOriginal
    ? { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 }
    : candidate.metrics;

  const needsOrigPreview = ![
    'png',
    'jpeg',
    'webp',
    'avif',
    'gif',
    'bmp',
    'ico',
    'svg',
  ].includes(detected.format);

  const output: PipelineOutput = {
    result: {
      blob: new Blob([finalBytes.buffer.slice(finalBytes.byteOffset, finalBytes.byteOffset + finalBytes.byteLength) as ArrayBuffer], {
        type: candidate.mime,
      }),
      bytes: finalBytes,
      format: candidate.format,
      mime: candidate.mime,
      ext: candidate.ext,
      width: workingImage.width,
      height: workingImage.height,
      originalWidth: origWidth,
      originalHeight: origHeight,
      encoderUsed: keptOriginal ? '原图已是最优' : candidate.encoderUsed,
      decoderUsed: decoded.decoderUsed,
      metrics: finalMetrics,
      keptOriginal,
      durationMs: performance.now() - start,
    },
  };

  if (needsOrigPreview) {
    output.originalPreviewRgba = {
      data: decoded.imageData.data,
      width: decoded.width,
      height: decoded.height,
    };
  }
  if (candidate.decodedPreview) {
    output.compressedPreviewRgba = {
      data: candidate.decodedPreview.data,
      width: candidate.decodedPreview.width,
      height: candidate.decodedPreview.height,
    };
  }

  return output;
}
