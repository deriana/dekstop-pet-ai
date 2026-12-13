import { emit } from "@tauri-apps/api/event";
import { Live2DBlueprint } from "../components/Live2DBlueprint";
import type { Live2DParameterInfo } from "../services/live2d";
import type { CharacterModelProfile } from "../types/character";
import { PET_EVENTS } from "../utils/constants";
import type { UiTranslations } from "../utils/i18n";

export interface EditorTabProps {
  t: UiTranslations;
  language?: string;
  inTauri: boolean;
  activeModel: CharacterModelProfile;
  expressions: string[];
  motionsCount: number;
  parameters: Live2DParameterInfo[];
  parametersCount: number;
  activeExpression: string | null;
  parameterOverrides: Record<string, number>;
  paramSearch: string;
  setParamSearch: (val: string) => void;
  setParameterOverrides: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  onSelectExpression: (name: string) => void;
  onResetExpression: () => void;
  showToast: (msg: string) => void;
}

export function EditorTab({
  t,
  language = "Indonesia",
  inTauri,
  activeModel,
  expressions,
  motionsCount,
  parameters,
  parametersCount,
  activeExpression,
  parameterOverrides,
  paramSearch,
  setParamSearch,
  setParameterOverrides,
  onSelectExpression,
  onResetExpression,
  showToast,
}: EditorTabProps) {
  const isEn = language === "English";
  const isJp = language === "日本語";
  const pick = (id: string, en: string, jp: string) => (isEn ? en : isJp ? jp : id);

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h1>{t.sections.editor}</h1>
        <span className="dash-badge-live">{t.common.livePreview}</span>
      </div>

      <div className="dash-card">
        <h3>{t.tabs.editor.metadataTitle}</h3>
        <div className="dash-table">
          <div className="dash-table-row">
            <span>{t.tabs.editor.activeCharacter}</span>
            <strong>{activeModel.name}</strong>
          </div>
          <div className="dash-table-row">
            <span>{t.tabs.editor.manifest}</span>
            <code>{activeModel.modelUrl}</code>
          </div>
          <div className="dash-table-row">
            <span>{t.tabs.editor.modelFormat}</span>
            <span>{activeModel.format}</span>
          </div>
          <div className="dash-table-row">
            <span>{t.tabs.editor.runtimeCore}</span>
            <span>Cubism SDK Core 6.0.1 + Adapter</span>
          </div>
          <div className="dash-table-row">
            <span>{t.tabs.editor.expressionCount}</span>
            <span>
              {expressions.length} {t.tabs.editor.registeredUnit}
            </span>
          </div>
          <div className="dash-table-row">
            <span>{t.tabs.editor.motionCount}</span>
            <span>
              {motionsCount} {t.tabs.editor.registeredUnit}
            </span>
          </div>
          <div className="dash-table-row">
            <span>{t.tabs.editor.paramCount}</span>
            <span>
              {parametersCount} {t.tabs.editor.paramUnit}
            </span>
          </div>
        </div>
      </div>

      <Live2DBlueprint
        modelName={activeModel.name}
        modelUrl={activeModel.modelUrl}
        expressions={expressions}
        activeExpression={activeExpression}
        overrides={parameterOverrides}
        onSelectExpression={onSelectExpression}
        onResetExpression={onResetExpression}
      />

      <div className="dash-card">
        <div className="dash-card-head-row" style={{ marginBottom: 10 }}>
          <div>
            <h3 style={{ margin: 0 }}>{t.tabs.editor.testerTitle}</h3>
            <p className="dash-muted" style={{ margin: "4px 0 0" }}>
              {t.tabs.editor.testerDesc}
            </p>
          </div>
          <button
            type="button"
            className="dash-btn-secondary"
            disabled={Object.keys(parameterOverrides).length === 0}
            onClick={() => {
              setParameterOverrides({});
              if (inTauri) {
                void emit(PET_EVENTS.RESET_PARAMETERS, {}).catch(() => {});
              }
              showToast(
                pick(
                  "Semua parameter dikembalikan ke kontrol otomatis",
                  "All parameters reset to automatic control",
                  "すべてのパラメータを自動制御に戻しました",
                ),
              );
            }}
          >
            {pick("Reset Semua", "Reset All", "すべてリセット")} ({Object.keys(parameterOverrides).length})
          </button>
        </div>

        <div className="dash-field" style={{ marginBottom: 12 }}>
          <input
            type="text"
            value={paramSearch}
            onChange={(e) => setParamSearch(e.target.value)}
            placeholder={t.tabs.editor.searchParamPlaceholder}
          />
        </div>

        {parameters.length === 0 ? (
          <p className="dash-muted">
            {pick(
              "Belum ada parameter Cubism yang tersinkron dari jendela pet. Pastikan model sudah selesai dimuat.",
              "No Cubism parameters synced from the pet window yet. Make sure the model has finished loading.",
              "ペットウィンドウから Cubism パラメータがまだ同期されていません。",
            )}
          </p>
        ) : (
          <div
            style={{
              maxHeight: 340,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: 10,
              paddingRight: 4,
            }}
          >
            {parameters
              .filter((p) =>
                p.id.toLowerCase().includes(paramSearch.trim().toLowerCase()),
              )
              .map((param) => {
                const isOverridden = param.id in parameterOverrides;
                const currentValue = isOverridden
                  ? parameterOverrides[param.id]
                  : param.value;
                const step = Math.max((param.max - param.min) / 100, 0.01);

                return (
                  <div
                    key={param.id}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 10,
                      border: `1px solid ${
                        isOverridden
                          ? "rgba(236, 72, 153, 0.45)"
                          : "rgba(255, 255, 255, 0.08)"
                      }`,
                      background: isOverridden
                        ? "rgba(236, 72, 153, 0.08)"
                        : "rgba(255, 255, 255, 0.02)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 4,
                        fontSize: 12.5,
                      }}
                    >
                      <code>{param.id}</code>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span className="dash-muted">
                          {currentValue.toFixed(2)} ({param.min}..{param.max})
                        </span>
                        {isOverridden && (
                          <button
                            type="button"
                            className="dash-btn-secondary"
                            style={{ padding: "2px 8px", fontSize: 11 }}
                            onClick={() => {
                              setParameterOverrides((prev) => {
                                const next = { ...prev };
                                delete next[param.id];
                                return next;
                              });
                              if (inTauri) {
                                void emit(PET_EVENTS.RESET_PARAMETERS, {
                                  id: param.id,
                                }).catch(() => {});
                              }
                            }}
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="range"
                      min={param.min}
                      max={param.max}
                      step={step}
                      value={currentValue}
                      style={{ width: "100%" }}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value);
                        setParameterOverrides((prev) => ({
                          ...prev,
                          [param.id]: nextVal,
                        }));
                        if (inTauri) {
                          void emit(PET_EVENTS.SET_PARAMETER, {
                            id: param.id,
                            value: nextVal,
                          }).catch(() => {});
                        }
                      }}
                    />
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </section>
  );
}
export default EditorTab;
