import { useRef, useState } from 'react';

interface DropZoneProps {
  onFilesAdded: (files: File[]) => void;
  onLoadSamples: () => void;
  loadingSamples: boolean;
}

export function DropZone({ onFilesAdded, onLoadSamples, loadingSamples }: DropZoneProps) {
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const list = Array.from(e.dataTransfer.files);
    if (list.length > 0) {
      onFilesAdded(list);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    if (list.length > 0) {
      onFilesAdded(list);
    }
    e.target.value = '';
  };

  return (
    <section
      className={`dropzone ${dragging ? 'dropzone--active' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-label="图片上传区域"
    >
      <h1 className="dropzone__heading">拖入、粘贴或选择图片开始压缩</h1>
      <p className="dropzone__sub">
        全本地 WebAssembly 压缩，图片不上传服务器。默认视觉无损模式，保留原始分辨率与锐利细节。
      </p>

      <div className="dropzone__actions">
        <button
          type="button"
          className="md-btn md-btn--filled"
          onClick={() => fileInputRef.current?.click()}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            add_photo_alternate
          </span>
          <span>选择图片</span>
        </button>

        <button
          type="button"
          className="md-btn md-btn--outlined"
          onClick={() => folderInputRef.current?.click()}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            folder_open
          </span>
          <span>选择文件夹</span>
        </button>

        <button
          type="button"
          className="md-btn md-btn--text"
          disabled={loadingSamples}
          onClick={onLoadSamples}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            science
          </span>
          <span>{loadingSamples ? '生成样图中' : '加载测试样图'}</span>
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.heic,.heif,.jxl,.avif,.webp,.tif,.tiff,.bmp,.ico,.cur,.psd,.psb,.tga,.qoi,.dds,.jp2,.j2k,.hdr,.exr,.ppm,.pgm,.pbm,.pnm,.pcx,.sgi,.svg,.dng,.cr2,.nef,.arw"
        className="sr-only"
        onChange={handleFileChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="sr-only"
        onChange={handleFileChange}
      />

      <p className="dropzone__formats">
        支持输入：PNG, JPEG, WebP, AVIF, JPEG XL (JXL), GIF (含动图), SVG, HEIC/HEIF, TIFF, BMP, ICO, PSD, TGA, QOI, DDS, JP2, HDR, PPM, PCX 及常见 RAW。也可直接按 Ctrl+V 粘贴剪贴板图片。
      </p>
    </section>
  );
}
