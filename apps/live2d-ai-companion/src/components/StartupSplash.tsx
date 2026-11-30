interface StartupSplashProps {
  visible: boolean;
  dbReady: boolean;
  modelReady: boolean;
  modelName: string;
}

export function StartupSplash({
  visible,
  dbReady,
  modelReady,
  modelName,
}: StartupSplashProps) {
  const statusText = !dbReady
    ? "Memuat konfigurasi lokal..."
    : !modelReady
      ? `Menyiapkan model ${modelName}...`
      : "Control Center siap";

  const progressPercent = dbReady ? (modelReady ? 100 : 65) : 30;

  return (
    <div
      className={`dash-boot-overlay ${visible ? "is-visible" : "is-hidden"}`}
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
    >
      <div className="dash-boot-card">
        <div className="dash-boot-brand">
          <span className="dash-boot-mark" aria-hidden="true" />
          <div>
            <strong className="dash-boot-title">Ruriru Companion</strong>
            <span className="dash-boot-sub">Control Center</span>
          </div>
        </div>

        <div className="dash-boot-track" aria-hidden="true">
          <div
            className="dash-boot-fill"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="dash-boot-steps">
          <span className="dash-boot-status">{statusText}</span>
          <span className="dash-boot-step-meta">
            {dbReady ? "SQLite siap" : "Inisialisasi"}
          </span>
        </div>
      </div>
    </div>
  );
}
