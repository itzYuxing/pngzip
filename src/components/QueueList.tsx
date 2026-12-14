import { useRef } from 'react';
import type { QueueItem } from '../types';
import {
  formatBytes,
  formatSavingsPercent,
  formatSsim,
} from '../utils/formatters';

interface QueueListProps {
  items: QueueItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddFiles: (files: File[]) => void;
  onDownloadOne: (item: QueueItem) => void;
  onDownloadZip: () => void;
  onRetryOne: (id: string) => void;
  onRemoveOne: (id: string) => void;
  onClearAll: () => void;
  zipBusy: boolean;
}

export function QueueList({
  items,
  selectedId,
  onSelect,
  onAddFiles,
  onDownloadOne,
  onDownloadZip,
  onRetryOne,
  onRemoveOne,
  onClearAll,
  zipBusy,
}: QueueListProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const doneItems = items.filter((i) => i.status === 'done' && i.result);
  const totalOrig = doneItems.reduce((acc, i) => acc + i.originalSize, 0);
  const totalComp = doneItems.reduce((acc, i) => acc + (i.result?.bytes.byteLength ?? i.originalSize), 0);
  const totalSaved = Math.max(0, totalOrig - totalComp);

  return (
    <section className="queue-panel" aria-label="图片压缩队列">
      <div className="queue-panel__head">
        <div className="queue-summary">
          <span className="queue-summary__title tabular-num">
            已处理 {doneItems.length} / {items.length} 张
          </span>
          {doneItems.length > 0 && (
            <>
              <span className="queue-summary__meta tabular-num">
                {formatBytes(totalOrig)} 到 {formatBytes(totalComp)}
              </span>
              {totalSaved > 0 && (
                <span className="queue-summary__saving tabular-num">
                  节省 {formatBytes(totalSaved)} ({formatSavingsPercent(totalOrig, totalComp)})
                </span>
              )}
            </>
          )}
        </div>

        <div className="queue-actions">
          <button
            type="button"
            className="md-btn md-btn--outlined md-btn--compact"
            onClick={() => inputRef.current?.click()}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              add
            </span>
            <span>添加图片</span>
          </button>

          <button
            type="button"
            className="md-btn md-btn--filled md-btn--compact"
            disabled={doneItems.length === 0 || zipBusy}
            onClick={onDownloadZip}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              folder_zip
            </span>
            <span>{zipBusy ? '打包中' : '打包下载 ZIP'}</span>
          </button>

          <button
            type="button"
            className="md-btn md-btn--danger md-btn--compact"
            onClick={onClearAll}
          >
            <span>清空</span>
          </button>

          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*,.heic,.heif,.jxl,.avif,.webp,.tif,.tiff,.bmp,.ico,.cur,.psd,.psb,.tga,.qoi,.dds,.jp2,.j2k,.hdr,.exr,.ppm,.pgm,.pbm,.pnm,.pcx,.sgi,.svg,.dng,.cr2,.nef,.arw"
            className="sr-only"
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              if (list.length > 0) onAddFiles(list);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      <ul className="queue-list">
        {items.map((item) => {
          const isSelected = item.id === selectedId;
          const isError = item.status === 'error';
          const isDone = item.status === 'done' && item.result;
          const previewSrc = item.compressedUrl || item.originalUrl;

          return (
            <li
              key={item.id}
              className={`queue-row ${isSelected ? 'queue-row--selected' : ''} ${isError ? 'queue-row--error' : ''}`}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item.id);
                }
              }}
              tabIndex={0}
              aria-current={isSelected ? 'true' : undefined}
            >
              <div className="queue-row__thumb">
                {previewSrc ? (
                  <img src={previewSrc} alt={item.name} loading="lazy" />
                ) : (
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {isError ? 'broken_image' : 'image'}
                  </span>
                )}
              </div>

              <div className="queue-row__info">
                <div className="queue-row__name" title={item.name}>
                  {item.name}
                </div>

                {isDone && item.result && (
                  <div className="queue-row__meta tabular-num">
                    <span>
                      {item.detectedFormat.format.toUpperCase()} 转 {item.result.format.toUpperCase()}
                    </span>
                    <span>
                      {formatBytes(item.originalSize)} 到 {formatBytes(item.result.bytes.byteLength)}
                    </span>
                    <span className="queue-row__delta">
                      {item.result.keptOriginal
                        ? '已是最优'
                        : formatSavingsPercent(item.originalSize, item.result.bytes.byteLength)}
                    </span>
                    {item.result.metrics && (
                      <span>SSIM {formatSsim(item.result.metrics.ssim)}</span>
                    )}
                  </div>
                )}

                {!isDone && !isError && (
                  <div className="queue-row__meta">
                    <span>{item.phaseText}</span>
                    <div className="md-progress" role="progressbar" aria-label={item.phaseText}>
                      <div
                        className={`md-progress__bar ${
                          item.progress <= 0 || item.progress >= 100
                            ? 'md-progress__bar--indeterminate'
                            : ''
                        }`}
                        style={
                          item.progress > 0 && item.progress < 100
                            ? { width: `${item.progress}%` }
                            : undefined
                        }
                      />
                    </div>
                  </div>
                )}

                {isError && (
                  <div className="queue-row__meta">
                    <span>{item.error || '无法解析此图片文件'}</span>
                  </div>
                )}
              </div>

              <div
                className="queue-row__ops"
                onClick={(e) => e.stopPropagation()}
              >
                {isError && (
                  <button
                    type="button"
                    className="md-btn md-btn--outlined md-btn--compact"
                    onClick={() => onRetryOne(item.id)}
                  >
                    重试
                  </button>
                )}
                {isDone && (
                  <button
                    type="button"
                    className="md-icon-btn"
                    aria-label={`下载 ${item.name}`}
                    title="下载压缩后的图片"
                    onClick={() => onDownloadOne(item)}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      download
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="md-icon-btn"
                  aria-label={`移除 ${item.name}`}
                  title="从队列移除"
                  onClick={() => onRemoveOne(item.id)}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    delete_outline
                  </span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
