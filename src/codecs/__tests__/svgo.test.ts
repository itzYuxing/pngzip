import { describe, expect, it } from 'vitest';
import { optimizeSvgBytes } from '../svgOptimizer';

describe('optimizeSvgBytes', () => {
  it('reduces redundant SVG markup while preserving viewBox', () => {
    const raw = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Editor comment to remove -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="200" height="100">
  <defs><linearGradient id="unused"><stop offset="0%" stop-color="#000"/></linearGradient></defs>
  <rect x="0.0000" y="0.0000" width="200.0000" height="100.0000" fill="#0B5CAD" />
</svg>`;
    const input = new TextEncoder().encode(raw);
    const res = optimizeSvgBytes(input);
    const outText = new TextDecoder().decode(res.bytes);

    expect(res.bytes.byteLength).toBeLessThan(input.byteLength);
    expect(outText).toContain('viewBox="0 0 200 100"');
    expect(outText).not.toContain('Editor comment');
    expect(res.width).toBe(200);
    expect(res.height).toBe(100);
  });
});
