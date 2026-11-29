import type { CompanionSettings } from "../types/character";
import type { OllamaConnectionStatus } from "../types/chat";
import { AVAILABLE_MODELS, DEFAULT_SETTINGS } from "../utils/constants";

interface SettingsPanelProps {
  open: boolean;
  settings: CompanionSettings;
  connectionStatus: OllamaConnectionStatus;
  onUpdate: (patch: Partial<CompanionSettings>) => void;
  onRecheckConnection: () => void;
  onClose: () => void;
}

export function SettingsPanel({
  open,
  settings,
  connectionStatus,
  onUpdate,
  onRecheckConnection,
  onClose,
}: SettingsPanelProps) {
  if (!open) return null;

  return (
    <div className="settings-backdrop" data-interactive="true" onClick={onClose}>
      <section
        className="settings-panel glass-surface"
        style={{ "--ui-opacity": Math.min(settings.uiOpacity + 0.08, 0.96) } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
        aria-label="Pengaturan companion"
      >
        <header className="settings-header">
          <h2>Pengaturan</h2>
          <button
            type="button"
            className="speech-close-btn"
            onClick={onClose}
            aria-label="Tutup pengaturan"
          >
            ×
          </button>
        </header>

        <div className="settings-content">
          <div className="settings-status-row">
            <span className="settings-status-label">
              <i className={`status-dot is-${connectionStatus}`} />
              Ollama:{" "}
              <strong>
                {connectionStatus === "connected"
                  ? "Terhubung"
                  : connectionStatus === "checking"
                    ? "Memeriksa..."
                    : "Offline"}
              </strong>
            </span>
            <button
              type="button"
              className="btn-glass-subtle"
              onClick={onRecheckConnection}
            >
              Cek Ulang
            </button>
          </div>

          <label className="settings-field">
            <span>Model AI (Ollama)</span>
            <select
              value={
                AVAILABLE_MODELS.includes(
                  settings.model as (typeof AVAILABLE_MODELS)[number],
                )
                  ? settings.model
                  : "custom"
              }
              onChange={(e) => {
                if (e.target.value !== "custom") {
                  onUpdate({ model: e.target.value });
                }
              }}
            >
              {AVAILABLE_MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
              <option value="custom">Custom...</option>
            </select>
            <input
              type="text"
              value={settings.model}
              onChange={(e) => onUpdate({ model: e.target.value })}
              placeholder="qwen2.5:3b"
            />
          </label>

          <label className="settings-field">
            <span>Ollama Endpoint</span>
            <input
              type="url"
              value={settings.ollamaEndpoint}
              onChange={(e) => onUpdate({ ollamaEndpoint: e.target.value })}
              placeholder="http://localhost:11434"
            />
          </label>

          <label className="settings-range">
            <div className="range-label">
              <span>Skala Karakter</span>
              <span>{settings.characterScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="1.6"
              step="0.05"
              value={settings.characterScale}
              onChange={(e) => onUpdate({ characterScale: Number(e.target.value) })}
            />
          </label>

          <label className="settings-range">
            <div className="range-label">
              <span>Opasitas UI</span>
              <span>{Math.round(settings.uiOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.45"
              max="1"
              step="0.05"
              value={settings.uiOpacity}
              onChange={(e) => onUpdate({ uiOpacity: Number(e.target.value) })}
            />
          </label>

          <label className="settings-range">
            <div className="range-label">
              <span>Sensitivitas Tracking</span>
              <span>{Math.round(settings.interactionSensitivity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1.4"
              step="0.05"
              value={settings.interactionSensitivity}
              onChange={(e) =>
                onUpdate({ interactionSensitivity: Number(e.target.value) })
              }
            />
          </label>

          <div className="settings-toggle-row">
            <div>
              <span>Always on Top</span>
              <small>Tetap tampil di atas jendela lain</small>
            </div>
            <input
              type="checkbox"
              checked={settings.alwaysOnTop}
              onChange={(e) => onUpdate({ alwaysOnTop: e.target.checked })}
            />
          </div>

          <div className="settings-toggle-row">
            <div>
              <span>Click-Through Mode</span>
              <small>Klik tembus ke desktop (buka kunci lewat System Tray)</small>
            </div>
            <input
              type="checkbox"
              checked={settings.clickThrough}
              onChange={(e) => onUpdate({ clickThrough: e.target.checked })}
            />
          </div>

          <div className="settings-footer">
            <button
              type="button"
              className="btn-glass-subtle"
              onClick={() => onUpdate(DEFAULT_SETTINGS)}
            >
              Reset Default
            </button>
            <button type="button" className="btn-glass-primary" onClick={onClose}>
              Selesai
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
