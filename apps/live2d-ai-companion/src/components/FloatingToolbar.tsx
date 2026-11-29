interface FloatingToolbarProps {
  clickThrough: boolean;
  alwaysOnTop: boolean;
  settingsOpen: boolean;
  opacity: number;
  onToggleClickThrough: () => void;
  onToggleAlwaysOnTop: () => void;
  onToggleSettings: () => void;
  onMinimize: () => void;
  onExit: () => void;
}

export function FloatingToolbar({
  clickThrough,
  alwaysOnTop,
  settingsOpen,
  opacity,
  onToggleClickThrough,
  onToggleAlwaysOnTop,
  onToggleSettings,
  onMinimize,
  onExit,
}: FloatingToolbarProps) {
  return (
    <div
      className="floating-toolbar glass-surface"
      data-interactive="true"
      style={{ "--ui-opacity": opacity } as React.CSSProperties}
      role="toolbar"
      aria-label="Kontrol companion"
    >
      <button
        type="button"
        className={`toolbar-btn ${clickThrough ? "is-active" : ""}`}
        onClick={onToggleClickThrough}
        title={
          clickThrough
            ? "Click-Through aktif (matikan lewat ikon System Tray)"
            : "Aktifkan Click-Through (tembus klik; matikan lewat System Tray)"
        }
        aria-label="Toggle click-through"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 4l7 17 2.5-6.5L20 12 4 4z" />
        </svg>
      </button>

      <button
        type="button"
        className={`toolbar-btn ${alwaysOnTop ? "is-active" : ""}`}
        onClick={onToggleAlwaysOnTop}
        title={alwaysOnTop ? "Always-on-top aktif" : "Always-on-top nonaktif"}
        aria-label="Toggle always on top"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 17v5" />
          <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76z" />
        </svg>
      </button>

      <button
        type="button"
        className={`toolbar-btn ${settingsOpen ? "is-active" : ""}`}
        onClick={onToggleSettings}
        title="Pengaturan"
        aria-label="Buka pengaturan"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </button>

      <button
        type="button"
        className="toolbar-btn"
        onClick={onMinimize}
        title="Minimize companion"
        aria-label="Minimize"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>

      <button
        type="button"
        className="toolbar-btn is-danger"
        onClick={onExit}
        title="Keluar aplikasi"
        aria-label="Keluar"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="6" y1="6" x2="18" y2="18" />
          <line x1="18" y1="6" x2="6" y2="18" />
        </svg>
      </button>
    </div>
  );
}
