import { useState } from 'react';
import type {
  CompressionMode,
  CompressionSettings,
  EffortLevel,
  OutputFormat,
} from '../types';

interface ControlPanelProps {
  settings: CompressionSettings;
  onChange: (next: CompressionSettings) => void;
  hasItems: boolean;
  hasStaleItems: boolean;
  hasSelectedItem: boolean;
  isBusy: boolean;
  onRecompressAll: () => void;
  onRecompressSelected: () => void;
}

const MODE_OPTIONS: Array<{ value: CompressionMode; label: string; desc: string }> = [
  {
    value: 'visually-lossless',
    label: '视觉无损',
    desc: '通过 SSIM 清晰度守卫在肉眼难以察觉差异的前提下最大化压缩体积，并优先保持 4:4:4 色度锐利度。',
  },
  {
    value: 'lossless',
    label: '数学无损',
    desc: '像素级 100% 一致 (SSIM 1.0000)。PNG 使用 OxiPNG，JPEG 仅剥离冗余元数据不重编码 DCT，动图 GIF 保留全部帧。',
  },
  {
    value: 'max',
    label: '极限压缩',
    desc: '放宽 SSIM 下限至 0.975 以获取更小体积，适合网页分发或大批量图床归档。',
  },
];

const FORMAT_OPTIONS: Array<{ value: OutputFormat; label: string }> = [
  { value: 'original', label: '保持原格式' },
  { value: 'auto', label: '智能最优' },
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'webp', label: 'WebP' },
  { value: 'avif', label: 'AVIF' },
  { value: 'jxl', label: 'JXL' },
  { value: 'qoi', label: 'QOI' },
  { value: 'gif', label: 'GIF' },
  { value: 'tiff', label: 'TIFF' },
  { value: 'ico', label: 'ICO' },
];

const EFFORT_OPTIONS: Array<{ value: EffortLevel; label: string }> = [
  { value: 'fast', label: '快速' },
  { value: 'balanced', label: '平衡' },
  { value: 'max', label: '极限' },
];

