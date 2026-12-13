import type { CharacterModelProfile } from "../types/character";
import type { Live2DLoadState } from "../types/character";
import type { PetOverlaySettings } from "../App";
import { CustomSelect } from "../components/CustomSelect";
import type { UiTranslations } from "../utils/i18n";

export interface LibraryTabProps {
  t: UiTranslations;
  activeModel: CharacterModelProfile;
  allModels: CharacterModelProfile[];
  modelLoadState: Live2DLoadState;
  expressions: string[];
  motionsCount: number;
  settings: PetOverlaySettings;
  activeExpression: string | null;
  isImportingModel: boolean;
  patchPetSettings: (patch: Partial<PetOverlaySettings>) => void;
  handleImportModel: (kind: "zip" | "folder") => Promise<void>;
  switchModel: (id: string) => void;
  handleRemoveCustomModel: (id: string) => void;
  triggerExpression: (name: string) => void;
  resetExpression: () => void;
  formatExpressionLabel: (name: string, model: CharacterModelProfile) => string;
}

export function LibraryTab({
  t,
  activeModel,
  allModels,
  modelLoadState,
  expressions,
  motionsCount,
  settings,
  activeExpression,
  isImportingModel,
  patchPetSettings,
  handleImportModel,
  switchModel,
  handleRemoveCustomModel,
  triggerExpression,
  resetExpression,
  formatExpressionLabel,
}: LibraryTabProps) {
  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h1>{t.sections.library}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="dash-btn-primary"
            disabled={isImportingModel}
            onClick={() => void handleImportModel("zip")}
          >
            {isImportingModel ? "Mengimpor..." : "+ Upload Model (.zip)"}
          </button>
          <button
            type="button"
            className="dash-btn-secondary"
            disabled={isImportingModel}
            onClick={() => void handleImportModel("folder")}
          >
            + Upload Folder
          </button>
        </div>
      </div>

      <div className="dash-card is-selected">
        <div className="dash-card-top">
          <strong>Kontrol Model Aktif — {activeModel.name}</strong>
          <span className="dash-badge-live">
            {modelLoadState === "loading"
              ? "Memuat..."
              : modelLoadState === "error"
                ? "File Lokal Kurang"
                : "Aktif"}
          </span>
        </div>
        <p className="dash-muted">
          <code>{activeModel.modelUrl}</code> • {expressions.length} ekspresi •{" "}
          {motionsCount} motion
        </p>

        <div className="dash-control-group">
          <div className="dash-range-head">
            <span>Skala Karakter (Window & Model)</span>
            <strong>{settings.characterScale.toFixed(2)}x</strong>
          </div>
          <input
            type="range"
            min="0.55"
            max="2.0"
            step="0.05"
            value={settings.characterScale}
            onChange={(e) =>
              patchPetSettings({ characterScale: Number(e.target.value) })
            }
          />
        </div>
        <div className="dash-control-group">
          <div className="dash-range-head">
            <span>Sensitivitas Eye & Head Tracking</span>
            <strong>{Math.round(settings.interactionSensitivity * 100)}%</strong>
          </div>
          <input
            type="range"
            min="0.1"
            max="1.4"
            step="0.05"
            value={settings.interactionSensitivity}
            onChange={(e) =>
              patchPetSettings({
                interactionSensitivity: Number(e.target.value),
              })
            }
          />
        </div>
        <div className="dash-control-group">
          <label className="dash-field">
            <span>Mode / Properti Cepat</span>
            <CustomSelect
              ariaLabel="Mode / Properti Cepat"
              value={activeExpression ?? "__normal__"}
              onChange={(val) => {
                if (val === "__normal__") {
                  resetExpression();
                } else {
                  triggerExpression(val);
                }
              }}
              options={[
                { value: "__normal__", label: "Normal (Default)" },
                ...expressions.map((exp) => ({
                  value: exp,
                  label: formatExpressionLabel(exp, activeModel),
                })),
              ]}
            />
          </label>
        </div>
      </div>

      <div className="dash-grid-2">
        {allModels.map((model) => {
          const isActive = model.id === activeModel.id;
          return (
            <div
              key={model.id}
              className={`dash-card ${isActive ? "is-selected" : ""}`}
            >
              <div className="dash-card-top">
                <strong>{model.name}</strong>
                <span className={isActive ? "dash-badge-live" : "dash-badge-mock"}>
                  {isActive
                    ? "Aktif"
                    : model.source === "custom"
                      ? "Custom"
                      : "Tersedia"}
                </span>
              </div>
              <p className="dash-muted">{model.subtitle}</p>
              <p className="dash-muted" style={{ fontSize: 11.5 }}>
                <code>{model.modelUrl}</code>
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                {!isActive && (
                  <button
                    type="button"
                    className="dash-btn-primary"
                    onClick={() => switchModel(model.id)}
                  >
                    Aktifkan
                  </button>
                )}
                {model.source === "custom" && (
                  <button
                    type="button"
                    className="dash-btn-danger"
                    onClick={() => handleRemoveCustomModel(model.id)}
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
export default LibraryTab;
