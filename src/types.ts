export type CompressionMode = 'visually-lossless' | 'lossless' | 'max';

export type OutputFormat =
  | 'original'
  | 'auto'
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'avif'
  | 'jxl'
  | 'qoi'
  | 'gif'
  | 'tiff'
  | 'ico'
  | 'svg';

export type EffortLevel = 'fast' | 'balanced' | 'max';

export interface CompressionSettings {
  mode: CompressionMode;
  outputFormat: OutputFormat;
  targetSsim: number;
  chromaProtection: boolean;
  preserveMetadata: boolean;
  effort: EffortLevel;
  resizeEnabled: boolean;
  maxWidth: number;
  maxHeight: number;
}

export const DEFAULT_SETTINGS: CompressionSettings = {
  mode: 'visually-lossless',
  outputFormat: 'original',
  targetSsim: 0.992,
  chromaProtection: true,
  preserveMetadata: false,
  effort: 'balanced',
  resizeEnabled: false,
  maxWidth: 3840,
  maxHeight: 2160,
};

export interface ImageFormatInfo {
  format: string;
  mime: string;
  ext: string;
  animated: boolean;
  vector: boolean;
  lossySource: boolean;
}

export interface QualityMetrics {
  ssim: number;
  psnr: number;
  maxDelta: number;
  changedRatio: number;
}

export interface CompressionResult {
  blob: Blob;
  bytes: Uint8Array;
  format: string;
  mime: string;
  ext: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  encoderUsed: string;
  decoderUsed: string;
  metrics: QualityMetrics | null;
  keptOriginal: boolean;
  durationMs: number;
  note?: string;
}

export type QueueStatus = 'queued' | 'decoding' | 'compressing' | 'done' | 'error';

export interface QueueItem {
  id: string;
  file: File;
  name: string;
  originalSize: number;
  detectedFormat: ImageFormatInfo;
  status: QueueStatus;
  phaseText: string;
  progress: number;
  originalUrl: string | null;
  compressedUrl: string | null;
  result: CompressionResult | null;
  error: string | null;
  settingsSnapshot: string;
}
