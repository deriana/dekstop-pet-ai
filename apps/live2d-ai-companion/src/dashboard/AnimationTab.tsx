import type { PetOverlaySettings } from "../App";
import { CustomSelect } from "../components/CustomSelect";
import type { Live2DMotionEntry } from "../services/live2d";
import type { CharacterModelProfile } from "../types/character";
import {
  EMOTION_TAGS,
  resolveExpressionForEmotion,
  type EmotionTag,
} from "../utils/emotions";
import type { UiTranslations } from "../utils/i18n";

export interface AnimationTabProps {
  t: UiTranslations;
  language?: string;
  activeModel: CharacterModelProfile;
  expressions: string[];
  motions: Live2DMotionEntry[];
  activeExpression: string | null;
  testingEmotionTag: EmotionTag | null;
  setTestingEmotionTag: React.Dispatch<React.SetStateAction<EmotionTag | null>>;
  settings: PetOverlaySettings;
  emotionUiMeta: Record<EmotionTag, string>;
  patchPetSettings: (patch: Partial<PetOverlaySettings>) => void;
  triggerExpression: (name: string) => void;
  resetExpression: () => void;
  triggerMotion: (m: Live2DMotionEntry) => void;
  formatExpressionLabel: (name: string, model: CharacterModelProfile) => string;
  formatMotionLabel: (m: Live2DMotionEntry, model: CharacterModelProfile) => string;
  showToast: (msg: string) => void;
}

export function AnimationTab({
  t,
  language = "Indonesia",
  activeModel,
  expressions,
  motions,
  activeExpression,
  testingEmotionTag,
  setTestingEmotionTag,
  settings,
  emotionUiMeta,
  patchPetSettings,
  triggerExpression,
  resetExpression,
  triggerMotion,
  formatExpressionLabel,
  formatMotionLabel,
  showToast,
}: AnimationTabProps) {
  const isEn = language === "English";
  const isJp = language === "日本語";
  const pick = (id: string, en: string, jp: string) => (isEn ? en : isJp ? jp : id);

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h1>{t.sections.animation}</h1>
        <span className="dash-badge-live">{t.common.livePreview}</span>
      </div>

      <div className="dash-card">
        <h3>
          {t.tabs.animation.modesTitle} ({expressions.length})
        </h3>
        <p className="dash-muted">{t.tabs.animation.modesDesc}</p>
        <div className="dash-chip-grid">
          <button
            type="button"
            className={`dash-chip-btn ${activeExpression === null ? "is-active" : ""}`}
            onClick={resetExpression}
          >
            {t.tabs.animation.normalReset}
          </button>
          {expressions.map((exp) => (
            <button
              key={exp}
              type="button"
              className={`dash-chip-btn ${activeExpression === exp ? "is-active" : ""}`}
              onClick={() => triggerExpression(exp)}
            >
              {formatExpressionLabel(exp, activeModel)}
            </button>
          ))}
        </div>
      </div>

      <div className="dash-card">
        <div className="dash-card-head-row">
          <div>
            <h3 style={{ margin: 0 }}>
              Mapping Ekspresi AI &amp; Interaksi ({activeModel.name})
            </h3>
            <p className="dash-muted" style={{ margin: "4px 0 0" }}>
              Pilih ekspresi Live2D untuk tiap suasana hati AI dan reaksi saat pet diklik/dielus.
            </p>
          </div>
          <button
            type="button"
            className="dash-btn-secondary"
            onClick={() => {
              const nextMaps = { ...settings.modelExpressionMappings };
              delete nextMaps[activeModel.id];
              patchPetSettings({ modelExpressionMappings: nextMaps });
              showToast(`Mapping ekspresi ${activeModel.name} direset ke Auto`);
            }}
          >
            Reset Auto
          </button>
        </div>
        <div className="dash-emotion-list">
          {EMOTION_TAGS.map((tag) => {
            const emotionLabel = emotionUiMeta[tag];
            const currentMap = settings.modelExpressionMappings[activeModel.id] ?? {};
            const selectedVal = currentMap[tag] ?? "__auto__";
            const autoResolved = resolveExpressionForEmotion(
              tag,
              expressions,
              undefined,
              activeModel.emotionDefaults,
            );
            const autoLabel =
              autoResolved === "__reset__"
                ? "Normal (Reset)"
                : autoResolved
                  ? formatExpressionLabel(autoResolved, activeModel)
                  : pick("Belum ada cocok", "No match", "一致なし");
            const isTesting = testingEmotionTag === tag;
            return (
              <div key={tag} className="dash-emotion-row">
                <span className="dash-emotion-human">{emotionLabel}</span>

                <CustomSelect
                  ariaLabel={`Ekspresi untuk ${emotionLabel}`}
                  value={selectedVal}
                  onChange={(val) => {
                    const prevModelMap =
                      settings.modelExpressionMappings[activeModel.id] ?? {};
                    const nextModelMap = { ...prevModelMap };
                    if (val === "__auto__") {
                      delete nextModelMap[tag];
                    } else {
                      nextModelMap[tag] = val;
                    }
                    patchPetSettings({
                      modelExpressionMappings: {
                        ...settings.modelExpressionMappings,
                        [activeModel.id]: nextModelMap,
                      },
                    });
                  }}
                  options={[
                    { value: "__auto__", label: `Auto (${autoLabel})` },
                    { value: "__reset__", label: "Normal (Reset Default)" },
                    ...expressions.map((exp) => ({
                      value: exp,
                      label: formatExpressionLabel(exp, activeModel),
                      hint: exp !== formatExpressionLabel(exp, activeModel) ? exp : undefined,
                    })),
                  ]}
                />

                <button
                  type="button"
                  className={`dash-btn-test ${isTesting ? "is-testing" : ""}`}
                  onClick={() => {
                    setTestingEmotionTag(tag);
                    window.setTimeout(() => {
                      setTestingEmotionTag((cur) => (cur === tag ? null : cur));
                    }, 900);
                    const resolved = resolveExpressionForEmotion(
                      tag,
                      expressions,
                      currentMap,
                      activeModel.emotionDefaults,
                    );
                    if (resolved === "__reset__") {
                      resetExpression();
                    } else if (resolved) {
                      triggerExpression(resolved);
                    } else {
                      showToast(`Belum ada ekspresi cocok untuk ${emotionLabel}`);
                    }
                  }}
                >
                  <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor">
                    <polygon points="6 4 20 12 6 20 6 4" />
                  </svg>
                  <span>{isTesting ? t.common.active : pick("Tes", "Test", "テスト")}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="dash-card">
        <h3>
          {t.tabs.animation.motionsTitle} ({motions.length})
        </h3>
        <p className="dash-muted">{t.tabs.animation.motionsDesc}</p>
        <div className="dash-chip-grid">
          {motions.map((m) => (
            <button
              key={`${m.group}-${m.index}-${m.file}`}
              type="button"
              className="dash-chip-btn"
              onClick={() => triggerMotion(m)}
            >
              {formatMotionLabel(m, activeModel)}
            </button>
          ))}
        </div>
      </div>

      <div className="dash-card">
        <h3>{t.tabs.animation.autoTitle}</h3>
        <div className="dash-toggle-list">
          <label className="dash-switch-row">
            <div>
              <strong>{t.tabs.animation.autoModeLabel}</strong>
              <small>{t.tabs.animation.autoModeDesc}</small>
            </div>
            <input
              type="checkbox"
              checked={settings.autoExpression}
              onChange={(e) =>
                patchPetSettings({ autoExpression: e.target.checked })
              }
            />
          </label>
        </div>
      </div>
    </section>
  );
}
export default AnimationTab;
