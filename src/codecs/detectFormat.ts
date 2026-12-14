import type { ImageFormatInfo } from '../types';

const EXT_MAP: Record<string, ImageFormatInfo> = {
  png: { format: 'png', mime: 'image/png', ext: 'png', animated: false, vector: false, lossySource: false },
  apng: { format: 'png', mime: 'image/apng', ext: 'png', animated: true, vector: false, lossySource: false },
  jpg: { format: 'jpeg', mime: 'image/jpeg', ext: 'jpg', animated: false, vector: false, lossySource: true },
  jpeg: { format: 'jpeg', mime: 'image/jpeg', ext: 'jpg', animated: false, vector: false, lossySource: true },
  jpe: { format: 'jpeg', mime: 'image/jpeg', ext: 'jpg', animated: false, vector: false, lossySource: true },
  jfif: { format: 'jpeg', mime: 'image/jpeg', ext: 'jpg', animated: false, vector: false, lossySource: true },
  webp: { format: 'webp', mime: 'image/webp', ext: 'webp', animated: false, vector: false, lossySource: true },
  avif: { format: 'avif', mime: 'image/avif', ext: 'avif', animated: false, vector: false, lossySource: true },
  jxl: { format: 'jxl', mime: 'image/jxl', ext: 'jxl', animated: false, vector: false, lossySource: false },
  gif: { format: 'gif', mime: 'image/gif', ext: 'gif', animated: false, vector: false, lossySource: false },
  svg: { format: 'svg', mime: 'image/svg+xml', ext: 'svg', animated: false, vector: true, lossySource: false },
  svgz: { format: 'svg', mime: 'image/svg+xml', ext: 'svg', animated: false, vector: true, lossySource: false },
  heic: { format: 'heic', mime: 'image/heic', ext: 'heic', animated: false, vector: false, lossySource: true },
  heif: { format: 'heif', mime: 'image/heif', ext: 'heif', animated: false, vector: false, lossySource: true },
  tif: { format: 'tiff', mime: 'image/tiff', ext: 'tiff', animated: false, vector: false, lossySource: false },
  tiff: { format: 'tiff', mime: 'image/tiff', ext: 'tiff', animated: false, vector: false, lossySource: false },
  bmp: { format: 'bmp', mime: 'image/bmp', ext: 'bmp', animated: false, vector: false, lossySource: false },
  dib: { format: 'bmp', mime: 'image/bmp', ext: 'bmp', animated: false, vector: false, lossySource: false },
  ico: { format: 'ico', mime: 'image/x-icon', ext: 'ico', animated: false, vector: false, lossySource: false },
  cur: { format: 'ico', mime: 'image/x-icon', ext: 'ico', animated: false, vector: false, lossySource: false },
  qoi: { format: 'qoi', mime: 'image/qoi', ext: 'qoi', animated: false, vector: false, lossySource: false },
  psd: { format: 'psd', mime: 'image/vnd.adobe.photoshop', ext: 'psd', animated: false, vector: false, lossySource: false },
  psb: { format: 'psd', mime: 'image/vnd.adobe.photoshop', ext: 'psd', animated: false, vector: false, lossySource: false },
  tga: { format: 'tga', mime: 'image/x-tga', ext: 'tga', animated: false, vector: false, lossySource: false },
  dds: { format: 'dds', mime: 'image/vnd-ms.dds', ext: 'dds', animated: false, vector: false, lossySource: false },
  jp2: { format: 'jp2', mime: 'image/jp2', ext: 'jp2', animated: false, vector: false, lossySource: false },
  j2k: { format: 'jp2', mime: 'image/jp2', ext: 'jp2', animated: false, vector: false, lossySource: false },
  hdr: { format: 'hdr', mime: 'image/vnd.radiance', ext: 'hdr', animated: false, vector: false, lossySource: false },
  exr: { format: 'exr', mime: 'image/x-exr', ext: 'exr', animated: false, vector: false, lossySource: false },
  ppm: { format: 'ppm', mime: 'image/x-portable-pixmap', ext: 'ppm', animated: false, vector: false, lossySource: false },
  pgm: { format: 'ppm', mime: 'image/x-portable-graymap', ext: 'pgm', animated: false, vector: false, lossySource: false },
  pbm: { format: 'ppm', mime: 'image/x-portable-bitmap', ext: 'pbm', animated: false, vector: false, lossySource: false },
  pnm: { format: 'ppm', mime: 'image/x-portable-anymap', ext: 'pnm', animated: false, vector: false, lossySource: false },
  pcx: { format: 'pcx', mime: 'image/x-pcx', ext: 'pcx', animated: false, vector: false, lossySource: false },
  sgi: { format: 'sgi', mime: 'image/sgi', ext: 'sgi', animated: false, vector: false, lossySource: false },
  xbm: { format: 'xbm', mime: 'image/x-xbitmap', ext: 'xbm', animated: false, vector: false, lossySource: false },
  xpm: { format: 'xpm', mime: 'image/x-xpixmap', ext: 'xpm', animated: false, vector: false, lossySource: false },
  wbmp: { format: 'wbmp', mime: 'image/vnd.wap.wbmp', ext: 'wbmp', animated: false, vector: false, lossySource: false },
  dng: { format: 'raw', mime: 'image/x-adobe-dng', ext: 'dng', animated: false, vector: false, lossySource: false },
  cr2: { format: 'raw', mime: 'image/x-canon-cr2', ext: 'cr2', animated: false, vector: false, lossySource: false },
  nef: { format: 'raw', mime: 'image/x-nikon-nef', ext: 'nef', animated: false, vector: false, lossySource: false },
  arw: { format: 'raw', mime: 'image/x-sony-arw', ext: 'arw', animated: false, vector: false, lossySource: false },
  orf: { format: 'raw', mime: 'image/x-olympus-orf', ext: 'orf', animated: false, vector: false, lossySource: false },
  rw2: { format: 'raw', mime: 'image/x-panasonic-rw2', ext: 'rw2', animated: false, vector: false, lossySource: false },
  raf: { format: 'raw', mime: 'image/x-fuji-raf', ext: 'raf', animated: false, vector: false, lossySource: false },
};

