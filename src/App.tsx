import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { zipSync } from 'fflate';
import { detectImageFormat } from './codecs/detectFormat';
import { ControlPanel } from './components/ControlPanel';
import { DropZone } from './components/DropZone';
import { FormatsDialog } from './components/FormatsDialog';
import { ImageInspector } from './components/ImageInspector';
import { QueueList } from './components/QueueList';
import { Snackbar } from './components/Snackbar';
import { TopAppBar } from './components/TopAppBar';
import {
  DEFAULT_SEED,
  applyMd3Theme,
  extractSeedFromImage,
  type ContrastLevel,
  type ThemeMode,
} from './theme/md3Theme';
import {
  DEFAULT_SETTINGS,
  type CompressionSettings,
  type QueueItem,
} from './types';
import { buildOutputFilename, formatBytes } from './utils/formatters';
import { createSampleFiles } from './utils/sampleGenerator';
import { compressionPool } from './worker/pool';

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isBrowserDisplayableMime(mime: string): boolean {
  return [
    'image/png',
    'image/apng',
    'image/jpeg',
    'image/webp',
    'image/avif',
    'image/gif',
    'image/svg+xml',
    'image/bmp',
    'image/x-icon',
  ].includes(mime);
}

async function createPreviewUrlFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('无法生成预览图');
  return URL.createObjectURL(blob);
}

