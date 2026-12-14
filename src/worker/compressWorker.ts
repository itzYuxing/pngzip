import type { CompressionSettings } from '../types';
import { runCompressionPipeline } from '../codecs/pipeline';

interface WorkerRequest {
  id: number;
  bytes: ArrayBuffer;
  filename: string;
  settings: CompressionSettings;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, bytes, filename, settings } = event.data;
  try {
    const input = new Uint8Array(bytes);
    const out = await runCompressionPipeline(input, filename, settings, (phase, progress) => {
      self.postMessage({ type: 'progress', id, phase, progress });
    });

    const outBuf = out.result.bytes.buffer.slice(
      out.result.bytes.byteOffset,
      out.result.bytes.byteOffset + out.result.bytes.byteLength,
    ) as ArrayBuffer;

    const transfers: Transferable[] = [outBuf];
    let origPreview: { buffer: ArrayBuffer; width: number; height: number } | undefined;
    let compPreview: { buffer: ArrayBuffer; width: number; height: number } | undefined;

    if (out.originalPreviewRgba) {
      const b = out.originalPreviewRgba.data.buffer.slice(
        out.originalPreviewRgba.data.byteOffset,
        out.originalPreviewRgba.data.byteOffset + out.originalPreviewRgba.data.byteLength,
      ) as ArrayBuffer;
      origPreview = {
        buffer: b,
        width: out.originalPreviewRgba.width,
        height: out.originalPreviewRgba.height,
      };
      transfers.push(b);
    }

    if (out.compressedPreviewRgba) {
      const b = out.compressedPreviewRgba.data.buffer.slice(
        out.compressedPreviewRgba.data.byteOffset,
        out.compressedPreviewRgba.data.byteOffset + out.compressedPreviewRgba.data.byteLength,
      ) as ArrayBuffer;
      compPreview = {
        buffer: b,
        width: out.compressedPreviewRgba.width,
        height: out.compressedPreviewRgba.height,
      };
      transfers.push(b);
    }

    self.postMessage(
      {
        type: 'done',
        id,
        result: {
          ...out.result,
          bytes: undefined,
          blob: undefined,
          bytesBuffer: outBuf,
        },
        origPreview,
        compPreview,
      },
      { transfer: transfers },
    );
  } catch (err) {
    self.postMessage({
      type: 'error',
      id,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
