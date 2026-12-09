import { useState } from "react";
import type { PetOverlaySettings } from "../App";
import type { UiTranslations } from "../utils/i18n";
import {
  compileSystemPromptFromPayload,
  PERSONA_PRESET_PAYLOADS,
  PERSONA_PROMPTS,
  type CustomPersonaItem,
  type PersonaPayload,
} from "../utils/storage";

type PersonaSubTab = "identity" | "traits" | "speech" | "json";

interface TagListEditorProps {
  label: string;
  hint?: string;
  items: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
}

function TagListEditor({
  label,
  hint,
  items,
  placeholder,
  onChange,
}: TagListEditorProps) {
  const [draft, setDraft] = useState("");

  const addItem = () => {
    const val = draft.trim();
    if (!val || items.includes(val)) return;
    onChange([...items, val]);
    setDraft("");
  };

  return (
    <div className="dash-card">
      <h3 style={{ marginBottom: hint ? 4 : 10 }}>{label}</h3>
      {hint && (
        <p className="dash-muted" style={{ marginBottom: 10 }}>
          {hint}
        </p>
      )}
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addItem();
            }
          }}
          placeholder={placeholder}
          style={{
            flex: 1,
            padding: "7px 10px",
            borderRadius: 8,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "rgba(0,0,0,0.18)",
            color: "inherit",
            fontSize: 12.5,
          }}
        />
        <button
          type="button"
          className="dash-btn-secondary"
          disabled={!draft.trim()}
          onClick={addItem}
        >
          + Tambah
        </button>
      </div>
      {items.length === 0 ? (
        <p className="dash-muted" style={{ fontSize: 12, margin: 0 }}>
          Belum ada item.
        </p>
      ) : (
        <div className="dash-chip-grid">
          {items.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="dash-chip-btn"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "default" }}
            >
              <span>{item}</span>
              <button
                type="button"
                aria-label={`Hapus ${item}`}
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#f87171",
                  cursor: "pointer",
                  padding: 0,
                  fontSize: 13,
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

interface PersonaTabProps {
  t: UiTranslations;
  title: string;
  settings: PetOverlaySettings;
  patchPetSettings: (patch: Partial<PetOverlaySettings>) => void;
  showToast: (msg: string) => void;
}

export function PersonaTab({
  t,
  title,
  settings,
  patchPetSettings,
  showToast,
}: PersonaTabProps) {
  const [subTab, setSubTab] = useState<PersonaSubTab>("identity");
  const [newPresetName, setNewPresetName] = useState("");
  const [newExUser, setNewExUser] = useState("");
  const [newExAssistant, setNewExAssistant] = useState("");

  const pp = settings.personaPayload;

  const updatePayload = (next: PersonaPayload) => {
    patchPetSettings({
      personaPayload: next,
      systemPrompt: compileSystemPromptFromPayload(next),
    });
  };

  const applyPreset = (name: string) => {
    const presetPayload = PERSONA_PRESET_PAYLOADS[name] ?? pp;
    patchPetSettings({
      personaPreset: name,
      personaPayload: presetPayload,
      systemPrompt: PERSONA_PROMPTS[name] ?? compileSystemPromptFromPayload(presetPayload),
    });
  };

  const applyCustomPreset = (cp: CustomPersonaItem) => {
    patchPetSettings({
      personaPreset: cp.name,
      systemPrompt: cp.prompt,
      ...(cp.payload ? { personaPayload: cp.payload } : {}),
    });
  };

  const exportPayload = {
    persona_id: pp.persona_id,
    identity: pp.identity,
    personality: pp.personality,
    speech_style: pp.speech_style,
    example_dialogue: pp.example_dialogue,
    companion_runtime: {
      temperature: pp.temperature,
      maxTokens: pp.maxTokens,
      greetingMessage: pp.greetingMessage,
    },
  };

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h1>{title}</h1>
        <span className="dash-badge-live">
          {settings.personaPluginEnabled
            ? `${pp.identity.name} • ${pp.identity.archetype}`
            : "Default Model (Persona OFF)"}
        </span>
      </div>

      <div className="dash-card" style={{ marginBottom: 14 }}>
        <label
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            cursor: "pointer",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <strong style={{ fontSize: 13.5 }}>
              Aktifkan Plugin Persona (Custom System Prompt)
            </strong>
            <span className="dash-muted" style={{ fontSize: 12 }}>
              {settings.personaPluginEnabled
                ? "Aktif: Ruriru mengirim system prompt persona di bawah ke AI."
                : "Nonaktif (Default): Tidak memaksakan persona. AI mengikuti karakter/Modelfile bawaan modelnya sendiri (cocok untuk model fine-tuned / multi-persona). Bahasa respons TTS tetap mengikuti pengaturan Bahasa Respons AI."}
            </span>
          </div>
          <span className="settings-switch">
            <input
              type="checkbox"
              checked={settings.personaPluginEnabled}
              onChange={(e) => {
                const enabled = e.target.checked;
                patchPetSettings({ personaPluginEnabled: enabled });
                showToast(
                  enabled
                    ? "Plugin Persona diaktifkan"
                    : "Plugin Persona dimatikan (menggunakan default model)",
                );
              }}
            />
            <span className="settings-switch-track" aria-hidden="true" />
          </span>
        </label>
      </div>

      <div
        style={{
          opacity: settings.personaPluginEnabled ? 1 : 0.45,
          pointerEvents: settings.personaPluginEnabled ? "auto" : "none",
          transition: "opacity 0.15s ease",
        }}
        aria-disabled={!settings.personaPluginEnabled}
      >
      <div className="dash-subtabs">
        {(
          [
            ["identity", t.personaSubtabs.identity],
            ["traits", t.personaSubtabs.traits],
            ["speech", t.personaSubtabs.speech],
            ["json", t.personaSubtabs.json],
          ] as Array<[PersonaSubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`dash-subtab ${subTab === id ? "is-active" : ""}`}
            onClick={() => setSubTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === "identity" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="dash-card">
            <h3>Preset Persona (Tersimpan di SQLite)</h3>
            <div className="dash-chip-grid" style={{ marginBottom: 14 }}>
              {Object.keys(PERSONA_PROMPTS).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`dash-chip-btn ${settings.personaPreset === p ? "is-active" : ""}`}
                  onClick={() => applyPreset(p)}
                >
                  {p}
                </button>
              ))}
              {settings.customPersonas.map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  className={`dash-chip-btn ${
                    settings.personaPreset === cp.name ? "is-active" : ""
                  }`}
                  onClick={() => applyCustomPreset(cp)}
                >
                  ★ {cp.name}
                </button>
              ))}
            </div>

            <div className="dash-grid-2">
              <label className="dash-field">
                <span>Persona ID</span>
                <input
                  type="text"
                  value={pp.persona_id}
                  onChange={(e) => updatePayload({ ...pp, persona_id: e.target.value })}
                  placeholder="tsundere_assistant_01"
                />
              </label>
              <label className="dash-field">
                <span>Nama Karakter (identity.name)</span>
                <input
                  type="text"
                  value={pp.identity.name}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      identity: { ...pp.identity, name: e.target.value },
                    })
                  }
                  placeholder="Aira / Ruriru"
                />
              </label>
              <label className="dash-field">
                <span>Peran (identity.role)</span>
                <input
                  type="text"
                  value={pp.identity.role}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      identity: { ...pp.identity, role: e.target.value },
                    })
                  }
                  placeholder="Asisten AI & Teman Ngoding"
                />
              </label>
              <label className="dash-field">
                <span>Archetype (identity.archetype)</span>
                <input
                  type="text"
                  value={pp.identity.archetype}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      identity: { ...pp.identity, archetype: e.target.value },
                    })
                  }
                  placeholder="Tsundere / Kuudere / Playful"
                />
              </label>
              <label className="dash-field">
                <span>Temperature ({pp.temperature.toFixed(2)})</span>
                <input
                  type="range"
                  min="0"
                  max="1.5"
                  step="0.05"
                  value={pp.temperature}
                  onChange={(e) =>
                    updatePayload({ ...pp, temperature: Number(e.target.value) })
                  }
                />
              </label>
              <label className="dash-field">
                <span>Max Tokens</span>
                <input
                  type="number"
                  min={64}
                  max={2048}
                  step={32}
                  value={pp.maxTokens}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      maxTokens: Math.max(64, Math.min(2048, Number(e.target.value) || 256)),
                    })
                  }
                />
              </label>
            </div>

            <label className="dash-field" style={{ marginTop: 12 }}>
              <span>Sapaan Pembuka (Startup Greeting)</span>
              <input
                type="text"
                value={pp.greetingMessage}
                onChange={(e) => updatePayload({ ...pp, greetingMessage: e.target.value })}
              />
            </label>
          </div>

          <div className="dash-card">
            <h3>Simpan sebagai Preset Custom</h3>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              <input
                type="text"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                placeholder="Nama preset baru (misal: Aira Tsundere)..."
                style={{
                  flex: 1,
                  minWidth: 200,
                  padding: "7px 10px",
                  borderRadius: 8,
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "rgba(0,0,0,0.18)",
                  color: "inherit",
                }}
              />
              <button
                type="button"
                className="dash-btn-primary"
                disabled={!newPresetName.trim()}
                onClick={() => {
                  const name = newPresetName.trim();
                  const compiled = compileSystemPromptFromPayload(pp);
                  const item: CustomPersonaItem = {
                    id: `persona-${Date.now()}`,
                    name,
                    prompt: compiled,
                    payload: pp,
                  };
                  patchPetSettings({
                    personaPreset: name,
                    systemPrompt: compiled,
                    customPersonas: [...settings.customPersonas, item],
                  });
                  setNewPresetName("");
                  showToast(`Persona "${name}" disimpan ke SQLite`);
                }}
              >
                {t.labels.savePreset}
              </button>
            </div>

            {settings.customPersonas.length > 0 && (
              <div className="dash-toggle-list">
                {settings.customPersonas.map((cp) => (
                  <div key={cp.id} className="dash-switch-row" style={{ gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 180 }}>
                      <strong>★ {cp.name}</strong>
                      <small>
                        {cp.payload
                          ? `${cp.payload.identity.name} (${cp.payload.identity.archetype}) • ${cp.payload.personality.core_traits.slice(0, 3).join(", ")}`
                          : cp.prompt.slice(0, 75)}
                      </small>
                    </div>
                    <div className="dash-row-actions">
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        style={{ padding: "4px 10px", fontSize: 12 }}
                        onClick={() => applyCustomPreset(cp)}
                      >
                        {t.common.use}
                      </button>
                      <button
                        type="button"
                        className="dash-btn-danger"
                        style={{ padding: "4px 10px", fontSize: 12 }}
                        onClick={() => {
                          patchPetSettings({
                            customPersonas: settings.customPersonas.filter((x) => x.id !== cp.id),
                          });
                          showToast(`Persona "${cp.name}" dihapus`);
                        }}
                      >
                        {t.common.delete}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === "traits" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <TagListEditor
            label="Sifat Inti (personality.core_traits)"
            hint="Karakteristik utama kepribadian, misal: ketus, gampang gengsi, perfeksionis, diam-diam peduli."
            items={pp.personality.core_traits}
            placeholder="Tambah sifat inti..."
            onChange={(next) =>
              updatePayload({
                ...pp,
                personality: { ...pp.personality, core_traits: next },
              })
            }
          />
          <TagListEditor
            label="Pemicu Mode Ramah / Peduli (personality.dere_triggers)"
            hint="Situasi yang membuat karakter melunak atau lebih perhatian."
            items={pp.personality.dere_triggers}
            placeholder="Misal: user begadang atau kelelahan..."
            onChange={(next) =>
              updatePayload({
                ...pp,
                personality: { ...pp.personality, dere_triggers: next },
              })
            }
          />
          <TagListEditor
            label="Pemicu Mode Ketus / Gengsi (personality.tsun_triggers)"
            hint="Situasi yang memicu respons tajam, defensif, atau menggoda balik."
            items={pp.personality.tsun_triggers}
            placeholder="Misal: user menanyakan hal dasar..."
            onChange={(next) =>
              updatePayload({
                ...pp,
                personality: { ...pp.personality, tsun_triggers: next },
              })
            }
          />
        </div>
      )}

      {subTab === "speech" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="dash-card">
            <h3>Gaya Bahasa (speech_style)</h3>
            <div className="dash-grid-2">
              <label className="dash-field">
                <span>Bahasa (speech_style.language)</span>
                <input
                  type="text"
                  value={pp.speech_style.language}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      speech_style: { ...pp.speech_style, language: e.target.value },
                    })
                  }
                  placeholder="id-ID"
                />
              </label>
              <label className="dash-field">
                <span>Nada Bicara (speech_style.tone)</span>
                <input
                  type="text"
                  value={pp.speech_style.tone}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      speech_style: { ...pp.speech_style, tone: e.target.value },
                    })
                  }
                  placeholder="kasual, tajam, sedikit defensif"
                />
              </label>
              <label className="dash-field">
                <span>Kata Ganti Diri (pronouns.self)</span>
                <input
                  type="text"
                  value={pp.speech_style.pronouns.self}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      speech_style: {
                        ...pp.speech_style,
                        pronouns: { ...pp.speech_style.pronouns, self: e.target.value },
                      },
                    })
                  }
                  placeholder="aku"
                />
              </label>
              <label className="dash-field">
                <span>Kata Ganti User (pronouns.user)</span>
                <input
                  type="text"
                  value={pp.speech_style.pronouns.user}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      speech_style: {
                        ...pp.speech_style,
                        pronouns: { ...pp.speech_style.pronouns, user: e.target.value },
                      },
                    })
                  }
                  placeholder="kamu"
                />
              </label>
            </div>
          </div>

          <TagListEditor
            label="Kalimat Khas (speech_style.catchphrases)"
            items={pp.speech_style.catchphrases}
            placeholder="Misal: Bukan karena aku peduli ya!"
            onChange={(next) =>
              updatePayload({
                ...pp,
                speech_style: { ...pp.speech_style, catchphrases: next },
              })
            }
          />

          <TagListEditor
            label="Batasan Gaya Bicara (speech_style.constraints)"
            items={pp.speech_style.constraints}
            placeholder="Misal: Jangan gunakan bahasa formal seperti customer service"
            onChange={(next) =>
              updatePayload({
                ...pp,
                speech_style: { ...pp.speech_style, constraints: next },
              })
            }
          />

          <div className="dash-card">
            <h3>Contoh Dialog (example_dialogue)</h3>
            <div className="dash-form-stack" style={{ marginBottom: 12 }}>
              <label className="dash-field">
                <span>Pesan User</span>
                <input
                  type="text"
                  value={newExUser}
                  onChange={(e) => setNewExUser(e.target.value)}
                  placeholder="Bantu cek kenapa kode ini error."
                />
              </label>
              <label className="dash-field">
                <span>Balasan Assistant</span>
                <textarea
                  rows={2}
                  value={newExAssistant}
                  onChange={(e) => setNewExAssistant(e.target.value)}
                  placeholder="Hah? Gini doang masa gak kelihatan sih?..."
                />
              </label>
              <div>
                <button
                  type="button"
                  className="dash-btn-secondary"
                  disabled={!newExUser.trim() || !newExAssistant.trim()}
                  onClick={() => {
                    updatePayload({
                      ...pp,
                      example_dialogue: [
                        ...pp.example_dialogue,
                        { user: newExUser.trim(), assistant: newExAssistant.trim() },
                      ],
                    });
                    setNewExUser("");
                    setNewExAssistant("");
                  }}
                >
                  + Tambah Contoh Dialog
                </button>
              </div>
            </div>

            {pp.example_dialogue.map((ex, idx) => (
              <div
                key={idx}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.08)",
                  marginBottom: 8,
                  fontSize: 12.5,
                }}
              >
                <div style={{ marginBottom: 4 }}>
                  <strong>User:</strong> {ex.user}
                </div>
                <div style={{ marginBottom: 6 }}>
                  <strong>{pp.identity.name}:</strong> {ex.assistant}
                </div>
                <button
                  type="button"
                  className="dash-btn-danger"
                  style={{ padding: "3px 8px", fontSize: 11 }}
                  onClick={() =>
                    updatePayload({
                      ...pp,
                      example_dialogue: pp.example_dialogue.filter((_, i) => i !== idx),
                    })
                  }
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "json" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="dash-card">
            <div className="dash-card-head-row">
              <div>
                <h3 style={{ margin: 0 }}>System Prompt Terkompilasi</h3>
                <p className="dash-muted" style={{ margin: "4px 0 0" }}>
                  Generate otomatis dari seluruh payload sifat di atas, atau edit manual.
                </p>
              </div>
              <button
                type="button"
                className="dash-btn-primary"
                onClick={() => {
                  const compiled = compileSystemPromptFromPayload(pp);
                  patchPetSettings({ systemPrompt: compiled });
                  showToast("System Prompt di-generate dari Persona Payload");
                }}
              >
                {t.labels.generatePrompt}
              </button>
            </div>
            <label className="dash-field">
              <textarea
                rows={6}
                value={settings.systemPrompt}
                onChange={(e) => patchPetSettings({ systemPrompt: e.target.value })}
              />
            </label>
          </div>

          <div className="dash-card">
            <div className="dash-card-head-row">
              <h3 style={{ margin: 0 }}>JSON Payload Preview</h3>
              <button
                type="button"
                className="dash-btn-secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(JSON.stringify(exportPayload, null, 2));
                    showToast("JSON Payload disalin ke clipboard");
                  } catch {
                    showToast("Gagal menyalin JSON Payload");
                  }
                }}
              >
                {t.labels.copyJson}
              </button>
            </div>
            <pre
              style={{
                margin: 0,
                padding: 12,
                borderRadius: 10,
                background: "#0b0f17",
                color: "#93c5fd",
                border: "1px solid rgba(255,255,255,0.1)",
                fontSize: 11.5,
                overflowX: "auto",
              }}
            >
              {JSON.stringify(exportPayload, null, 2)}
            </pre>
          </div>
        </div>
      )}
      </div>
    </section>
  );
}