export function ControlPanel({
  settings,
  onChange,
  hasItems,
  hasStaleItems,
  hasSelectedItem,
  isBusy,
  onRecompressAll,
  onRecompressSelected,
}: ControlPanelProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const activeModeMeta = MODE_OPTIONS.find((m) => m.value === settings.mode)!;

  const setMode = (mode: CompressionMode) => {
    const nextTargetSsim =
      mode === 'lossless' ? 1.0 : mode === 'max' ? 0.975 : 0.992;
    onChange({
      ...settings,
      mode,
      targetSsim: nextTargetSsim,
    });
  };

  return (
    <aside className="supporting-pane" aria-label="压缩参数面板">
      <div className="panel-section">
        <span className="panel-section__label">压缩模式</span>
        <div className="md-segmented" role="group" aria-label="选择压缩模式">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className="md-segmented__item"
              aria-pressed={settings.mode === opt.value}
              onClick={() => setMode(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p className="panel-section__hint">{activeModeMeta.desc}</p>
      </div>

      <hr className="md-divider" />

      <div className="panel-section">
        <span className="panel-section__label">输出格式</span>
        <div className="md-chip-group" role="group" aria-label="选择输出格式">
          {FORMAT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className="md-chip"
              aria-pressed={settings.outputFormat === opt.value}
              onClick={() => onChange({ ...settings, outputFormat: opt.value })}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {settings.outputFormat === 'original' && (
          <p className="panel-section__hint">
            常见格式原样输出；PSD、HEIC、BMP、TGA、RAW 等非网页分发格式自动转为无损 PNG。
          </p>
        )}
        {settings.outputFormat === 'auto' && (
          <p className="panel-section__hint">
            自动对比 PNG、WebP、AVIF、JPEG 在当前 SSIM 下限内的体积，选取最小结果。
          </p>
        )}
      </div>

      {hasItems && hasStaleItems && (
        <div className="stale-banner" role="status">
          <span>参数已调整，可按当前设置重新压缩。</span>
          <div className="stale-banner__actions">
            <button
              type="button"
              className="md-btn md-btn--filled md-btn--compact"
              disabled={isBusy}
              onClick={onRecompressAll}
            >
              重压全部
            </button>
            {hasSelectedItem && (
              <button
                type="button"
                className="md-btn md-btn--outlined md-btn--compact"
                disabled={isBusy}
                onClick={onRecompressSelected}
              >
                仅重压当前图
              </button>
            )}
          </div>
        </div>
      )}

      <hr className="md-divider" />

      <div className="panel-section">
        <button
          type="button"
          className="advanced-toggle"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((v) => !v)}
        >
          <span>清晰度与进阶参数</span>
          <span className="material-symbols-outlined" aria-hidden="true">
            {advancedOpen ? 'expand_less' : 'expand_more'}
          </span>
        </button>

        {advancedOpen && (
          <div className="panel-section">
            <div className="md-slider-field">
              <div className="md-slider-field__head">
                <label htmlFor="ssim-slider" className="md-switch-row__title">
                  最低清晰度守卫 (SSIM)
                </label>
                <span className="tabular-num panel-section__label">
                  {settings.mode === 'lossless'
                    ? '1.000'
                    : settings.targetSsim.toFixed(3)}
                </span>
              </div>
              <input
                id="ssim-slider"
                type="range"
                className="md-slider"
                min={0.965}
                max={0.998}
                step={0.001}
                disabled={settings.mode === 'lossless'}
                value={settings.mode === 'lossless' ? 0.998 : settings.targetSsim}
                onChange={(e) =>
                  onChange({ ...settings, targetSsim: parseFloat(e.target.value) })
                }
              />
            </div>

            <div className="md-switch-row">
              <div className="md-switch-row__text">
                <span className="md-switch-row__title">4:4:4 色度锐利保护</span>
                <span className="md-switch-row__desc">
                  避免红蓝细文字与 UI 边缘出现色度模糊
                </span>
              </div>
              <button
                type="button"
                role="switch"
                className="md-switch"
                aria-label="4:4:4 色度锐利保护"
                aria-checked={settings.chromaProtection}
                disabled={settings.mode === 'lossless'}
                onClick={() =>
                  onChange({ ...settings, chromaProtection: !settings.chromaProtection })
                }
              >
                <span className="md-switch__thumb" />
              </button>
            </div>

            <div className="md-switch-row">
              <div className="md-switch-row__text">
                <span className="md-switch-row__title">保留元数据 (EXIF / ICC)</span>
                <span className="md-switch-row__desc">
                  关闭可额外去除拍摄参数与冗余头部块
                </span>
              </div>
              <button
                type="button"
                role="switch"
                className="md-switch"
                aria-label="保留元数据"
                aria-checked={settings.preserveMetadata}
                onClick={() =>
                  onChange({ ...settings, preserveMetadata: !settings.preserveMetadata })
                }
              >
                <span className="md-switch__thumb" />
              </button>
            </div>

            <div className="panel-section">
              <span className="md-switch-row__title">编码搜索强度</span>
              <div className="md-segmented md-segmented--dense" role="group" aria-label="编码搜索强度">
                {EFFORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className="md-segmented__item"
                    aria-pressed={settings.effort === opt.value}
                    onClick={() => onChange({ ...settings, effort: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="md-switch-row">
              <div className="md-switch-row__text">
                <span className="md-switch-row__title">限制最大尺寸</span>
                <span className="md-switch-row__desc">
                  默认关闭以 100% 保留原始像素尺寸
                </span>
              </div>
              <button
                type="button"
                role="switch"
                className="md-switch"
                aria-label="限制最大尺寸"
                aria-checked={settings.resizeEnabled}
                onClick={() =>
                  onChange({ ...settings, resizeEnabled: !settings.resizeEnabled })
                }
              >
                <span className="md-switch__thumb" />
              </button>
            </div>

            {settings.resizeEnabled && (
              <div className="resize-inputs">
                <label>
                  <span>最大宽度 (px)</span>
                  <input
                    type="number"
                    className="md-input tabular-num"
                    min={64}
                    max={16384}
                    value={settings.maxWidth}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        maxWidth: Math.max(64, Number(e.target.value) || 3840),
                      })
                    }
                  />
                </label>
                <label>
                  <span>最大高度 (px)</span>
                  <input
                    type="number"
                    className="md-input tabular-num"
                    min={64}
                    max={16384}
                    value={settings.maxHeight}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        maxHeight: Math.max(64, Number(e.target.value) || 2160),
                      })
                    }
                  />
                </label>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
