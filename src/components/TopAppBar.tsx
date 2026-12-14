import type { ContrastLevel, ThemeMode } from '../theme/md3Theme';

interface TopAppBarProps {
  themeMode: ThemeMode;
  contrast: ContrastLevel;
  dynamicColor: boolean;
  canUseDynamicColor: boolean;
  onToggleTheme: () => void;
  onToggleContrast: () => void;
  onToggleDynamicColor: () => void;
  onOpenFormats: () => void;
}

export function TopAppBar({
  themeMode,
  contrast,
  dynamicColor,
  canUseDynamicColor,
  onToggleTheme,
  onToggleContrast,
  onToggleDynamicColor,
  onOpenFormats,
}: TopAppBarProps) {
  return (
    <header className="top-bar">
      <div className="top-bar__inner">
        <div className="brand-mark">
          <svg
            className="brand-mark__icon"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="3"
              y="3"
              width="26"
              height="26"
              rx="7"
              stroke="currentColor"
              strokeWidth="2.2"
            />
            <circle cx="16" cy="16" r="6.5" stroke="currentColor" strokeWidth="2.2" />
            <circle cx="22.5" cy="9.5" r="1.6" fill="currentColor" />
          </svg>
          <span className="brand-mark__title">PngZip</span>
        </div>

        <div className="top-bar__actions">
          <button
            type="button"
            className={`md-icon-btn ${dynamicColor ? 'md-icon-btn--active' : ''}`}
            aria-label={dynamicColor ? '关闭图片动态取色' : '开启图片动态取色'}
            aria-pressed={dynamicColor}
            disabled={!canUseDynamicColor && !dynamicColor}
            title={
              canUseDynamicColor || dynamicColor
                ? 'MD3 动态取色：跟随当前预览图片主色'
                : '导入图片后可开启主题动态取色'
            }
            onClick={onToggleDynamicColor}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              palette
            </span>
          </button>

          <button
            type="button"
            className={`md-icon-btn ${contrast === 'high' ? 'md-icon-btn--active' : ''}`}
            aria-label={contrast === 'high' ? '切换至标准对比度' : '切换至高对比度'}
            aria-pressed={contrast === 'high'}
            title={contrast === 'high' ? '高对比度已开启' : '开启高对比度模式'}
            onClick={onToggleContrast}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              contrast
            </span>
          </button>

          <button
            type="button"
            className="md-icon-btn"
            aria-label={themeMode === 'dark' ? '切换至浅色模式' : '切换至深色模式'}
            title={themeMode === 'dark' ? '切换至浅色模式' : '切换至深色模式'}
            onClick={onToggleTheme}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {themeMode === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          <button
            type="button"
            className="md-btn md-btn--text md-btn--compact top-bar__formats-btn"
            aria-label="支持格式"
            title="查看支持格式与编码引擎"
            onClick={onOpenFormats}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              format_list_bulleted
            </span>
            <span className="top-bar__formats-label">支持格式</span>
          </button>
        </div>
      </div>
    </header>
  );
}
