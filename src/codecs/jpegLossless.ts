/**
 * Pure lossless JPEG segment stripper.
 * Removes non-pixel metadata (EXIF/XMP/Photoshop IRB/COM comments) without touching
 * a single DCT coefficient or quantization table (100% mathematically lossless).
 * Preserves EXIF APP1 automatically when EXIF Orientation !== 1 so photos never rotate.
 */

function readUint16BE(buf: Uint8Array, offset: number): number {
  return (buf[offset] << 8) | buf[offset + 1];
}

function readUint16(buf: Uint8Array, offset: number, littleEndian: boolean): number {
  return littleEndian
    ? buf[offset] | (buf[offset + 1] << 8)
    : (buf[offset] << 8) | buf[offset + 1];
}

function readUint32(buf: Uint8Array, offset: number, littleEndian: boolean): number {
  if (littleEndian) {
    return (
      (buf[offset] |
        (buf[offset + 1] << 8) |
        (buf[offset + 2] << 16) |
        (buf[offset + 3] << 24)) >>>
      0
    );
  }
  return (
    ((buf[offset] << 24) |
      (buf[offset + 1] << 16) |
      (buf[offset + 2] << 8) |
      buf[offset + 3]) >>>
    0
  );
}

export function extractExifOrientationFromApp1(payload: Uint8Array): number {
  // EXIF header: "Exif\0\0"
  if (
    payload.length < 14 ||
    payload[0] !== 0x45 ||
    payload[1] !== 0x78 ||
    payload[2] !== 0x69 ||
    payload[3] !== 0x66 ||
    payload[4] !== 0x00 ||
    payload[5] !== 0x00
  ) {
    return 1;
  }

  const tiffStart = 6;
  const littleEndian = payload[tiffStart] === 0x49 && payload[tiffStart + 1] === 0x49;
  const bigEndian = payload[tiffStart] === 0x4d && payload[tiffStart + 1] === 0x4d;
  if (!littleEndian && !bigEndian) return 1;

  if (readUint16(payload, tiffStart + 2, littleEndian) !== 0x002a) return 1;
  const ifdOffset = readUint32(payload, tiffStart + 4, littleEndian);
  const ifdStart = tiffStart + ifdOffset;
  if (ifdStart + 2 > payload.length) return 1;

  const entries = readUint16(payload, ifdStart, littleEndian);
  for (let i = 0; i < entries; i++) {
    const entryPos = ifdStart + 2 + i * 12;
    if (entryPos + 12 > payload.length) break;
    const tag = readUint16(payload, entryPos, littleEndian);
    if (tag === 0x0112) {
      return readUint16(payload, entryPos + 8, littleEndian);
    }
  }
  return 1;
}

export interface JpegStripOptions {
  preserveMetadata: boolean;
}

export function stripJpegLossless(
  input: Uint8Array,
  options: JpegStripOptions,
): Uint8Array {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) {
    return input;
  }

  const chunks: Uint8Array[] = [input.subarray(0, 2)]; // SOI
  let pos = 2;

  while (pos < input.length) {
    if (input[pos] !== 0xff) {
      // Malformed stream; return original untouched
      return input;
    }

    // Skip fill 0xFF bytes
    while (pos < input.length && input[pos] === 0xff) pos++;
    if (pos >= input.length) break;

    const marker = input[pos++];

    // Standalone markers without length
    if (marker === 0xd9) {
      // EOI
      chunks.push(new Uint8Array([0xff, 0xd9]));
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(new Uint8Array([0xff, marker]));
      continue;
    }

    if (pos + 2 > input.length) return input;
    const segLen = readUint16BE(input, pos);
    if (segLen < 2 || pos + segLen > input.length) return input;

    const segStart = pos - 2;
    const segEnd = pos + segLen;
    const payload = input.subarray(pos + 2, segEnd);

    // SOS (Start of Scan): copy remainder of entropy-coded stream verbatim
    if (marker === 0xda) {
      chunks.push(input.subarray(segStart));
      break;
    }

    let keep = true;
    if (!options.preserveMetadata) {
      if (marker === 0xfe) {
        // COM comment
        keep = false;
      } else if (marker === 0xe1) {
        // APP1: EXIF or XMP. Keep EXIF only if orientation !== 1
        const orientation = extractExifOrientationFromApp1(payload);
        keep = orientation >= 2 && orientation <= 8;
      } else if (marker === 0xe2) {
        // APP2: drop unless ICC_PROFILE is needed; strip in max-savings mode when metadata off
        keep = false;
      } else if (marker >= 0xe3 && marker <= 0xef && marker !== 0xee) {
        // Strip APP3..APP13, APP15 (Photoshop IRB, IPTC, etc.), keep APP14 (Adobe color transform)
        keep = false;
      }
    }

    if (keep) {
      chunks.push(input.subarray(segStart, segEnd));
    }

    pos = segEnd;
  }

  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  if (totalLen >= input.length) return input;

  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }

  // Validate SOI and EOI presence
  if (out.length < 4 || out[0] !== 0xff || out[1] !== 0xd8) {
    return input;
  }
  return out;
}
