import { describe, expect, it } from 'vitest';
import { extractExifOrientationFromApp1, stripJpegLossless } from '../jpegLossless';

function buildExifApp1(orientation: number, extraPadding = 0): Uint8Array {
  const payload = new Uint8Array(32 + extraPadding);
  // "Exif\0\0"
  payload.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 0);
  // Little-endian TIFF header
  payload.set([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00], 6);
  // 1 IFD entry: tag 0x0112 (Orientation), type SHORT (3), count 1, value = orientation
  payload.set(
    [0x01, 0x00, 0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation & 0xff, 0x00, 0x00, 0x00],
    14,
  );
  const seg = new Uint8Array(4 + payload.length);
  seg[0] = 0xff;
  seg[1] = 0xe1;
  const len = payload.length + 2;
  seg[2] = (len >> 8) & 0xff;
  seg[3] = len & 0xff;
  seg.set(payload, 4);
  return seg;
}

function buildSegment(marker: number, payloadLen: number): Uint8Array {
  const seg = new Uint8Array(4 + payloadLen);
  seg[0] = 0xff;
  seg[1] = marker;
  const len = payloadLen + 2;
  seg[2] = (len >> 8) & 0xff;
  seg[3] = len & 0xff;
  seg.fill(0x41, 4);
  return seg;
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

describe('stripJpegLossless', () => {
  const soi = new Uint8Array([0xff, 0xd8]);
  const jfif = buildSegment(0xe0, 14);
  const sosAndData = new Uint8Array([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x12, 0x34, 0xff, 0xd9]);

  it('parses EXIF orientation from APP1 payload', () => {
    const app1 = buildExifApp1(6);
    expect(extractExifOrientationFromApp1(app1.subarray(4))).toBe(6);
  });

  it('strips APP1 (orientation 1), COM, and APP13 while keeping SOI, JFIF, and SOS scan bytes verbatim', () => {
    const app1 = buildExifApp1(1, 200);
    const com = buildSegment(0xfe, 64);
    const app13 = buildSegment(0xed, 128);
    const input = concatBytes(soi, jfif, app1, com, app13, sosAndData);

    const stripped = stripJpegLossless(input, { preserveMetadata: false });
    expect(stripped.length).toBeLessThan(input.length);
    expect(stripped[0]).toBe(0xff);
    expect(stripped[1]).toBe(0xd8);
    expect(stripped[stripped.length - 2]).toBe(0xff);
    expect(stripped[stripped.length - 1]).toBe(0xd9);
    // Exact expected length: SOI + JFIF + SOS..EOI
    expect(stripped.length).toBe(soi.length + jfif.length + sosAndData.length);
  });

  it('preserves APP1 when EXIF orientation is rotated (e.g. 6 = 90 deg CW)', () => {
    const app1Rotated = buildExifApp1(6, 64);
    const com = buildSegment(0xfe, 50);
    const input = concatBytes(soi, jfif, app1Rotated, com, sosAndData);

    const stripped = stripJpegLossless(input, { preserveMetadata: false });
    expect(stripped.length).toBe(soi.length + jfif.length + app1Rotated.length + sosAndData.length);
  });

  it('preserves all metadata segments when preserveMetadata is true', () => {
    const app1 = buildExifApp1(1, 64);
    const app2 = buildSegment(0xe2, 80);
    const input = concatBytes(soi, jfif, app1, app2, sosAndData);

    const kept = stripJpegLossless(input, { preserveMetadata: true });
    expect(kept.length).toBe(input.length);
  });
});
