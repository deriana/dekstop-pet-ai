import type { UiTranslations } from "../utils/i18n";

interface StartupSplashProps {
  visible: boolean;
  dbReady: boolean;
  modelReady: boolean;
  modelName: string;
  t: UiTranslations["boot"];
}

export function StartupSplash({
  visible,
  dbReady,
  modelReady,
  modelName,
  t,
}: StartupSplashProps) {
  const statusText = !dbReady
    ? t.loadingConfig
    : !modelReady
      ? `${t.preparingModel} ${modelName}...`
      : t.ready;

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
            {dbReady ? t.sqliteReady : t.initializing}
          </span>
        </div>
      </div>
    </div>
  );
}
