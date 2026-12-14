import type { CompressionResult, CompressionSettings } from '../types';
import { detectImageFormat } from '../codecs/detectFormat';
import { parseSvgDimensions } from '../codecs/svgOptimizer';

export interface PoolJobOutput {
  result: CompressionResult;
  originalPreviewRgba?: { data: Uint8ClampedArray; width: number; height: number };
  compressedPreviewRgba?: { data: Uint8ClampedArray; width: number; height: number };
}

interface PendingJob {
  id: number;
  file: File;
  settings: CompressionSettings;
  onProgress?: (phase: string, progress: number) => void;
  resolve: (out: PoolJobOutput) => void;
  reject: (err: Error) => void;
}

async function tryCompressGifMainThread(
  file: File,
  settings: CompressionSettings,
  onProgress?: (phase: string, progress: number) => void,
): Promise<PoolJobOutput | null> {
  if (settings.outputFormat !== 'original' && settings.outputFormat !== 'gif') {
    return null;
  }
  if (settings.resizeEnabled) return null;

  const start = performance.now();
  onProgress?.('正在使用 Gifsicle 优化 GIF (保留全部动画帧)', 45);
  try {
    const gifsicleMod = await import('gifsicle-wasm-browser');
    const gifsicle = gifsicleMod.default || gifsicleMod;
    const lossyFlag =
      settings.mode === 'lossless'
        ? ''
        : settings.mode === 'max'
          ? ' --lossy=60'
          : ' --lossy=25';
    const outputs = await gifsicle.run({
      input: [{ file, name: 'input.gif' }],
      command: [`-O3 --no-comments --no-names${lossyFlag} input.gif -o /out/out.gif`],
    });
    const outFile = outputs?.[0];
    if (!outFile) return null;

    const origBytes = new Uint8Array(await file.arrayBuffer());
    const outBytes = new Uint8Array(await outFile.arrayBuffer());
    const keptOriginal = outBytes.byteLength >= origBytes.byteLength;
    const finalBytes = keptOriginal ? origBytes : outBytes;

    // Read GIF logical screen dimensions from header (bytes 6..9 little-endian)
    const width = origBytes[6] | (origBytes[7] << 8);
    const height = origBytes[8] | (origBytes[9] << 8);

    return {
      result: {
        blob: new Blob([finalBytes.buffer.slice(finalBytes.byteOffset, finalBytes.byteOffset + finalBytes.byteLength) as ArrayBuffer], {
          type: 'image/gif',
        }),
        bytes: finalBytes,
        format: 'gif',
        mime: 'image/gif',
        ext: 'gif',
        width,
        height,
        originalWidth: width,
        originalHeight: height,
        encoderUsed: keptOriginal
          ? '原 GIF 已是最优'
          : settings.mode === 'lossless'
            ? 'Gifsicle -O3 无损'
            : `Gifsicle -O3${lossyFlag}`,
        decoderUsed: 'Gifsicle WASM',
        metrics: settings.mode === 'lossless' || keptOriginal
          ? { ssim: 1, psnr: Infinity, maxDelta: 0, changedRatio: 0 }
          : null,
        keptOriginal,
        durationMs: performance.now() - start,
      },
    };
  } catch {
    return null;
  }
}