function ascii(bytes: Uint8Array, start: number, len: number): string {
  let out = '';
  const end = Math.min(bytes.length, start + len);
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function hasPngAcTL(bytes: Uint8Array): boolean {
  let pos = 8;
  while (pos + 12 <= bytes.length) {
    const len =
      ((bytes[pos] << 24) |
        (bytes[pos + 1] << 16) |
        (bytes[pos + 2] << 8) |
        bytes[pos + 3]) >>>
      0;
    const type = ascii(bytes, pos + 4, 4);
    if (type === 'acTL') return true;
    if (type === 'IDAT' || type === 'IEND') return false;
    pos += 12 + len;
  }
  return false;
}

function isAnimatedGif(bytes: Uint8Array): boolean {
  let frames = 0;
  let i = 13;
  if (bytes.length < 14) return false;
  const packed = bytes[10];
  if (packed & 0x80) {
    const gctSize = 3 * (1 << ((packed & 0x07) + 1));
    i += gctSize;
  }
  const limit = Math.min(bytes.length, 262144);
  while (i < limit) {
    const b = bytes[i++];
    if (b === 0x2c) {
      frames++;
      if (frames >= 2) return true;
      if (i + 9 > bytes.length) break;
      const lct = bytes[i + 8];
      i += 9;
      if (lct & 0x80) {
        i += 3 * (1 << ((lct & 0x07) + 1));
      }
      i++; // LZW min code size
      while (i < bytes.length) {
        const subLen = bytes[i++];
        if (subLen === 0) break;
        i += subLen;
      }
    } else if (b === 0x21) {
      if (i >= bytes.length) break;
      i++; // label
      while (i < bytes.length) {
        const subLen = bytes[i++];
        if (subLen === 0) break;
        i += subLen;
      }
    } else if (b === 0x3b) {
      break;
    } else {
      break;
    }
  }
  return false;
}

function isAnimatedWebp(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, 4096);
  for (let i = 12; i + 4 <= limit; i++) {
    if (
      bytes[i] === 0x41 &&
      bytes[i + 1] === 0x4e &&
      bytes[i + 2] === 0x49 &&
      bytes[i + 3] === 0x4d
    ) {
      return true;
    }
  }
  return false;
}

