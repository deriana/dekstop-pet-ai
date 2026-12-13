import type { CharacterModelProfile } from "../types/character";
import type { Live2DLoadState } from "../types/character";
import type { PetOverlaySettings } from "../App";
import { CustomSelect } from "../components/CustomSelect";
import type { UiTranslations } from "../utils/i18n";

export interface LibraryTabProps {
  t: UiTranslations;
  language?: string;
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
  language = "Indonesia",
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
  const isEn = language === "English";
  const isJp = language === "日本語";
  const pick = (id: string, en: string, jp: string) => (isEn ? en : isJp ? jp : id);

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
            {isImportingModel
              ? pick("Mengimpor...", "Importing...", "インポート中...")
              : pick("+ Upload Model (.zip)", "+ Upload Model (.zip)", "+ モデル (.zip)")}
          </button>
          <button
            type="button"
            className="dash-btn-secondary"
            disabled={isImportingModel}
            onClick={() => void handleImportModel("folder")}
          >
            {pick("+ Upload Folder", "+ Upload Folder", "+ フォルダ")}
          </button>
        </div>
      </div>

      <div className="dash-card is-selected">
        <div className="dash-card-top">
          <strong>
            {pick("Kontrol Model Aktif", "Active Model Controls", "アクティブモデル制御")} —{" "}
            {activeModel.name}
          </strong>
          <span className="dash-badge-live">
            {modelLoadState === "loading"
              ? pick("Memuat...", "Loading...", "読み込み中...")
              : modelLoadState === "error"
                ? pick("File Lokal Kurang", "Missing Local Files", "ローカルファイル不足")
                : t.common.active}
          </span>
        </div>
        <p className="dash-muted">
          <code>{activeModel.modelUrl}</code> • {expressions.length}{" "}
          {pick("ekspresi", "expressions", "表情")} • {motionsCount}{" "}
          {pick("motion", "motions", "モーション")}
        </p>

        <div className="dash-control-group">
          <div className="dash-range-head">
            <span>
              {pick(
                "Skala Karakter (Window & Model)",
                "Character Scale (Window & Model)",
                "キャラクター倍率 (ウィンドウ & モデル)",
              )}
            </span>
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
            <span>
              {pick(
                "Sensitivitas Eye & Head Tracking",
                "Eye & Head Tracking Sensitivity",
                "視線・頭トラッキング感度",
              )}
            </span>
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
            <span>{pick("Mode / Properti Cepat", "Quick Mode / Expression", "クイック表情")}</span>
            <CustomSelect
              ariaLabel={pick("Mode / Properti Cepat", "Quick Mode / Expression", "クイック表情")}
              value={activeExpression ?? "__normal__"}
              onChange={(val) => {
                if (val === "__normal__") {
                  resetExpression();
                } else {
                  triggerExpression(val);
                }
              }}
              options={[
                { value: "__normal__", label: pick("Normal (Default)", "Normal (Default)", "通常 (デフォルト)") },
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
                    ? t.common.active
                    : model.source === "custom"
                      ? "Custom"
                      : pick("Tersedia", "Available", "利用可能")}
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
                    {pick("Aktifkan", "Activate", "有効化")}
                  </button>
                )}
                {model.source === "custom" && (
                  <button
                    type="button"
                    className="dash-btn-danger"
                    onClick={() => handleRemoveCustomModel(model.id)}
                  >
                    {pick("Hapus", "Delete", "削除")}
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
