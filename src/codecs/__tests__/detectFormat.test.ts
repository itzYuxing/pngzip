import { describe, expect, it } from 'vitest';
import { detectImageFormat } from '../detectFormat';

function bytesFromAscii(str: string): Uint8Array {
  return Uint8Array.from(str, (c) => c.charCodeAt(0));
}

describe('detectImageFormat', () => {
  it('detects PNG and APNG', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    expect(detectImageFormat(png, 'a.png')).toMatchObject({ format: 'png', animated: false });

    const apng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0, 0, 0, 0, 0x61, 0x63, 0x54, 0x4c, 0, 0, 0, 0,
    ]);
    expect(detectImageFormat(apng, 'a.png')).toMatchObject({ format: 'png', animated: true });
  });

  it('detects JPEG, WebP, AVIF, HEIC, JXL, QOI, TIFF, BMP, ICO, PSD, SVG', () => {
    expect(detectImageFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).format).toBe('jpeg');
    expect(detectImageFormat(bytesFromAscii('RIFF\x00\x00\x00\x00WEBP')).format).toBe('webp');
    expect(detectImageFormat(bytesFromAscii('\x00\x00\x00\x1cftypavif')).format).toBe('avif');
    expect(detectImageFormat(bytesFromAscii('\x00\x00\x00\x18ftypheic')).format).toBe('heic');
    expect(detectImageFormat(new Uint8Array([0xff, 0x0a, 0x00, 0x00])).format).toBe('jxl');
    expect(detectImageFormat(bytesFromAscii('qoif\x00\x00\x00\x10')).format).toBe('qoi');
    expect(detectImageFormat(new Uint8Array([0x49, 0x49, 0x2a, 0x00])).format).toBe('tiff');
    expect(detectImageFormat(new Uint8Array([0x42, 0x4d, 0x00, 0x00])).format).toBe('bmp');
    expect(detectImageFormat(new Uint8Array([0x00, 0x00, 0x01, 0x00])).format).toBe('ico');
    expect(detectImageFormat(bytesFromAscii('8BPS\x00\x01')).format).toBe('psd');
    expect(detectImageFormat(bytesFromAscii('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toMatchObject({
      format: 'svg',
      vector: true,
    });
  });

  it('detects GIF static vs animated', () => {
    const staticGif = new Uint8Array([
      0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0x00, 0, 0,
      0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 0, 0x3b,
    ]);
    expect(detectImageFormat(staticGif)).toMatchObject({ format: 'gif', animated: false });

    const animGif = new Uint8Array([
      0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0x00, 0, 0,
      0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 0,
      0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 0, 0x3b,
    ]);
    expect(detectImageFormat(animGif)).toMatchObject({ format: 'gif', animated: true });
  });
});
