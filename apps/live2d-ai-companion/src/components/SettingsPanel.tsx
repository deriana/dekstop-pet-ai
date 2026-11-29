import type { CompanionSettings } from "../types/character";
import { DEFAULT_SETTINGS } from "../utils/constants";

interface SettingsPanelProps {
  open: boolean;
  settings: CompanionSettings;
  availableExpressions: string[];
  onTriggerExpression: (name: string) => void;
  onUpdate: (patch: Partial<CompanionSettings>) => void;
  onClose: () => void;
}

export function SettingsPanel({
  open,
  settings,
  availableExpressions,
  onTriggerExpression,
  onUpdate,
  onClose,
}: SettingsPanelProps) {
  if (!open) return null;

  return (
    <div className="settings-backdrop" data-interactive="true" onClick={onClose}>
      <section
        className="settings-panel glass-surface"
        style={{ "--ui-opacity": Math.min(settings.uiOpacity + 0.08, 0.96) } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
        aria-label="Pengaturan Live2D Pet"
      >
        <header className="settings-header">
          <h2>Pengaturan Pet</h2>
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
          <label className="settings-range">
            <div className="range-label">
              <span>Skala Karakter</span>
              <span>{settings.characterScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="1.8"
              step="0.05"
              value={settings.characterScale}
              onChange={(e) => onUpdate({ characterScale: Number(e.target.value) })}
            />
          </label>

          <label className="settings-range">
            <div className="range-label">
              <span>Opasitas Toolbar</span>
              <span>{Math.round(settings.uiOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.3"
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

          {availableExpressions.length > 0 && (
            <div className="settings-field">
              <span>Ekspresi Model ({availableExpressions.length})</span>
              <div className="expression-chip-grid">
                {availableExpressions.map((exp) => (
                  <button
                    key={exp}
                    type="button"
                    className="btn-glass-subtle expression-chip"
                    onClick={() => onTriggerExpression(exp)}
                  >
                    {exp}
                  </button>
                ))}
              </div>
            </div>
          )}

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
              <small>Klik tembus ke desktop (hover toolbar kanan atas untuk nonaktifkan)</small>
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