export function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [contrast, setContrast] = useState<ContrastLevel>('standard');
  const [dynamicColor, setDynamicColor] = useState(false);
  const [seedHex, setSeedHex] = useState(DEFAULT_SEED);
  const [formatsOpen, setFormatsOpen] = useState(false);
  const [settings, setSettings] = useState<CompressionSettings>(DEFAULT_SETTINGS);
  const [items, setItems] = useState<QueueItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [windowDragging, setWindowDragging] = useState(false);
  const [snackbar, setSnackbar] = useState<string | null>(null);

  const itemsRef = useRef<QueueItem[]>(items);
  itemsRef.current = items;
  const snackbarTimerRef = useRef<number | null>(null);

  const showSnackbar = useCallback((msg: string) => {
    setSnackbar(msg);
    if (snackbarTimerRef.current !== null) {
      window.clearTimeout(snackbarTimerRef.current);
    }
    snackbarTimerRef.current = window.setTimeout(() => {
      setSnackbar(null);
    }, 4200);
  }, []);

  // Apply MD3 color tokens whenever seed, mode, or contrast changes
  useEffect(() => {
    applyMd3Theme(dynamicColor ? seedHex : DEFAULT_SEED, themeMode, contrast);
  }, [dynamicColor, seedHex, themeMode, contrast]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) || items[0] || null,
    [items, selectedId],
  );

  // Extract MD3 dynamic seed from active image when dynamicColor is enabled
  useEffect(() => {
    if (!dynamicColor) {
      setSeedHex(DEFAULT_SEED);
      return;
    }
    const url = selectedItem?.compressedUrl || selectedItem?.originalUrl;
    if (!url) return;
    let cancelled = false;
    extractSeedFromImage(url)
      .then((hex) => {
        if (!cancelled) setSeedHex(hex);
      })
      .catch(() => {
        if (!cancelled) setSeedHex(DEFAULT_SEED);
      });
    return () => {
      cancelled = true;
    };
  }, [dynamicColor, selectedItem?.id, selectedItem?.compressedUrl, selectedItem?.originalUrl]);

  const settingsKey = useMemo(() => JSON.stringify(settings), [settings]);

  const runCompressionForItem = useCallback(
    async (itemId: string, file: File, activeSettings: CompressionSettings) => {
      const snapshot = JSON.stringify(activeSettings);

      setItems((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? {
                ...it,
                status: 'decoding',
                phaseText: '正在解析图像',
                progress: 18,
                error: null,
                settingsSnapshot: snapshot,
              }
            : it,
        ),
      );

      try {
        const jobResult = await compressionPool.compress(file, activeSettings, (phase, progress) => {
          setItems((prev) =>
            prev.map((it) =>
              it.id === itemId
                ? {
                    ...it,
                    status: progress < 40 ? 'decoding' : 'compressing',
                    phaseText: phase,
                    progress,
                  }
                : it,
            ),
          );
        });

        let nextOriginalUrl: string | null = null;
        if (jobResult.originalPreviewRgba) {
          nextOriginalUrl = await createPreviewUrlFromRgba(
            jobResult.originalPreviewRgba.data,
            jobResult.originalPreviewRgba.width,
            jobResult.originalPreviewRgba.height,
          );
        }

        let nextCompressedUrl: string;
        if (isBrowserDisplayableMime(jobResult.result.mime)) {
          nextCompressedUrl = URL.createObjectURL(jobResult.result.blob);
        } else if (jobResult.compressedPreviewRgba) {
          nextCompressedUrl = await createPreviewUrlFromRgba(
            jobResult.compressedPreviewRgba.data,
            jobResult.compressedPreviewRgba.width,
            jobResult.compressedPreviewRgba.height,
          );
        } else {
          nextCompressedUrl = URL.createObjectURL(jobResult.result.blob);
        }

        setItems((prev) =>
          prev.map((it) => {
            if (it.id !== itemId) return it;
            if (it.compressedUrl) URL.revokeObjectURL(it.compressedUrl);
            if (nextOriginalUrl && it.originalUrl) URL.revokeObjectURL(it.originalUrl);
            return {
              ...it,
              status: 'done',
              phaseText: '完成',
              progress: 100,
              originalUrl: nextOriginalUrl || it.originalUrl,
              compressedUrl: nextCompressedUrl,
              result: jobResult.result,
              error: null,
              settingsSnapshot: snapshot,
            };
          }),
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : '压缩过程出现未知错误';
        setItems((prev) =>
          prev.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  status: 'error',
                  phaseText: '处理失败',
                  progress: 0,
                  error: message,
                }
              : it,
          ),
        );
      }
    },
    [],
  );

  const handleFilesAdded = useCallback(
    async (files: File[]) => {
      const validFiles = files.filter((f) => f.size > 0);
      if (validFiles.length === 0) {
        showSnackbar('未检测到有效文件');
        return;
      }

      const snapshot = JSON.stringify(settings);
      const newItems: QueueItem[] = [];

      for (const file of validFiles) {
        const headBuf = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
        const detected = detectImageFormat(headBuf, file.name);
        const origUrl = isBrowserDisplayableMime(detected.mime)
          ? URL.createObjectURL(file)
          : null;

        newItems.push({
          id: makeId(),
          file,
          name: file.name,
          originalSize: file.size,
          detectedFormat: detected,
          status: 'queued',
          phaseText: '排队等待处理',
          progress: 0,
          originalUrl: origUrl,
          compressedUrl: null,
          result: null,
          error: null,
          settingsSnapshot: snapshot,
        });
      }

      setItems((prev) => [...prev, ...newItems]);
      setSelectedId((curr) => curr || newItems[0].id);

      for (const item of newItems) {
        void runCompressionForItem(item.id, item.file, settings);
      }
    },
    [runCompressionForItem, settings, showSnackbar],
  );

  // Global clipboard paste support (Ctrl+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const pastedFiles: File[] = [];
      const dtItems = e.clipboardData?.items;
      if (!dtItems) return;
      for (let i = 0; i < dtItems.length; i++) {
        const entry = dtItems[i];
        if (entry.kind === 'file') {
          const f = entry.getAsFile();
          if (f) pastedFiles.push(f);
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        void handleFilesAdded(pastedFiles);
        showSnackbar(`已从剪贴板导入 ${pastedFiles.length} 张图片`);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFilesAdded, showSnackbar]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      for (const it of itemsRef.current) {
        if (it.originalUrl) URL.revokeObjectURL(it.originalUrl);
        if (it.compressedUrl) URL.revokeObjectURL(it.compressedUrl);
      }
    };
  }, []);

  const handleLoadSamples = async () => {
    setLoadingSamples(true);
    try {
      const samples = await createSampleFiles();
      await handleFilesAdded(samples);
      showSnackbar('已加载 3 张本地测试样图 (PNG, JPEG, SVG)');
    } catch {
      showSnackbar('生成样图失败');
    } finally {
      setLoadingSamples(false);
    }
  };

  const handleDownloadOne = (item: QueueItem) => {
    if (!item.result) return;
    const url = URL.createObjectURL(item.result.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildOutputFilename(item.name, item.result.ext);
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadZip = () => {
    const done = items.filter((i) => i.status === 'done' && i.result);
    if (done.length === 0) return;
    setZipBusy(true);
    try {
      const filesMap: Record<string, Uint8Array> = {};
      const usedNames = new Set<string>();
      let totalOrig = 0;
      let totalComp = 0;

      for (const item of done) {
        if (!item.result) continue;
        totalOrig += item.originalSize;
        totalComp += item.result.bytes.byteLength;
        let outName = buildOutputFilename(item.name, item.result.ext);
        let counter = 1;
        while (usedNames.has(outName)) {
          const dot = outName.lastIndexOf('.');
          const base = dot > 0 ? outName.slice(0, dot) : outName;
          const ext = dot > 0 ? outName.slice(dot) : '';
          outName = `${base}_${counter++}${ext}`;
        }
        usedNames.add(outName);
        filesMap[outName] = item.result.bytes;
      }

      const zipped = zipSync(filesMap, { level: 0 });
      const blob = new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pngzip-batch-${done.length}.zip`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      const saved = Math.max(0, totalOrig - totalComp);
      showSnackbar(`已打包下载 ${done.length} 张图片，共节省 ${formatBytes(saved)}`);
    } catch {
      showSnackbar('打包 ZIP 失败');
    } finally {
      setZipBusy(false);
    }
  };

  const handleRemoveOne = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.originalUrl) URL.revokeObjectURL(target.originalUrl);
      if (target?.compressedUrl) URL.revokeObjectURL(target.compressedUrl);
      const next = prev.filter((i) => i.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleClearAll = () => {
    for (const it of items) {
      if (it.originalUrl) URL.revokeObjectURL(it.originalUrl);
      if (it.compressedUrl) URL.revokeObjectURL(it.compressedUrl);
    }
    setItems([]);
    setSelectedId(null);
    if (dynamicColor) {
      setSeedHex(DEFAULT_SEED);
    }
  };

  const handleRecompressAll = () => {
    for (const item of items) {
      void runCompressionForItem(item.id, item.file, settings);
    }
  };

  const handleRecompressSelected = () => {
    if (!selectedItem) return;
    void runCompressionForItem(selectedItem.id, selectedItem.file, settings);
  };

  const handleRetryOne = (id: string) => {
    const target = items.find((i) => i.id === id);
    if (!target) return;
    void runCompressionForItem(target.id, target.file, settings);
  };

  const isBusy = items.some(
    (i) => i.status === 'queued' || i.status === 'decoding' || i.status === 'compressing',
  );
  const hasStaleItems = items.some(
    (i) => i.status === 'done' && i.settingsSnapshot !== settingsKey,
  );

  return (
    <div
      className="app-shell"
      onDragOver={(e) => {
        if (items.length === 0) return;
        e.preventDefault();
        setWindowDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setWindowDragging(false);
        }
      }}
      onDrop={(e) => {
        if (items.length === 0) return;
        e.preventDefault();
        setWindowDragging(false);
        const list = Array.from(e.dataTransfer.files);
        if (list.length > 0) {
          void handleFilesAdded(list);
        }
      }}
    >
      {windowDragging && items.length > 0 && (
        <div className="window-drop-overlay" aria-hidden="true">
          <div className="window-drop-overlay__card">
            <span className="material-symbols-outlined">add_photo_alternate</span>
            <span>松开鼠标即可追加图片到当前队列</span>
          </div>
        </div>
      )}
      <TopAppBar
        themeMode={themeMode}
        contrast={contrast}
        dynamicColor={dynamicColor}
        canUseDynamicColor={Boolean(selectedItem?.compressedUrl || selectedItem?.originalUrl)}
        onToggleTheme={() => setThemeMode((m) => (m === 'light' ? 'dark' : 'light'))}
        onToggleContrast={() => setContrast((c) => (c === 'standard' ? 'high' : 'standard'))}
        onToggleDynamicColor={() => {
          setDynamicColor((prev) => {
            const next = !prev;
            showSnackbar(next ? '已开启图片动态取色主题' : '已恢复默认光学蓝主题');
            return next;
          });
        }}
        onOpenFormats={() => setFormatsOpen(true)}
      />

      <main className="workbench">
        <div className="primary-pane">
          {items.length === 0 ? (
            <DropZone
              onFilesAdded={handleFilesAdded}
              onLoadSamples={handleLoadSamples}
              loadingSamples={loadingSamples}
            />
          ) : (
            <>
              {selectedItem && (selectedItem.compressedUrl || selectedItem.originalUrl) && (
                <ImageInspector item={selectedItem} onDownload={handleDownloadOne} />
              )}
              <QueueList
                items={items}
                selectedId={selectedItem?.id ?? null}
                onSelect={setSelectedId}
                onAddFiles={handleFilesAdded}
                onDownloadOne={handleDownloadOne}
                onDownloadZip={handleDownloadZip}
                onRetryOne={handleRetryOne}
                onRemoveOne={handleRemoveOne}
                onClearAll={handleClearAll}
                zipBusy={zipBusy}
              />
            </>
          )}
        </div>

        <ControlPanel
          settings={settings}
          onChange={setSettings}
          hasItems={items.length > 0}
          hasStaleItems={hasStaleItems}
          hasSelectedItem={Boolean(selectedItem)}
          isBusy={isBusy}
          onRecompressAll={handleRecompressAll}
          onRecompressSelected={handleRecompressSelected}
        />
      </main>

      <footer className="app-footer">
        <div className="app-footer__inner">
          <span>PngZip 本地图片压缩工作台，全部编解码在浏览器 WebAssembly 线程完成。</span>
          <button
            type="button"
            className="md-btn md-btn--text md-btn--compact"
            onClick={() => setFormatsOpen(true)}
          >
            查看支持格式清单
          </button>
        </div>
      </footer>

      <FormatsDialog open={formatsOpen} onClose={() => setFormatsOpen(false)} />
      <Snackbar message={snackbar} onDismiss={() => setSnackbar(null)} />
    </div>
  );
}
