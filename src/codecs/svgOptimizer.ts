import { optimize } from 'svgo/browser';

export function optimizeSvgBytes(input: Uint8Array): {
  bytes: Uint8Array;
  width: number;
  height: number;
} {
  const decoder = new TextDecoder('utf-8');
  const source = decoder.decode(input);

  const result = optimize(source, {
    multipass: true,
    floatPrecision: 3,
    plugins: ['preset-default'],
  });

  const outBytes = new TextEncoder().encode(result.data);
  const { width, height } = parseSvgDimensions(result.data);

  return {
    bytes: outBytes.byteLength < input.byteLength ? outBytes : input,
    width,
    height,
  };
}

export function parseSvgDimensions(svgText: string): { width: number; height: number } {
  const vbMatch = svgText.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (vbMatch) {
    return {
      width: Math.max(1, Math.round(parseFloat(vbMatch[1]))),
      height: Math.max(1, Math.round(parseFloat(vbMatch[2]))),
    };
  }
  const wMatch = svgText.match(/\bwidth=["']([\d.]+)/i);
  const hMatch = svgText.match(/\bheight=["']([\d.]+)/i);
  return {
    width: wMatch ? Math.max(1, Math.round(parseFloat(wMatch[1]))) : 512,
    height: hMatch ? Math.max(1, Math.round(parseFloat(hMatch[1]))) : 512,
  };
}
