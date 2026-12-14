import { useEffect, useRef, useState } from 'react';
import { buildDiffHeatmap } from '../codecs/metrics';
import type { QueueItem } from '../types';
import {
  formatBytes,
  formatDuration,
  formatPsnr,
  formatSavingsPercent,
  formatSsim,
} from '../utils/formatters';

interface ImageInspectorProps {
  item: QueueItem;
  onDownload: (item: QueueItem) => void;
}

type ViewMode = 'split' | 'compressed' | 'diff';
type ZoomLevel = 'fit' | 1 | 2 | 4;

async function loadImagePixels(url: string): Promise<ImageData> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  const w = img.naturalWidth || 1;
  const h = img.naturalHeight || 1;
  // Cap diff canvas at 1920px on longest side for snappy rendering
  const scale = Math.min(1, 1920 / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, cw, ch);
  return ctx.getImageData(0, 0, cw, ch);
}

export function ImageInspector({ item, onDownload }: ImageInspectorProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [zoom, setZoom] = useState<ZoomLevel>('fit');
  const [splitPct, setSplitPct] = useState(50);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const [diffUrl, setDiffUrl] = useState<string | null>(null);
  const [diffLoading, setDiffLoading] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragModeRef = useRef<'none' | 'curtain' | 'pan'>('none');
  const panStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });

  const result = item.result;

  // Reset pan when item or zoom changes
  useEffect(() => {
    setPan({ x: 0, y: 0 });
  }, [item.id, zoom]);

  // Compute amplified pixel difference heatmap on demand
  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;

    if (viewMode !== 'diff' || !item.originalUrl || !item.compressedUrl) {
      setDiffUrl(null);
      return;
    }

    setDiffLoading(true);
    Promise.all([
      loadImagePixels(item.originalUrl),
      loadImagePixels(item.compressedUrl),
    ])
      .then(([origPx, compPx]) => {
        if (cancelled) return;
        const w = Math.min(origPx.width, compPx.width);
        const h = Math.min(origPx.height, compPx.height);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        if (origPx.width === compPx.width && origPx.height === compPx.height) {
          const heat = buildDiffHeatmap(origPx, compPx, 10);
          ctx.putImageData(new ImageData(heat, w, h), 0, 0);
        } else {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
        }
        canvas.toBlob((blob) => {
          if (cancelled || !blob) return;
          createdUrl = URL.createObjectURL(blob);
          setDiffUrl(createdUrl);
          setDiffLoading(false);
        }, 'image/png');
      })
      .catch(() => {
        if (!cancelled) {
          setDiffUrl(null);
          setDiffLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [viewMode, item.originalUrl, item.compressedUrl]);

  const updateSplitFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplitPct(Math.max(2, Math.min(98, pct)));
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (zoom !== 'fit') {
      dragModeRef.current = 'pan';
      setPanning(true);
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } else if (viewMode === 'split') {
      dragModeRef.current = 'curtain';
      updateSplitFromClientX(e.clientX);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const handleCurtainPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    dragModeRef.current = 'curtain';
    updateSplitFromClientX(e.clientX);
    stageRef.current?.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragModeRef.current === 'curtain') {
      updateSplitFromClientX(e.clientX);
    } else if (dragModeRef.current === 'pan') {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan({ x: panStartRef.current.origX + dx, y: panStartRef.current.origY + dy });
    }
  };

  const handlePointerUp = () => {
    dragModeRef.current = 'none';
    setPanning(false);
  };

  const mediaStyle: React.CSSProperties =
    zoom === 'fit'
      ? { transform: 'none' }
      : {
          maxWidth: 'none',
          maxHeight: 'none',
          width: result ? `${result.width * zoom}px` : undefined,
          height: result ? `${result.height * zoom}px` : undefined,
          transform: `translate(${pan.x}px, ${pan.y}px)`,
        };

  const pixelatedClass = zoom === 2 || zoom === 4 ? 'inspector__media--pixelated' : '';

  return (
    <section className="inspector" aria-label="清晰度对比预览">
      <div className="inspector__toolbar">
        <div className="inspector__controls">
          <div className="md-segmented md-segmented--dense" role="group" aria-label="预览模式">
            <button
              type="button"
              className="md-segmented__item"
              aria-pressed={viewMode === 'split'}
              onClick={() => setViewMode('split')}
            >
              左右对比
            </button>
            <button
              type="button"
              className="md-segmented__item"
              aria-pressed={viewMode === 'compressed'}
              onClick={() => setViewMode('compressed')}
            >
              压缩结果
            </button>
            <button
              type="button"
              className="md-segmented__item"
              aria-pressed={viewMode === 'diff'}
              onClick={() => setViewMode('diff')}
            >
              像素差异 ×10
            </button>
          </div>

          <div className="md-segmented md-segmented--dense" role="group" aria-label="缩放倍率">
            {(['fit', 1, 2, 4] as ZoomLevel[]).map((z) => (
              <button
                key={String(z)}
                type="button"
                className="md-segmented__item tabular-num"
                aria-pressed={zoom === z}
                onClick={() => setZoom(z)}
              >
                {z === 'fit' ? '适配' : `${z * 100}%`}
              </button>
            ))}
          </div>
        </div>

        {result && (
          <button
            type="button"
            className="md-btn md-btn--tonal md-btn--compact"
            onClick={() => onDownload(item)}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              download
            </span>
            <span>下载当前图</span>
          </button>
        )}
      </div>

      <div
        ref={stageRef}
        className={`inspector__stage ${zoom !== 'fit' ? 'inspector__stage--pan' : ''} ${
          panning ? 'inspector__stage--panning' : ''
        }`}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {viewMode === 'split' && item.originalUrl && (item.compressedUrl || item.originalUrl) && (
          <>
            <span className="inspector__tag inspector__tag--left">原图</span>
            <span className="inspector__tag inspector__tag--right">压缩后</span>

            <div className="inspector__layer">
              <img
                src={item.compressedUrl || item.originalUrl}
                alt={`压缩后的 ${item.name}`}
                className={`inspector__media ${pixelatedClass}`}
                style={mediaStyle}
                draggable={false}
              />
            </div>

            <div
              className="inspector__layer"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              <img
                src={item.originalUrl}
                alt={`原始 ${item.name}`}
                className={`inspector__media ${pixelatedClass}`}
                style={mediaStyle}
                draggable={false}
              />
            </div>

            <div
              className="inspector__curtain-handle"
              style={{ left: `${splitPct}%` }}
              role="slider"
              tabIndex={0}
              aria-label="拖动对比原图与压缩图"
              aria-valuemin={2}
              aria-valuemax={98}
              aria-valuenow={Math.round(splitPct)}
              onPointerDown={handleCurtainPointerDown}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  setSplitPct((p) => Math.max(2, p - 3));
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  setSplitPct((p) => Math.min(98, p + 3));
                }
              }}
            >
              <div className="inspector__curtain-knob">
                <span className="material-symbols-outlined" aria-hidden="true">
                  compare_arrows
                </span>
              </div>
            </div>
          </>
        )}

        {viewMode === 'compressed' && (item.compressedUrl || item.originalUrl) && (
          <div className="inspector__layer">
            <img
              src={item.compressedUrl || item.originalUrl || ''}
              alt={`压缩后的 ${item.name}`}
              className={`inspector__media ${pixelatedClass}`}
              style={mediaStyle}
              draggable={false}
            />
          </div>
        )}

        {viewMode === 'diff' && (
          <>
            <span className="inspector__tag inspector__tag--left">
              {diffLoading ? '计算差异中' : '纯黑表示像素零差异，蓝到红表示差异增大'}
            </span>
            {diffUrl && (
              <div className="inspector__layer">
                <img
                  src={diffUrl}
                  alt="像素差异热力图"
                  className={`inspector__media ${pixelatedClass}`}
                  style={mediaStyle}
                  draggable={false}
                />
              </div>
            )}
          </>
        )}
      </div>

      {result && (
        <div className="inspector__telemetry tabular-num">
          <div className="telemetry-stat">
            <span className="telemetry-stat__label">分辨率</span>
            <span className="telemetry-stat__value">
              {result.width} × {result.height}
            </span>
          </div>

          <div className="telemetry-stat">
            <span className="telemetry-stat__label">编码通道</span>
            <span className="telemetry-stat__value">{result.encoderUsed}</span>
          </div>

          <div className="telemetry-stat">
            <span className="telemetry-stat__label">体积变化</span>
            <span className="telemetry-stat__value">
              {formatBytes(item.originalSize)} 到 {formatBytes(result.bytes.byteLength)}
            </span>
          </div>

          <div className="telemetry-stat">
            <span className="telemetry-stat__label">压缩率</span>
            <span className="telemetry-stat__value telemetry-stat__value--accent">
              {result.keptOriginal
                ? '已是最优 (0%)'
                : formatSavingsPercent(item.originalSize, result.bytes.byteLength)}
            </span>
          </div>

          {result.metrics && (
            <>
              <div className="telemetry-stat">
                <span className="telemetry-stat__label">结构清晰度 (SSIM)</span>
                <span className="telemetry-stat__value">
                  {formatSsim(result.metrics.ssim)}
                </span>
              </div>
              <div className="telemetry-stat">
                <span className="telemetry-stat__label">峰值信噪比 (PSNR)</span>
                <span className="telemetry-stat__value">
                  {formatPsnr(result.metrics.psnr)}
                </span>
              </div>
            </>
          )}

          <div className="telemetry-stat">
            <span className="telemetry-stat__label">耗时</span>
            <span className="telemetry-stat__value">
              {formatDuration(result.durationMs)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
