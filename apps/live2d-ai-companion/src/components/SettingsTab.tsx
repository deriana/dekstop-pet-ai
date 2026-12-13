import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import type { PetOverlaySettings } from "../App";
import type { UiTranslations } from "../utils/i18n";
import type { TargetFpsOption } from "../utils/storage";

interface SettingsTabProps {
  title: string;
  sqliteStatusLabel: string;
  t: UiTranslations["settingsPage"];
  settings: PetOverlaySettings;
  petVisible: boolean;
  liveFps: number | null;
  language: string;
  dbMeta: { dbPath: string; dbSizeBytes: number } | null;
  customModelsCount: number;
  chatMessagesCount: number;
  isBusyBackup: boolean;
  inTauri: boolean;
  onPatchSettings: (patch: Partial<PetOverlaySettings>) => void;
  onTogglePetVisible: (visible: boolean) => void;
  onChangeLanguage: (lang: string) => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
  onResetDefaults: () => void;
  onExitApp: () => void;
  onShowToast: (message: string) => void;
}

const LANGUAGE_OPTIONS = [
  { value: "Indonesia", label: "Indonesia" },
  { value: "English", label: "English" },
  { value: "日本語", label: "日本語" },
];

export function SettingsTab({
  title,
  sqliteStatusLabel,
  t,
  settings,
  petVisible,
  liveFps,
  language,
  dbMeta,
  customModelsCount,
  chatMessagesCount,
  isBusyBackup,
  inTauri,
  onPatchSettings,
  onTogglePetVisible,
  onChangeLanguage,
  onExportBackup,
  onImportBackup,
  onResetDefaults,
  onExitApp,
  onShowToast,
}: SettingsTabProps) {
  const [autostartEnabled, setAutostartEnabled] = useState(false);
  const [autostartBusy, setAutostartBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  const fpsOptions: Array<{ value: TargetFpsOption; label: string; hint: string }> = [
    { value: 30, label: "30 FPS", hint: t.fpsHints.low },
    { value: 60, label: "60 FPS", hint: t.fpsHints.mid },
    { value: 120, label: "120 FPS", hint: t.fpsHints.high },
  ];

  useEffect(() => {
    if (!inTauri) return;
    let active = true;
    invoke<boolean>("get_autostart_enabled")
      .then((enabled) => {
        if (active) setAutostartEnabled(Boolean(enabled));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [inTauri]);

  const handleToggleAutostart = async (next: boolean) => {
    if (!inTauri || autostartBusy) return;
    setAutostartBusy(true);
    try {
      const saved = await invoke<boolean>("set_autostart_enabled", { enabled: next });
      setAutostartEnabled(Boolean(saved));
      onShowToast(saved ? t.autostartOnToast : t.autostartOffToast);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      onShowToast(`${t.autostartErrToast}: ${msg}`);
    } finally {
      setAutostartBusy(false);
    }
  };

  const handleCopyDbPath = async () => {
    const pathText = dbMeta?.dbPath ?? "AppData/ruriru.db";
    try {
      await navigator.clipboard.writeText(pathText);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      onShowToast(t.copyPathErrToast);
    }
  };

  const dbSizeLabel = dbMeta ? `${(dbMeta.dbSizeBytes / 1024).toFixed(1)} KB` : t.dbSizeUnknown;

  return (
    <section className="dash-section settings-page" aria-labelledby="settings-heading">
      <header className="settings-header">
        <div>
          <h1 id="settings-heading">{title}</h1>
          <p className="settings-subtitle">{t.subtitle}</p>
        </div>
        <span className="dash-badge-live" title={sqliteStatusLabel}>
          {sqliteStatusLabel}
        </span>
      </header>

      {/* 1. Appearance & Language */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.appearanceTitle}</h2>
          <span className="settings-group-meta">{t.appearanceMeta}</span>
        </div>

        <div className="settings-panel">
          <div className="settings-row">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.themeLabel}</span>
              <span className="settings-row-desc">{t.themeDesc}</span>
            </div>
            <div className="settings-segmented" role="group" aria-label={t.themeLabel}>
              <button
                type="button"
                className={`settings-seg-btn ${settings.theme === "dark" ? "is-active" : ""}`}
                aria-pressed={settings.theme === "dark"}
                onClick={() => onPatchSettings({ theme: "dark" })}
              >
                {t.themeDark}
              </button>
              <button
                type="button"
                className={`settings-seg-btn ${settings.theme === "light" ? "is-active" : ""}`}
                aria-pressed={settings.theme === "light"}
                onClick={() => onPatchSettings({ theme: "light" })}
              >
                {t.themeLight}
              </button>
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <label htmlFor="settings-language-select" className="settings-row-title">
                {t.languageLabel}
              </label>
              <span className="settings-row-desc">{t.languageDesc}</span>
            </div>
            <select
              id="settings-language-select"
              className="dash-compact-select"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value)}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. Character Window Behavior */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.petWindowTitle}</h2>
          <span className="settings-group-meta">{t.petWindowMeta}</span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.showPetLabel}</span>
              <span className="settings-row-desc">{t.showPetDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={petVisible}
                onChange={(e) => onTogglePetVisible(e.target.checked)}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.alwaysOnTopLabel}</span>
              <span className="settings-row-desc">{t.alwaysOnTopDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.alwaysOnTop}
                onChange={(e) => onPatchSettings({ alwaysOnTop: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.clickThroughLabel}</span>
              <span className="settings-row-desc">{t.clickThroughDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.clickThrough}
                onChange={(e) => onPatchSettings({ clickThrough: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>

      {/* 3. Performance & System */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.performanceTitle}</h2>
          <span className="settings-group-meta">
            {t.actualFpsPrefix} {liveFps !== null ? `${liveFps} FPS` : t.waitingFps}
          </span>
        </div>

        <div className="settings-panel">
          <div className="settings-row settings-row-stack-sm">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.fpsLabel}</span>
              <span className="settings-row-desc">{t.fpsDesc}</span>
            </div>
            <div className="settings-segmented" role="group" aria-label={t.fpsLabel}>
              {fpsOptions.map((opt) => {
                const active = settings.targetFps === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`settings-seg-btn ${active ? "is-active" : ""}`}
                    aria-pressed={active}
                    title={opt.hint}
                    onClick={() => {
                      onPatchSettings({ targetFps: opt.value });
                      onShowToast(`${t.fpsToastPrefix} ${opt.label}`);
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label
            className={`settings-row ${inTauri ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.autostartLabel}</span>
              <span className="settings-row-desc">
                {inTauri ? t.autostartDescTauri : t.autostartDescWeb}
              </span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={autostartEnabled}
                disabled={!inTauri || autostartBusy}
                onChange={(e) => void handleToggleAutostart(e.target.checked)}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>


      {/* 4. Storage & Backup */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.storageTitle}</h2>
          <span className="settings-group-meta">ruriru.db</span>
        </div>

        <div className="settings-panel settings-storage-panel">
          <div className="settings-kv-grid">
            <div className="settings-kv-item settings-kv-path">
              <span className="settings-kv-label">{t.dbPathLabel}</span>
              <div className="settings-path-row">
                <code className="settings-path-code" title={dbMeta?.dbPath ?? "AppData/ruriru.db"}>
                  {dbMeta?.dbPath ?? "AppData/ruriru.db"}
                </code>
                <button
                  type="button"
                  className="settings-inline-btn"
                  onClick={() => void handleCopyDbPath()}
                >
                  {copiedPath ? t.copiedBtn : t.copyBtn}
                </button>
              </div>
            </div>

            <div className="settings-kv-item">
              <span className="settings-kv-label">{t.dbSizeLabel}</span>
              <span className="settings-kv-value">{dbSizeLabel}</span>
            </div>

            <div className="settings-kv-item">
              <span className="settings-kv-label">{t.savedDataLabel}</span>
              <span className="settings-kv-value">
                {customModelsCount} / {chatMessagesCount} ({t.savedDataValue})
              </span>
            </div>
          </div>

          <div className="settings-storage-actions">
            <button
              type="button"
              className="dash-btn-primary"
              disabled={isBusyBackup || !inTauri}
              onClick={onExportBackup}
            >
              {isBusyBackup ? t.exportBusyBtn : t.exportBtn}
            </button>
            <button
              type="button"
              className="dash-btn-secondary"
              disabled={isBusyBackup || !inTauri}
              onClick={onImportBackup}
            >
              {t.importBtn}
            </button>
          </div>
        </div>
      </div>

      {/* 5. Reset & Exit */}
      <div className="settings-danger-zone">
        <div className="settings-danger-copy">
          <strong>{t.dangerTitle}</strong>
          <span>{t.dangerDesc}</span>
        </div>
        <div className="settings-danger-actions">
          {confirmReset ? (
            <>
              <button
                type="button"
                className="dash-btn-danger"
                onClick={() => {
                  onResetDefaults();
                  setConfirmReset(false);
                }}
              >
                {t.resetConfirmBtn}
              </button>
              <button
                type="button"
                className="dash-btn-secondary"
                onClick={() => setConfirmReset(false)}
              >
                {t.cancelBtn}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="dash-btn-secondary"
              onClick={() => setConfirmReset(true)}
            >
              {t.resetBtn}
            </button>
          )}
          <button
            type="button"
            className="dash-btn-danger"
            disabled={!inTauri}
            onClick={onExitApp}
          >
            {t.exitBtn}
          </button>
        </div>
      </div>
    </section>
  );
}
