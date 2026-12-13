import { invoke } from "@tauri-apps/api/core";
import type { PetOverlaySettings } from "../App";
import type { UiTranslations } from "../utils/i18n";

export interface EnvironmentTabProps {
  t: UiTranslations;
  inTauri: boolean;
  settings: PetOverlaySettings;
  patchPetSettings: (patch: Partial<PetOverlaySettings>) => void;
  showToast: (msg: string) => void;
}

export function EnvironmentTab({
  t,
  inTauri,
  settings,
  patchPetSettings,
  showToast,
}: EnvironmentTabProps) {
  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h1>{t.sections.environment}</h1>
        <span className="dash-badge-live">{t.common.active}</span>
      </div>

      <div className="dash-card">
        <div className="dash-toggle-list">
          <label className="dash-switch-row">
            <div>
              <strong>{t.tabs.environment.snapTaskbarTitle}</strong>
              <small>{t.tabs.environment.snapTaskbarDesc}</small>
            </div>
            <input
              type="checkbox"
              checked={settings.snapToTaskbar}
              onChange={async (e) => {
                const enabled = e.target.checked;
                patchPetSettings({ snapToTaskbar: enabled });
                if (enabled && inTauri) {
                  try {
                    const pos = await invoke<[number, number] | null>("snap_pet_to_taskbar");
                    if (pos) {
                      patchPetSettings({ petPosition: { x: pos[0], y: pos[1] } });
                      showToast("Pet di-snap tepat di atas taskbar");
                    }
                  } catch {
                    // Ignore on Wayland
                  }
                }
              }}
            />
          </label>
          <div className="dash-table-row" style={{ marginTop: 8 }}>
            <span>
              {t.tabs.environment.lastPosLabel}{" "}
              <code>
                {settings.petPosition
                  ? `X=${settings.petPosition.x}, Y=${settings.petPosition.y}`
                  : "Default"}
              </code>
            </span>
            <div className="dash-row-actions">
              <button
                type="button"
                className="dash-btn-secondary"
                style={{ padding: "4px 10px", fontSize: 12 }}
                onClick={async () => {
                  if (!inTauri) return;
                  try {
                    const pos = await invoke<[number, number] | null>("snap_pet_to_taskbar");
                    if (pos) {
                      patchPetSettings({ petPosition: { x: pos[0], y: pos[1] } });
                      showToast(`Snap ke taskbar (${pos[0]}, ${pos[1]})`);
                    } else {
                      showToast("Posisi jendela dikontrol compositor di Linux/Wayland");
                    }
                  } catch {
                    showToast("Gagal snap ke taskbar");
                  }
                }}
              >
                {t.labels.snapNow}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
export default EnvironmentTab;
