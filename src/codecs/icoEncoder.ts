/**
 * Wraps a PNG-encoded buffer (up to 256x256) into a valid modern PNG-in-ICO container.
 */
export function wrapPngAsIco(pngBytes: Uint8Array, width: number, height: number): Uint8Array {
  const headerSize = 6;
  const entrySize = 16;
  const total = headerSize + entrySize + pngBytes.length;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);

  // ICONDIR
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type = ICO
  view.setUint16(4, 1, true); // count = 1

  // ICONDIRENTRY
  out[6] = width >= 256 ? 0 : width;
  out[7] = height >= 256 ? 0 : height;
  out[8] = 0; // palette count
  out[9] = 0; // reserved
  view.setUint16(10, 1, true); // color planes
  view.setUint16(12, 32, true); // bits per pixel
  view.setUint32(14, pngBytes.length, true); // image data size
  view.setUint32(18, headerSize + entrySize, true); // image data offset

  out.set(pngBytes, headerSize + entrySize);
  return out;
}