export function detectImageFormat(bytes: Uint8Array, filename = ''): ImageFormatInfo {
  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : '';

  // PNG / APNG
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    const animated = hasPngAcTL(bytes);
    return {
      format: 'png',
      mime: animated ? 'image/apng' : 'image/png',
      ext: 'png',
      animated,
      vector: false,
      lossySource: false,
    };
  }

  // JPEG
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { format: 'jpeg', mime: 'image/jpeg', ext: 'jpg', animated: false, vector: false, lossySource: true };
  }

  // GIF87a / GIF89a
  if (bytes.length >= 6 && (ascii(bytes, 0, 6) === 'GIF87a' || ascii(bytes, 0, 6) === 'GIF89a')) {
    return {
      format: 'gif',
      mime: 'image/gif',
      ext: 'gif',
      animated: isAnimatedGif(bytes),
      vector: false,
      lossySource: false,
    };
  }

  // WebP
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    return {
      format: 'webp',
      mime: 'image/webp',
      ext: 'webp',
      animated: isAnimatedWebp(bytes),
      vector: false,
      lossySource: true,
    };
  }

  // JPEG XL (naked codestream or ISOBMFF container)
  if (
    (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0x0a) ||
    (bytes.length >= 12 &&
      bytes[0] === 0x00 &&
      bytes[1] === 0x00 &&
      bytes[2] === 0x00 &&
      bytes[3] === 0x0c &&
      ascii(bytes, 4, 8) === 'JXL \r\n\x87\n')
  ) {
    return { format: 'jxl', mime: 'image/jxl', ext: 'jxl', animated: false, vector: false, lossySource: false };
  }

  // ISOBMFF: AVIF / HEIC / HEIF
  if (bytes.length >= 12 && ascii(bytes, 4, 4) === 'ftyp') {
    const brand = ascii(bytes, 8, 4).toLowerCase();
    const compat = ascii(bytes, 12, Math.min(32, bytes.length - 12)).toLowerCase();
    if (brand === 'avif' || brand === 'avis' || compat.includes('avif')) {
      return {
        format: 'avif',
        mime: 'image/avif',
        ext: 'avif',
        animated: brand === 'avis',
        vector: false,
        lossySource: true,
      };
    }
    if (
      ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heif'].includes(brand) ||
      compat.includes('heic') ||
      compat.includes('heix')
    ) {
      return {
        format: 'heic',
        mime: 'image/heic',
        ext: 'heic',
        animated: brand === 'msf1',
        vector: false,
        lossySource: true,
      };
    }
  }

  // QOI
  if (bytes.length >= 4 && ascii(bytes, 0, 4) === 'qoif') {
    return { format: 'qoi', mime: 'image/qoi', ext: 'qoi', animated: false, vector: false, lossySource: false };
  }

  // BMP
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { format: 'bmp', mime: 'image/bmp', ext: 'bmp', animated: false, vector: false, lossySource: false };
  }

  // TIFF (II*\0 or MM\0* or BigTIFF II+\0)
  if (
    bytes.length >= 4 &&
    ((bytes[0] === 0x49 && bytes[1] === 0x49 && (bytes[2] === 0x2a || bytes[2] === 0x2b) && bytes[3] === 0x00) ||
      (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && (bytes[3] === 0x2a || bytes[3] === 0x2b)))
  ) {
    if (ext && ['dng', 'cr2', 'nef', 'arw', 'orf', 'rw2'].includes(ext)) {
      return { ...EXT_MAP[ext] };
    }
    return { format: 'tiff', mime: 'image/tiff', ext: 'tiff', animated: false, vector: false, lossySource: false };
  }

  // ICO / CUR
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    (bytes[2] === 0x01 || bytes[2] === 0x02) &&
    bytes[3] === 0x00
  ) {
    return { format: 'ico', mime: 'image/x-icon', ext: 'ico', animated: false, vector: false, lossySource: false };
  }

  // PSD / PSB
  if (bytes.length >= 4 && ascii(bytes, 0, 4) === '8BPS') {
    return { format: 'psd', mime: 'image/vnd.adobe.photoshop', ext: 'psd', animated: false, vector: false, lossySource: false };
  }

  // DDS
  if (bytes.length >= 4 && ascii(bytes, 0, 4) === 'DDS ') {
    return { format: 'dds', mime: 'image/vnd-ms.dds', ext: 'dds', animated: false, vector: false, lossySource: false };
  }

  // JPEG 2000
  if (
    (bytes.length >= 12 &&
      bytes[0] === 0x00 &&
      bytes[1] === 0x00 &&
      bytes[2] === 0x00 &&
      bytes[3] === 0x0c &&
      ascii(bytes, 4, 4) === 'jP  ') ||
    (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0x4f && bytes[2] === 0xff && bytes[3] === 0x51)
  ) {
    return { format: 'jp2', mime: 'image/jp2', ext: 'jp2', animated: false, vector: false, lossySource: false };
  }

  // Radiance HDR
  if (bytes.length >= 10 && (ascii(bytes, 0, 10) === '#?RADIANCE' || ascii(bytes, 0, 6) === '#?RGBE')) {
    return { format: 'hdr', mime: 'image/vnd.radiance', ext: 'hdr', animated: false, vector: false, lossySource: false };
  }

  // OpenEXR
  if (bytes.length >= 4 && bytes[0] === 0x76 && bytes[1] === 0x2f && bytes[2] === 0x31 && bytes[3] === 0x01) {
    return { format: 'exr', mime: 'image/x-exr', ext: 'exr', animated: false, vector: false, lossySource: false };
  }

  // Netpbm (P1..P6)
  if (
    bytes.length >= 3 &&
    bytes[0] === 0x50 &&
    bytes[1] >= 0x31 &&
    bytes[1] <= 0x36 &&
    (bytes[2] === 0x0a || bytes[2] === 0x0d || bytes[2] === 0x20 || bytes[2] === 0x09)
  ) {
    return { format: 'ppm', mime: 'image/x-portable-anymap', ext: ext || 'ppm', animated: false, vector: false, lossySource: false };
  }

  // SVG (UTF-8 XML sniff)
  if (bytes.length >= 4) {
    const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, Math.min(1024, bytes.length))).trimStart();
    if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg')) || (head.startsWith('<!--') && head.includes('<svg'))) {
      return { format: 'svg', mime: 'image/svg+xml', ext: 'svg', animated: false, vector: true, lossySource: false };
    }
  }

  if (ext && EXT_MAP[ext]) {
    return { ...EXT_MAP[ext] };
  }

  return {
    format: ext || 'unknown',
    mime: 'application/octet-stream',
    ext: ext || 'bin',
    animated: false,
    vector: false,
    lossySource: false,
  };
}