async function rasterizeSvgOnMainThread(file: File): Promise<File> {
  const text = await file.text();
  const dims = parseSvgDimensions(text);
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = Math.max(1, img.naturalWidth || dims.width);
    const h = Math.max(1, img.naturalHeight || dims.height);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);
    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) return file;
    return new File([pngBlob], file.name.replace(/\.svgz?$/i, '.png'), { type: 'image/png' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function tryPreDecodeHeic(file: File): Promise<File> {
  try {
    const { heicTo } = await import('heic-to');
    const pngBlob = await heicTo({
      blob: file,
      type: 'image/png',
    });
    return new File([pngBlob], file.name.replace(/\.(heic|heif)$/i, '.png'), {
      type: 'image/png',
    });
  } catch {
    // Fall back to ImageMagick WASM inside worker
    return file;
  }
}

class CompressionWorkerPool {
  private workers: Worker[] = [];
  private busy = new Map<Worker, PendingJob | null>();
  private queue: PendingJob[] = [];
  private nextId = 1;
  private maxWorkers = 2;

  private ensureWorkers() {
    if (this.workers.length > 0) return;
    const hw = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 2;
    this.maxWorkers = Math.max(1, Math.min(2, Math.floor(hw / 2)));

    for (let i = 0; i < this.maxWorkers; i++) {
      const worker = new Worker(new URL('./compressWorker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent) => {
        const msg = event.data;
        const job = this.busy.get(worker);
        if (!job || job.id !== msg.id) return;

        if (msg.type === 'progress') {
          job.onProgress?.(msg.phase, msg.progress);
          return;
        }

        this.busy.set(worker, null);

        if (msg.type === 'done') {
          const bytes = new Uint8Array(msg.result.bytesBuffer as ArrayBuffer);
          const blob = new Blob([msg.result.bytesBuffer as ArrayBuffer], {
            type: msg.result.mime,
          });
          const res: CompressionResult = {
            ...msg.result,
            bytes,
            blob,
          };
          const out: PoolJobOutput = { result: res };
          if (msg.origPreview) {
            out.originalPreviewRgba = {
              data: new Uint8ClampedArray(msg.origPreview.buffer as ArrayBuffer),
              width: msg.origPreview.width,
              height: msg.origPreview.height,
            };
          }
          if (msg.compPreview) {
            out.compressedPreviewRgba = {
              data: new Uint8ClampedArray(msg.compPreview.buffer as ArrayBuffer),
              width: msg.compPreview.width,
              height: msg.compPreview.height,
            };
          }
          job.resolve(out);
        } else {
          job.reject(new Error(msg.message || '压缩失败'));
        }

        this.pump();
      };

      worker.onerror = (err) => {
        const job = this.busy.get(worker);
        this.busy.set(worker, null);
        if (job) {
          job.reject(new Error(err.message || '压缩线程异常'));
        }
        this.pump();
      };

      this.workers.push(worker);
      this.busy.set(worker, null);
    }
  }

  private pump() {
    if (this.queue.length === 0) return;
    for (const worker of this.workers) {
      if (this.busy.get(worker) !== null) continue;
      const next = this.queue.shift();
      if (!next) break;
      this.busy.set(worker, next);
      next.file
        .arrayBuffer()
        .then((buf) => {
          worker.postMessage(
            {
              id: next.id,
              bytes: buf,
              filename: next.file.name,
              settings: next.settings,
            },
            [buf],
          );
        })
        .catch((err) => {
          this.busy.set(worker, null);
          next.reject(err instanceof Error ? err : new Error('读取文件失败'));
          this.pump();
        });
    }
  }

  async compress(
    file: File,
    settings: CompressionSettings,
    onProgress?: (phase: string, progress: number) => void,
  ): Promise<PoolJobOutput> {
    const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
    const detected = detectImageFormat(head, file.name);

    // Handle GIF (especially animated GIF) via Gifsicle on main thread when keeping GIF
    if (detected.format === 'gif') {
      const gifResult = await tryCompressGifMainThread(file, settings, onProgress);
      if (gifResult) return gifResult;
    }

    // Pre-decode HEIC/HEIF with heic-to (requires DOM/worker fallback)
    let workingFile = file;
    if (detected.format === 'heic' || detected.format === 'heif') {
      onProgress?.('正在解码 HEIC/HEIF 图像', 20);
      workingFile = await tryPreDecodeHeic(file);
    } else if (
      detected.format === 'svg' &&
      settings.outputFormat !== 'original' &&
      settings.outputFormat !== 'svg' &&
      settings.outputFormat !== 'auto'
    ) {
      onProgress?.('正在栅格化 SVG 矢量图', 20);
      workingFile = await rasterizeSvgOnMainThread(file);
    }

    this.ensureWorkers();
    return new Promise<PoolJobOutput>((resolve, reject) => {
      this.queue.push({
        id: this.nextId++,
        file: workingFile,
        settings,
        onProgress,
        resolve,
        reject,
      });
      this.pump();
    });
  }
}

export const compressionPool = new CompressionWorkerPool();
