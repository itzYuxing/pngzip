export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatSavingsPercent(original: number, compressed: number): string {
  if (original <= 0) return '0%';
  const diff = original - compressed;
  const pct = (diff / original) * 100;
  if (Math.abs(pct) < 0.05) return '0%';
  return pct > 0 ? `-${pct.toFixed(1)}%` : `+${Math.abs(pct).toFixed(1)}%`;
}

export function formatSsim(ssim: number): string {
  if (ssim >= 0.99995) return '1.0000';
  return ssim.toFixed(4);
}

export function formatPsnr(psnr: number): string {
  if (!Number.isFinite(psnr)) return '无损 ∞';
  return `${psnr.toFixed(1)} dB`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function buildOutputFilename(originalName: string, newExt: string): string {
  const dot = originalName.lastIndexOf('.');
  const base = dot > 0 ? originalName.slice(0, dot) : originalName;
  return `${base}.${newExt}`;
}
