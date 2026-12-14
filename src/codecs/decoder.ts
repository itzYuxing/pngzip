import type { ImageFormatInfo } from '../types';
import { decodeWithMagick } from './magickLoader';
import { detectHasAlpha } from './metrics';

export interface DecodedImage {
  imageData: ImageData;
  width: number;
  height: number;
  hasAlpha: boolean;
  decoderUsed: string;
}

async function decodeViaImageBitmap(bytes: Uint8Array, mime: string): Promise<ImageData> {
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: mime,
  });
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建 OffscreenCanvas 2D 上下文');
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export async function decodeImageBytes(
  bytes: Uint8Array,
  info: ImageFormatInfo,
): Promise<DecodedImage> {
  const fmt = info.format;

  // 1. Dedicated WASM decoders for formats browsers often lack natively
  if (fmt === 'jxl') {
    const { decode } = await import('@jsquash/jxl');
    const imageData = await decode(toArrayBuffer(bytes));
    return {
      imageData,
      width: imageData.width,
      height: imageData.height,
      hasAlpha: detectHasAlpha(imageData),
      decoderUsed: 'libjxl WASM',
    };
  }

  if (fmt === 'qoi') {
    const { decode } = await import('@jsquash/qoi');
    const imageData = await decode(toArrayBuffer(bytes));
    return {
      imageData,
      width: imageData.width,
      height: imageData.height,
      hasAlpha: detectHasAlpha(imageData),
      decoderUsed: 'QOI WASM',
    };
  }

  if (fmt === 'tiff') {
    try {
      const UTIF = (await import('utif2')).default;
      const buf = toArrayBuffer(bytes);
      const ifds = UTIF.decode(buf);
      if (ifds.length > 0) {
        UTIF.decodeImage(buf, ifds[0]);
        const rgba = UTIF.toRGBA8(ifds[0]);
        const width = ifds[0].width;
        const height = ifds[0].height;
        if (width > 0 && height > 0) {
          const imageData = new ImageData(new Uint8ClampedArray(rgba), width, height);
          return {
            imageData,
            width,
            height,
            hasAlpha: detectHasAlpha(imageData),
            decoderUsed: 'UTIF2',
          };
        }
      }
    } catch {
      // Fallback to ImageMagick WASM for CMYK / 16-bit / JPEG-in-TIFF
    }
  }

  // 2. Fast native ImageBitmap path (handles EXIF orientation automatically)
  if (['png', 'jpeg', 'webp', 'avif', 'gif', 'bmp', 'ico'].includes(fmt)) {
    try {
      const imageData = await decodeViaImageBitmap(bytes, info.mime);
      return {
        imageData,
        width: imageData.width,
        height: imageData.height,
        hasAlpha: detectHasAlpha(imageData),
        decoderUsed: 'Browser ImageBitmap',
      };
    } catch {
      // Fall through to dedicated WASM decoder
    }
  }

  // 3. Dedicated jSquash WASM fallbacks
  if (fmt === 'png') {
    const { decode } = await import('@jsquash/png');
    const imageData = await decode(toArrayBuffer(bytes));
    return {
      imageData,
      width: imageData.width,
      height: imageData.height,
      hasAlpha: detectHasAlpha(imageData),
      decoderUsed: 'PNG WASM',
    };
  }
  if (fmt === 'jpeg') {
    const { decode } = await import('@jsquash/jpeg');
    const imageData = await decode(toArrayBuffer(bytes));
    return {
      imageData,
      width: imageData.width,
      height: imageData.height,
      hasAlpha: false,
      decoderUsed: 'MozJPEG WASM',
    };
  }
  if (fmt === 'webp') {
    const { decode } = await import('@jsquash/webp');
    const imageData = await decode(toArrayBuffer(bytes));
    return {
      imageData,
      width: imageData.width,
      height: imageData.height,
      hasAlpha: detectHasAlpha(imageData),
      decoderUsed: 'libwebp WASM',
    };
  }
  if (fmt === 'avif') {
    const { decode } = await import('@jsquash/avif');
    const imageData = await decode(toArrayBuffer(bytes));
    if (!imageData) throw new Error('AVIF 解码失败');
    return {
      imageData,
      width: imageData.width,
      height: imageData.height,
      hasAlpha: detectHasAlpha(imageData),
      decoderUsed: 'libavif WASM',
    };
  }

  // 4. Universal ImageMagick 7 WASM fallback (PSD, HEIC, TGA, DDS, JP2, HDR, EXR, PPM, PCX, RAW, etc.)
  const decoded = await decodeWithMagick(bytes);
  return {
    imageData: decoded.imageData,
    width: decoded.width,
    height: decoded.height,
    hasAlpha: detectHasAlpha(decoded.imageData),
    decoderUsed: 'ImageMagick 7 WASM',
  };
}

export function resizeImageDataIfNeeded(
  imageData: ImageData,
  maxWidth: number,
  maxHeight: number,
): ImageData {
  const { width, height } = imageData;
  if (width <= maxWidth && height <= maxHeight) return imageData;
  const ratio = Math.min(maxWidth / width, maxHeight / height);
  const nextW = Math.max(1, Math.round(width * ratio));
  const nextH = Math.max(1, Math.round(height * ratio));

  const srcCanvas = new OffscreenCanvas(width, height);
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.putImageData(imageData, 0, 0);

  const dstCanvas = new OffscreenCanvas(nextW, nextH);
  const dstCtx = dstCanvas.getContext('2d')!;
  dstCtx.imageSmoothingEnabled = true;
  dstCtx.imageSmoothingQuality = 'high';
  dstCtx.drawImage(srcCanvas, 0, 0, nextW, nextH);
  return dstCtx.getImageData(0, 0, nextW, nextH);
}
