/**
 * Generates local procedural high-detail sample images (PNG, JPEG with EXIF APP1, SVG)
 * so users can test compression and pixel clarity without external network assets.
 */

function injectDummyExifSegment(jpeg: Uint8Array): Uint8Array {
  if (jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return jpeg;
  // Build a valid APP1 Exif (Orientation = 1) + 18 KB padding thumbnail block to demonstrate metadata stripping
  const exifPayloadLen = 18 * 1024;
  const seg = new Uint8Array(4 + exifPayloadLen);
  seg[0] = 0xff;
  seg[1] = 0xe1; // APP1
  const lenField = exifPayloadLen + 2;
  seg[2] = (lenField >> 8) & 0xff;
  seg[3] = lenField & 0xff;
  // "Exif\0\0" + little-endian TIFF header + 1 IFD entry (Orientation = 1)
  seg.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 4);
  seg.set([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00], 10);
  seg.set([0x01, 0x00, 0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00], 18);

  const out = new Uint8Array(jpeg.length + seg.length);
  out.set(jpeg.subarray(0, 2), 0);
  out.set(seg, 2);
  out.set(jpeg.subarray(2), 2 + seg.length);
  return out;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('无法生成样图'))),
      mime,
      quality,
    );
  });
}

async function generateUiPngSample(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
  const ctx = canvas.getContext('2d')!;

  // Transparent outer margin + crisp proofing card
  ctx.clearRect(0, 0, 1280, 800);
  ctx.fillStyle = '#F7F8FA';
  ctx.beginPath();
  ctx.roundRect(32, 32, 1216, 736, 28);
  ctx.fill();

  // Color calibration swatches
  const swatches = [
    '#0B5CAD', '#1E70BF', '#3B8AD6', '#7A5900', '#B38518', '#D9A732',
    '#2E4057', '#4F637A', '#73879E', '#BA1A1A', '#2B6E46', '#16181A',
  ];
  swatches.forEach((color, idx) => {
    const col = idx % 6;
    const row = Math.floor(idx / 6);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(80 + col * 188, 120 + row * 124, 168, 100, 12);
    ctx.fill();
  });

  // Fine typographic & 1px resolution lines to test sharpness
  ctx.fillStyle = '#16181A';
  ctx.font = '600 28px sans-serif';
  ctx.fillText('PngZip Optical Clarity Chart 1280x800', 80, 88);

  ctx.font = '400 18px sans-serif';
  ctx.fillStyle = '#3A424E';
  ctx.fillText('锐利文字边缘与 1px 线条清晰度测试样图 (含透明通道)', 80, 412);

  // Resolution grating lines (1px, 2px, 3px spacing)
  for (let x = 80; x < 560; x += 4) {
    ctx.fillStyle = '#0B5CAD';
    ctx.fillRect(x, 444, 1, 120);
  }
  for (let x = 600; x < 1180; x += 6) {
    ctx.fillStyle = '#BA1A1A';
    ctx.fillRect(x, 444, 2, 120);
  }

  // Smooth alpha gradient bar
  const grad = ctx.createLinearGradient(80, 610, 1180, 610);
  grad.addColorStop(0, 'rgba(11, 92, 173, 1)');
  grad.addColorStop(0.5, 'rgba(122, 89, 0, 0.85)');
  grad.addColorStop(1, 'rgba(11, 92, 173, 0.05)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(80, 600, 1100, 96, 16);
  ctx.fill();

  const blob = await canvasToBlob(canvas, 'image/png');
  return new File([blob], 'clarity-chart-ui.png', { type: 'image/png' });
}

async function generatePhotoJpegSample(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1066;
  const ctx = canvas.getContext('2d')!;

  // Rich sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#102C54');
  sky.addColorStop(0.45, '#3E6F9E');
  sky.addColorStop(0.85, '#B7C7D8');
  sky.addColorStop(1, '#E6D6B8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1600, 1066);

  // Layered mountain silhouettes with atmospheric depth
  const layers = [
    { y: 540, amp: 140, freq: 0.0042, color: '#2F4D6E', phase: 0.5 },
    { y: 640, amp: 110, freq: 0.0061, color: '#243C57', phase: 1.9 },
    { y: 740, amp: 85, freq: 0.0092, color: '#1B2E42', phase: 3.1 },
    { y: 840, amp: 52, freq: 0.013, color: '#14212E', phase: 4.4 },
  ];
  for (const layer of layers) {
    ctx.beginPath();
    ctx.moveTo(0, 1066);
    for (let x = 0; x <= 1600; x += 8) {
      const ridge =
        Math.sin(x * layer.freq + layer.phase) * layer.amp +
        Math.sin(x * layer.freq * 2.7 + layer.phase * 2) * (layer.amp * 0.32) +
        Math.cos(x * layer.freq * 6.3) * (layer.amp * 0.1);
      ctx.lineTo(x, layer.y - ridge);
    }
    ctx.lineTo(1600, 1066);
    ctx.closePath();
    ctx.fillStyle = layer.color;
    ctx.fill();
  }

  // Crisp light reflections & fine grain texture
  ctx.fillStyle = 'rgba(255, 240, 200, 0.85)';
  ctx.beginPath();
  ctx.arc(1240, 230, 56, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 420; i++) {
    const x = (i * 197) % 1600;
    const y = 780 + ((i * 89) % 270);
    const w = 14 + (i % 48);
    ctx.fillStyle = `rgba(230, 214, 184, ${0.06 + (i % 5) * 0.025})`;
    ctx.fillRect(x, y, w, 2);
  }

  const rawBlob = await canvasToBlob(canvas, 'image/jpeg', 0.96);
  const rawBytes = new Uint8Array(await rawBlob.arrayBuffer());
  const withExif = injectDummyExifSegment(rawBytes);
  return new File([withExif.buffer as ArrayBuffer], 'alpine-dusk-photo.jpg', {
    type: 'image/jpeg',
  });
}

function generateSvgSample(): File {
  const circles: string[] = [];
  for (let r = 40; r <= 320; r += 28) {
    circles.push(
      `    <!-- Concentric calibration ring radius ${r} -->\n` +
        `    <circle cx="400.0000" cy="300.0000" r="${r}.0000" fill="none" stroke="#0B5CAD" stroke-width="1.5000" opacity="0.7500" />`,
    );
  }
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: Sample Optical Vector Calibration Sheet v1.0 -->
<!-- Redundant editor metadata and comments for lossless SVGO demonstration -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <linearGradient id="unused-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0B5CAD" />
      <stop offset="100%" stop-color="#7A5900" />
    </linearGradient>
  </defs>
  <rect x="0.0000" y="0.0000" width="800.0000" height="600.0000" fill="#F8F9FA" />
  <g id="calibration-rings">
${circles.join('\n')}
  </g>
  <g id="crosshair" stroke="#7A5900" stroke-width="2.0000">
    <line x1="40.0000" y1="300.0000" x2="760.0000" y2="300.0000" />
    <line x1="400.0000" y1="20.0000" x2="400.0000" y2="580.0000" />
  </g>
  <rect x="340.0000" y="240.0000" width="120.0000" height="120.0000" rx="12.0000" fill="none" stroke="#16181A" stroke-width="2.5000" />
</svg>`;
  return new File([svg], 'optical-target.svg', { type: 'image/svg+xml' });
}

export async function createSampleFiles(): Promise<File[]> {
  const [png, jpg] = await Promise.all([generateUiPngSample(), generatePhotoJpegSample()]);
  const svg = generateSvgSample();
  return [png, jpg, svg];
}
