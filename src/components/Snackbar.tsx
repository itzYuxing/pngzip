interface SnackbarProps {
  message: string | null;
  onDismiss: () => void;
}

export function Snackbar({ message, onDismiss }: SnackbarProps) {
  if (!message) return null;
  return (
    <div className="md-snackbar" role="status" aria-live="polite">
      <span>{message}</span>
      <button
        type="button"
        className="md-icon-btn"
        aria-label="关闭提示"
        style={{ color: 'var(--md-sys-color-inverse-on-surface)', width: 32, height: 32 }}
        onClick={onDismiss}
      >
        <span className="material-symbols-outlined" aria-hidden="true">
          close
        </span>
      </button>
    </div>
  );
}
