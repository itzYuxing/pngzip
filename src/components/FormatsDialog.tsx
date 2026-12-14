import { useEffect, useRef } from 'react';

interface FormatsDialogProps {
  open: boolean;
  onClose: () => void;
}

const CODEC_ROWS = [
  {
    family: 'PNG / APNG',
    io: '输入 / 输出',
    engine: 'OxiPNG WASM + SSIM 守卫调色板',
    note: '无损模式剔除不可见透明像素与冗余块；视觉无损仅在 SSIM 达标时启用量化。',
  },
  {
    family: 'JPEG / JPG / JFIF',
    io: '输入 / 输出',
    engine: '无损段剥离器 + MozJPEG WASM',
    note: '无损模式不重编码 DCT 块，仅剥离冗余元数据并保留拍摄方向；视觉无损支持 4:4:4。',
  },
  {
    family: 'WebP',
    io: '输入 / 输出',
    engine: 'libwebp WASM',
    note: '支持数学无损 (lossless)、近无损 (near_lossless) 与 SSIM 守卫高画质编码。',
  },
  {
    family: 'AVIF',
    io: '输入 / 输出',
    engine: 'libavif / libaom WASM',
    note: '支持 4:4:4 色度保护与数学无损模式，在极低码率下保持文字和纹理清晰。',
  },
  {
    family: 'JPEG XL (JXL)',
    io: '输入 / 输出',
    engine: 'libjxl WASM',
    note: '支持数学无损与高质量感知编码。',
  },
  {
    family: 'GIF (含多帧动图)',
    io: '输入 / 输出',
    engine: 'Gifsicle WASM',
    note: '完整保留动画帧与延时，支持 -O3 无损帧差优化与轻度有损压缩。',
  },
  {
    family: 'SVG',
    io: '输入 / 输出',
    engine: 'SVGO Browser',
    note: '无损清理编辑器冗余注释与未引用定义，默认保留 viewBox 避免缩放失真。',
  },
  {
    family: 'HEIC / HEIF',
    io: '输入 (输出为 PNG/WebP/AVIF/JPEG 等)',
    engine: 'heic-to + ImageMagick WASM',
    note: '直接解码苹果设备照片并自动校正 EXIF 旋转方向。',
  },
  {
    family: 'TIFF / QOI / ICO / BMP',
    io: '输入 / 输出',
    engine: 'UTIF2 + QOI WASM + ImageMagick WASM',
    note: 'TIFF 支持无损 Deflate 压缩；ICO 封装现代 PNG 图标格式。',
  },
  {
    family: 'PSD, TGA, DDS, JP2, HDR, EXR, PPM, PCX, SGI, RAW (DNG 等)',
    io: '输入 (按需懒加载解码)',
    engine: 'ImageMagick 7 WASM',
    note: '仅在拖入专业或冷门格式时按需加载，不影响常规打开速度。',
  },
];

export function FormatsDialog({ open, onClose }: FormatsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="md-dialog"
      aria-labelledby="formats-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
    >
      <div className="md-dialog__head">
        <h2 id="formats-dialog-title" className="md-dialog__title">
          支持的格式与编码引擎
        </h2>
        <button
          type="button"
          className="md-icon-btn"
          aria-label="关闭窗口"
          onClick={onClose}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            close
          </span>
        </button>
      </div>
      <div className="md-dialog__body">
        <table className="format-table">
          <thead>
            <tr>
              <th>格式</th>
              <th>能力</th>
              <th>本地引擎与清晰度策略</th>
            </tr>
          </thead>
          <tbody>
            {CODEC_ROWS.map((row) => (
              <tr key={row.family}>
                <td>
                  <strong>{row.family}</strong>
                </td>
                <td>{row.io}</td>
                <td>
                  <div>{row.engine}</div>
                  <div className="panel-section__hint">{row.note}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </dialog>
  );
}
