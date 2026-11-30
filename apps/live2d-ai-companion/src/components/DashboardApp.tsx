import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import type { PetOverlaySettings } from "../App";
import { isTauriRuntime } from "../hooks/useWindowInteraction";
import type { Live2DMotionEntry } from "../services/live2d";
import type { CharacterModelProfile, Live2DLoadState } from "../types/character";
import { pickRandom } from "../utils/animation";
import {
  MOCK_COMPANION_REPLIES,
  PET_EVENTS,
} from "../utils/constants";
import {
  createCustomModelProfile,
  DEFAULT_MODEL_ID,
  getAllModels,
  resolveActiveModel,
} from "../utils/models";
import {
  clearPersistedState,
  INITIAL_PET_SETTINGS,
  loadPersistedState,
  savePersistedState,
} from "../utils/storage";

type SidebarTab =
  | "library"
  | "animation"
  | "chat"
  | "voice"
  | "environment"
  | "settings"
  | "editor";

type ChatSubTab =
  | "chat"
  | "display"
  | "apikey"
  | "memory"
  | "persona"
  | "reactions";

interface MockLogMessage {
  id: string;
  sender: "user" | "pet";
  text: string;
}

function formatExpressionLabel(
  name: string,
  model: CharacterModelProfile,
): string {
  return model.expressionLabels?.[name] ?? name;
}

function formatMotionLabel(
  entry: Live2DMotionEntry,
  model: CharacterModelProfile,
): string {
  return (
    model.motionLabels?.[entry.file] ??
    entry.file.replace(/\.motion3\.json$/i, "")
  );
}

const INITIAL_MOCK_CHAT: MockLogMessage[] = [
  {
    id: "m-1",
    sender: "user",
    text: "*menyapa karakter di desktop*",
  },
  {
    id: "m-2",
    sender: "pet",
    text: "Kyaa!? Halo! Aku udah siap nemenin kamu di desktop nih~ (Mode Mock UI aktif, coba ketik pesan atau pilih ekspresi di tab Animasi!)",
  },
];

export function DashboardApp() {
  const inTauri = isTauriRuntime();

  const [activeTab, setActiveTab] = useState<SidebarTab>("chat");
  const [chatSubTab, setChatSubTab] = useState<ChatSubTab>("chat");

  const [initialPersisted] = useState(() => loadPersistedState());

  // Live synced state with Pet Overlay window
  const [petVisible, setPetVisible] = useState<boolean>(true);
  const [settings, setSettings] = useState<PetOverlaySettings>(
    () => initialPersisted.settings,
  );
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => initialPersisted.selectedModelId,
  );
  const [customModels, setCustomModels] = useState<CharacterModelProfile[]>(
    () => initialPersisted.customModels,
  );
  const [expressions, setExpressions] = useState<string[]>([]);
  const [motions, setMotions] = useState<Live2DMotionEntry[]>([]);
  const [parametersCount, setParametersCount] = useState<number>(0);
  const [modelLoadState, setModelLoadState] = useState<Live2DLoadState>("idle");
  const [activeExpression, setActiveExpression] = useState<string | null>(
    () => initialPersisted.activeExpression,
  );

  // Add Custom Model inline form
  const [showAddModel, setShowAddModel] = useState<boolean>(false);
  const [newModelName, setNewModelName] = useState<string>("");
  const [newModelUrl, setNewModelUrl] = useState<string>("");

  const allModels = getAllModels(customModels);
  const activeModel = resolveActiveModel(allModels, selectedModelId);

  // Mock UI state for rich preview tabs
  const [language, setLanguage] = useState<string>(() => initialPersisted.language);
  const [chatMessages, setChatMessages] = useState<MockLogMessage[]>(INITIAL_MOCK_CHAT);
  const [chatDraft, setChatDraft] = useState<string>("");
  const [translateEnabled, setTranslateEnabled] = useState<boolean>(true);

  const [mockProvider, setMockProvider] = useState<string>("Ollama (Lokal)");
  const [mockPersonaPreset, setMockPersonaPreset] = useState<string>("Playful");
  const [mockTtsEngine, setMockTtsEngine] = useState<string>("VOICEVOX (Mock)");
  const [mockTtsSpeed, setMockTtsSpeed] = useState<number>(1.0);
  const [mockTtsPitch, setMockTtsPitch] = useState<number>(0.0);
  const [mockAutoHideFullscreen, setMockAutoHideFullscreen] = useState<boolean>(true);
  const [mockWindStrength, setMockWindStrength] = useState<number>(0.35);
  const [mockFpsCap, setMockFpsCap] = useState<string>("60 FPS");
  const [mockStartup, setMockStartup] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2400);
  }, []);

  const patchPetSettings = useCallback(
    (patch: Partial<PetOverlaySettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        savePersistedState({ settings: next });
        return next;
      });
      if (!inTauri) return;

      void emit(PET_EVENTS.SETTINGS_PATCH, patch).catch(() => {});

      if (typeof patch.characterScale === "number") {
        void invoke("set_window_scale", { scale: patch.characterScale }).catch(() => {});
      }
      if (typeof patch.alwaysOnTop === "boolean") {
        void invoke("set_always_on_top", { alwaysOnTop: patch.alwaysOnTop }).catch(() => {});
      }
      if (typeof patch.clickThrough === "boolean") {
        void invoke("set_ignore_cursor", { ignore: patch.clickThrough }).catch(() => {});
      }
    },
    [inTauri],
  );

  const togglePetVisible = useCallback(
    (next: boolean) => {
      setPetVisible(next);
      if (inTauri) {
        void invoke("set_pet_visible", { visible: next })
          .then(() => {
            showToast(next ? "Karakter ditampilkan kembali" : "Karakter disembunyikan");
          })
          .catch(() => {});
      }
    },
    [inTauri, showToast],
  );

  const switchModel = useCallback(
    (modelId: string, nextCustomModels?: CharacterModelProfile[]) => {
      const merged = getAllModels(nextCustomModels ?? customModels);
      const target = resolveActiveModel(merged, modelId);

      setSelectedModelId(target.id);
      setActiveExpression(null);
      if (nextCustomModels) {
        setCustomModels(nextCustomModels);
      }

      savePersistedState({
        selectedModelId: target.id,
        activeExpression: null,
        ...(nextCustomModels ? { customModels: nextCustomModels } : {}),
      });

      if (inTauri) {
        void emit(PET_EVENTS.SWITCH_MODEL, {
          modelId: target.id,
          ...(nextCustomModels ? { customModels: nextCustomModels } : {}),
        }).catch(() => {});
      }

      showToast(`Model diganti ke "${target.name}"`);
    },
    [customModels, inTauri, showToast],
  );

  const handleAddCustomModel = useCallback(() => {
    const profile = createCustomModelProfile(newModelName, newModelUrl);
    if (!profile) {
      showToast("Isi nama karakter dan path/URL .model3.json terlebih dahulu");
      return;
    }
    const nextCustom = [...customModels, profile];
    setNewModelName("");
    setNewModelUrl("");
    setShowAddModel(false);
    switchModel(profile.id, nextCustom);
  }, [customModels, newModelName, newModelUrl, showToast, switchModel]);

  const handleRemoveCustomModel = useCallback(
    (modelId: string) => {
      const nextCustom = customModels.filter((m) => m.id !== modelId);
      const nextSelected =
        selectedModelId === modelId ? DEFAULT_MODEL_ID : selectedModelId;
      setCustomModels(nextCustom);
      if (selectedModelId === modelId) {
        switchModel(nextSelected, nextCustom);
      } else {
        savePersistedState({ customModels: nextCustom });
        if (inTauri) {
          void emit(PET_EVENTS.SWITCH_MODEL, {
            modelId: nextSelected,
            customModels: nextCustom,
          }).catch(() => {});
        }
        showToast("Model custom dihapus");
      }
    },
    [customModels, inTauri, selectedModelId, showToast, switchModel],
  );

  const triggerExpression = useCallback(
    (name: string) => {
      setActiveExpression(name);
      savePersistedState({ activeExpression: name });
      if (inTauri) {
        void emit(PET_EVENTS.TRIGGER_EXPRESSION, { name }).catch(() => {});
      }
      showToast(`Mode "${formatExpressionLabel(name, activeModel)}" diaktifkan`);
    },
    [activeModel, inTauri, showToast],
  );

  const resetExpression = useCallback(() => {
    setActiveExpression(null);
    savePersistedState({ activeExpression: null });
    if (inTauri) {
      void emit(PET_EVENTS.RESET_EXPRESSION).catch(() => {});
    }
    showToast("Karakter dikembalikan ke mode Normal");
  }, [inTauri, showToast]);

  const triggerMotion = useCallback(
    (entry: Live2DMotionEntry) => {
      if (inTauri) {
        void emit(PET_EVENTS.TRIGGER_MOTION, {
          group: entry.group,
          index: entry.index,
        }).catch(() => {});
      }
      showToast(`Animasi "${formatMotionLabel(entry, activeModel)}" diputar`);
    },
    [activeModel, inTauri, showToast],
  );

  const sendMockChat = useCallback(() => {
    const text = chatDraft.trim();
    if (!text) return;

    const reply = pickRandom(MOCK_COMPANION_REPLIES);
    setChatMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: "user", text },
      { id: `p-${Date.now() + 1}`, sender: "pet", text: reply },
    ]);
    setChatDraft("");

    if (inTauri) {
      void emit(PET_EVENTS.MOCK_USER_SEND, { text, reply }).catch(() => {});
    }
  }, [chatDraft, inTauri]);

  // Listen to state & mock chat sync from the Pet Overlay window
  useEffect(() => {
    if (!inTauri) return;
    const unlisteners: Array<() => void> = [];

    listen<{
      selectedModelId?: string;
      customModels?: CharacterModelProfile[];
      expressions?: string[];
      motions?: Live2DMotionEntry[];
      parametersCount?: number;
      loadState?: Live2DLoadState;
      activeExpression?: string | null;
      settings?: PetOverlaySettings;
    }>(PET_EVENTS.STATE_SYNC, (e) => {
      if (e.payload?.selectedModelId) {
        setSelectedModelId(e.payload.selectedModelId);
      }
      if (Array.isArray(e.payload?.customModels)) {
        setCustomModels(e.payload.customModels);
      }
      if (Array.isArray(e.payload?.expressions)) {
        setExpressions(e.payload.expressions);
      }
      if (Array.isArray(e.payload?.motions)) {
        setMotions(e.payload.motions);
      }
      if (typeof e.payload?.parametersCount === "number") {
        setParametersCount(e.payload.parametersCount);
      }
      if (e.payload?.loadState) {
        setModelLoadState(e.payload.loadState);
      }
      if (e.payload?.activeExpression !== undefined) {
        setActiveExpression(e.payload.activeExpression);
      }
      if (e.payload?.settings) {
        setSettings(e.payload.settings);
      }
    }).then((fn) => unlisteners.push(fn));

    listen<boolean>("click-through-changed", (e) => {
      setSettings((prev) => ({ ...prev, clickThrough: Boolean(e.payload) }));
    }).then((fn) => unlisteners.push(fn));

    listen<boolean>("always-on-top-changed", (e) => {
      setSettings((prev) => ({ ...prev, alwaysOnTop: Boolean(e.payload) }));
    }).then((fn) => unlisteners.push(fn));

    listen<boolean>("pet-visibility-changed", (e) => {
      setPetVisible(Boolean(e.payload));
    }).then((fn) => unlisteners.push(fn));

    void invoke<boolean>("is_pet_visible")
      .then((visible) => setPetVisible(Boolean(visible)))
      .catch(() => {});

    listen<{ userText: string; replyText: string }>(PET_EVENTS.MOCK_SPEAK, (e) => {
      if (e.payload?.userText && e.payload?.replyText) {
        setChatMessages((prev) => [
          ...prev,
          { id: `u-${Date.now()}`, sender: "user", text: e.payload.userText },
          { id: `p-${Date.now() + 1}`, sender: "pet", text: e.payload.replyText },
        ]);
      }
    }).then((fn) => unlisteners.push(fn));

    void emit(PET_EVENTS.REQUEST_STATE).catch(() => {});

    return () => {
      for (const fn of unlisteners) fn();
    };
  }, [inTauri]);

  useEffect(() => {
    savePersistedState({ language });
  }, [language]);

  const navItems: Array<{ id: SidebarTab; label: string; badge?: string }> = [
    { id: "library", label: "Character Library" },
    { id: "animation", label: "Animasi" },
    { id: "chat", label: "Chat", badge: "Mock" },
    { id: "voice", label: "Voice & Lip Sync", badge: "Mock" },
    { id: "environment", label: "Environment", badge: "Mock" },
    { id: "settings", label: "Settings" },
    { id: "editor", label: "Live2D Editor", badge: "Mock" },
  ];

  return (
    <div className="dash-shell">
      {/* Top Bar — inspired by Miri */}
      <header className="dash-topbar">
        <div className="dash-topbar-left">
          <label className="dash-inline-field">
            <span>Karakter:</span>
            <select
              value={activeModel.id}
              onChange={(e) => switchModel(e.target.value)}
            >
              {allModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.source === "custom" ? `Custom • ${m.name}` : m.name}
                </option>
              ))}
            </select>
          </label>

          <label className="dash-check">
            <input
              type="checkbox"
              checked={petVisible}
              onChange={(e) => togglePetVisible(e.target.checked)}
            />
            <span>Tampilkan karakter</span>
          </label>

          {!petVisible && (
            <button
              type="button"
              className="dash-btn-reopen"
              onClick={() => togglePetVisible(true)}
            >
              Munculkan Pet
            </button>
          )}

          <label className="dash-check">
            <input
              type="checkbox"
              checked={settings.alwaysOnTop}
              onChange={(e) => patchPetSettings({ alwaysOnTop: e.target.checked })}
            />
            <span>Selalu di atas jendela lain</span>
          </label>
        </div>

        <div className="dash-topbar-right">
          <span className="dash-pill-badge">Prototype Mock UI</span>
          <select
            className="dash-lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Bahasa"
          >
            <option value="Indonesia">Indonesia</option>
            <option value="English">English</option>
            <option value="日本語">日本語</option>
          </select>
        </div>
      </header>

      <div className="dash-body">
        {/* Left Navigation Sidebar */}
        <aside className="dash-sidebar">
          <nav className="dash-nav">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`dash-nav-item ${activeTab === item.id ? "is-active" : ""}`}
                onClick={() => setActiveTab(item.id)}
              >
                <span>{item.label}</span>
                {item.badge && <em className="dash-nav-tag">{item.badge}</em>}
              </button>
            ))}
          </nav>

          <div className="dash-sidebar-footer">
            <button
              type="button"
              className="dash-footer-btn"
              onClick={() => showToast("Versi 0.1.0 — Prototype Monorepo (Live2D + Mock UI)")}
            >
              Pembaruan
            </button>
            <div className="dash-fps-row">
              <i className="dash-dot-green" />
              <span>{mockFpsCap} • Tauri v2</span>
            </div>
          </div>
        </aside>

        {/* Main Workspace Panel */}
        <main className="dash-content">
          {toastMsg && <div className="dash-toast">{toastMsg}</div>}

          {/* TAB 1: CHARACTER LIBRARY */}
          {activeTab === "library" && (
            <section className="dash-section">
              <div className="dash-section-head">
                <h1>Character Library</h1>
                <button
                  type="button"
                  className="dash-btn-primary"
                  onClick={() => setShowAddModel((v) => !v)}
                >
                  {showAddModel ? "Tutup Form" : "+ Tambah Model Custom"}
                </button>
              </div>

              {showAddModel && (
                <div className="dash-card">
                  <h3>Tambah Slot Model Live2D</h3>
                  <p className="dash-muted">
                    Taruh folder model Cubism 3/4/5 di <code>public/models/&lt;folder&gt;/</code>{" "}
                    lalu masukkan path <code>.model3.json</code>-nya di sini (struktur ini juga
                    siap untuk upload <code>.zip</code> nanti).
                  </p>
                  <div className="dash-form-stack">
                    <label className="dash-field">
                      <span>Nama Karakter</span>
                      <input
                        type="text"
                        value={newModelName}
                        onChange={(e) => setNewModelName(e.target.value)}
                        placeholder="Contoh: Kamiyahakuko / Azur Lane Belfast"
                      />
                    </label>
                    <label className="dash-field">
                      <span>Path / URL Manifest (.model3.json)</span>
                      <input
                        type="text"
                        value={newModelUrl}
                        onChange={(e) => setNewModelUrl(e.target.value)}
                        placeholder="/models/nama-folder/character.model3.json"
                      />
                    </label>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        className="dash-btn-primary"
                        onClick={handleAddCustomModel}
                      >
                        Simpan & Aktifkan
                      </button>
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        onClick={() => setShowAddModel(false)}
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                </div>
              )}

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
                  {motions.length} motion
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
                    <select
                      value={activeExpression ?? "__normal__"}
                      onChange={(e) => {
                        if (e.target.value === "__normal__") {
                          resetExpression();
                        } else {
                          triggerExpression(e.target.value);
                        }
                      }}
                    >
                      <option value="__normal__">Normal (Default)</option>
                      {expressions.map((exp) => (
                        <option key={exp} value={exp}>
                          {formatExpressionLabel(exp, activeModel)}
                        </option>
                      ))}
                    </select>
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
          )}

          {/* TAB 2: ANIMASI */}
          {activeTab === "animation" && (
            <section className="dash-section">
              <div className="dash-section-head">
                <h1>Mode, Ekspresi & Animasi</h1>
                <span className="dash-badge-live">Live Control</span>
              </div>

              <div className="dash-card">
                <h3>Mode & Properti Karakter ({expressions.length})</h3>
                <p className="dash-muted">
                  Ganti pose, properti (seperti bantal / tongkat bendera), atau ekspresi karakter
                  secara langsung.
                </p>
                <div className="dash-chip-grid">
                  <button
                    type="button"
                    className={`dash-chip-btn ${activeExpression === null ? "is-active" : ""}`}
                    onClick={resetExpression}
                  >
                    Normal (Reset)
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
                <h3>Putar Animasi / Motion ({motions.length})</h3>
                <p className="dash-muted">
                  Klik untuk memutar animasi gerak Live2D secara langsung pada karakter.
                </p>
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
                <h3>Pengaturan Mode Otomatis</h3>
                <div className="dash-toggle-list">
                  <label className="dash-switch-row">
                    <div>
                      <strong>Otomatis Ganti Mode (Idle & Klik)</strong>
                      <small>
                        Matikan untuk mengunci mode pilihan dari Dashboard (misal tetap bawa bantal
                        atau tongkat)
                      </small>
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
          )}

          {/* TAB 3: CHAT (Miri-style with 6 sub-tabs, Mock UI) */}
          {activeTab === "chat" && (
            <section className="dash-section">
              <div className="dash-section-head">
                <h1>Chat</h1>
                <span className="dash-badge-mock">Mock UI • Tanpa AI Backend</span>
              </div>

              <div className="dash-subtabs">
                {(
                  [
                    ["chat", "Chat"],
                    ["display", "Tampilan Chat"],
                    ["apikey", "API Key"],
                    ["memory", "Memori"],
                    ["persona", "Persona"],
                    ["reactions", "Reaksi"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`dash-subtab ${chatSubTab === id ? "is-active" : ""}`}
                    onClick={() => setChatSubTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {chatSubTab === "chat" && (
                <>
                  <div className="dash-card dash-chat-card">
                    <div className="dash-chat-header">
                      <span>Bicara dengan {activeModel.name}</span>
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        onClick={() => setChatMessages(INITIAL_MOCK_CHAT)}
                      >
                        Chat Baru
                      </button>
                    </div>

                    <div className="dash-chat-log">
                      {chatMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`dash-chat-row ${msg.sender === "user" ? "is-user" : "is-pet"}`}
                        >
                          <div className="dash-chat-bubble">
                            <span className="dash-chat-author">
                              {msg.sender === "user" ? "Kamu" : activeModel.name}
                            </span>
                            <p>{msg.text}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="dash-chat-composer">
                      <input
                        type="text"
                        value={chatDraft}
                        onChange={(e) => setChatDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            sendMockChat();
                          }
                        }}
                        placeholder="Tanyakan sesuatu... (Mock balasan + animasi mulut pet)"
                      />
                      <button
                        type="button"
                        className="dash-btn-icon"
                        disabled
                        title="Mikrofon (Mock)"
                      >
                        🎙
                      </button>
                      <button
                        type="button"
                        className="dash-btn-primary"
                        onClick={sendMockChat}
                        disabled={!chatDraft.trim()}
                      >
                        Kirim
                      </button>
                    </div>
                  </div>

                  <div className="dash-card">
                    <h3>Metode jawaban (Mock)</h3>
                    <label className="dash-check" style={{ marginBottom: 10 }}>
                      <input
                        type="checkbox"
                        checked={translateEnabled}
                        onChange={(e) => setTranslateEnabled(e.target.checked)}
                      />
                      <span>Gunakan bahasa & terjemahan</span>
                    </label>
                    <label className="dash-inline-field">
                      <span>Terjemahkan ke bahasa:</span>
                      <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                        <option value="Indonesia">Indonesia</option>
                        <option value="English">English</option>
                        <option value="日本語">日本語</option>
                      </select>
                    </label>
                  </div>
                </>
              )}

              {chatSubTab === "display" && (
                <div className="dash-card">
                  <h3>Tampilan Overlay Chat di Karakter</h3>
                  <div className="dash-toggle-list">
                    <label className="dash-switch-row">
                      <div>
                        <strong>Tampilkan Bar Input di Bawah Karakter</strong>
                        <small>Menampilkan bar cepat &quot;Tulis pesan ke karakter...&quot;</small>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.showChatBar}
                        onChange={(e) => patchPetSettings({ showChatBar: e.target.checked })}
                      />
                    </label>
                    <label className="dash-switch-row">
                      <div>
                        <strong>Tampilkan Speech Bubble di Desktop</strong>
                        <small>Muncul saat karakter diklik atau membalas pesan mock</small>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.showSpeechBubble}
                        onChange={(e) =>
                          patchPetSettings({ showSpeechBubble: e.target.checked })
                        }
                      />
                    </label>
                  </div>
                  <div className="dash-control-group" style={{ marginTop: 12 }}>
                    <div className="dash-range-head">
                      <span>Opasitas Floating Chat Bar</span>
                      <strong>{Math.round(settings.uiOpacity * 100)}%</strong>
                    </div>
                    <input
                      type="range"
                      min="0.35"
                      max="1"
                      step="0.05"
                      value={settings.uiOpacity}
                      onChange={(e) => patchPetSettings({ uiOpacity: Number(e.target.value) })}
                    />
                  </div>
                </div>
              )}

              {chatSubTab === "apikey" && (
                <div className="dash-card">
                  <h3>Provider & API Key (Mock Preview)</h3>
                  <p className="dash-muted">
                    Halaman ini masih mock UI — backend AI sengaja belum dihubungkan.
                  </p>
                  <div className="dash-form-stack">
                    <label className="dash-field">
                      <span>LLM Provider</span>
                      <select
                        value={mockProvider}
                        onChange={(e) => setMockProvider(e.target.value)}
                      >
                        <option>Ollama (Lokal)</option>
                        <option>OpenAI Compatible</option>
                        <option>Google Gemini</option>
                        <option>OpenRouter</option>
                      </select>
                    </label>
                    <label className="dash-field">
                      <span>Endpoint URL</span>
                      <input type="text" defaultValue="http://localhost:11434" />
                    </label>
                    <label className="dash-field">
                      <span>Model</span>
                      <input type="text" defaultValue="qwen2.5:3b" />
                    </label>
                    <label className="dash-field">
                      <span>API Key (Opsional untuk Cloud)</span>
                      <input type="password" placeholder="sk-••••••••••••••••" />
                    </label>
                  </div>
                </div>
              )}

              {chatSubTab === "memory" && (
                <div className="dash-card">
                  <h3>Memori Percakapan (Mock)</h3>
                  <div className="dash-toggle-list">
                    <label className="dash-switch-row">
                      <div>
                        <strong>Short-Term Session History</strong>
                        <small>Mengingat 14 pesan terakhir selama aplikasi berjalan</small>
                      </div>
                      <input type="checkbox" defaultChecked />
                    </label>
                    <label className="dash-switch-row">
                      <div>
                        <strong>Long-Term Vector Memory</strong>
                        <small>Menyimpan preferensi & kebiasaan pengguna secara lokal</small>
                      </div>
                      <input type="checkbox" />
                    </label>
                  </div>
                </div>
              )}

              {chatSubTab === "persona" && (
                <div className="dash-card">
                  <h3>Persona & Kepribadian (Mock)</h3>
                  <div className="dash-chip-grid" style={{ marginBottom: 12 }}>
                    {["Playful", "Cheerful", "Tsundere", "Calm", "Assistant"].map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={`dash-chip-btn ${mockPersonaPreset === p ? "is-active" : ""}`}
                        onClick={() => setMockPersonaPreset(p)}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <label className="dash-field">
                    <span>System Prompt</span>
                    <textarea rows={4} defaultValue={settings.systemPrompt} />
                  </label>
                </div>
              )}

              {chatSubTab === "reactions" && (
                <div className="dash-card">
                  <h3>Auto Reaksi & Event Trigger (Mock)</h3>
                  <div className="dash-table">
                    <div className="dash-table-row">
                      <span>Saat karakter diklik</span>
                      <span className="dash-badge-live">Acak Ekspresi + Bubble</span>
                    </div>
                    <div className="dash-table-row">
                      <span>Saat diangkat / drag</span>
                      <span className="dash-badge-mock">Surprised / StarEyes</span>
                    </div>
                    <div className="dash-table-row">
                      <span>Pengingat istirahat tiap 1 jam</span>
                      <span className="dash-badge-mock">Nonaktif</span>
                    </div>
                    <div className="dash-table-row">
                      <span>Sapaan saat membuka aplikasi</span>
                      <span className="dash-badge-mock">Happy</span>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* TAB 4: VOICE & LIP SYNC */}
          {activeTab === "voice" && (
            <section className="dash-section">
              <div className="dash-section-head">
                <h1>Voice & Lip Sync</h1>
                <span className="dash-badge-mock">Mock UI</span>
              </div>

              <div className="dash-card">
                <div className="dash-form-stack">
                  <label className="dash-field">
                    <span>TTS Engine</span>
                    <select
                      value={mockTtsEngine}
                      onChange={(e) => setMockTtsEngine(e.target.value)}
                    >
                      <option>VOICEVOX (Mock)</option>
                      <option>AivisSpeech (Mock)</option>
                      <option>Edge TTS (Mock)</option>
                      <option>Nonaktif (Simulasi Mulut Saja)</option>
                    </select>
                  </label>

                  <div className="dash-control-group">
                    <div className="dash-range-head">
                      <span>Kecepatan Bicara</span>
                      <strong>{mockTtsSpeed.toFixed(2)}x</strong>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="1.5"
                      step="0.05"
                      value={mockTtsSpeed}
                      onChange={(e) => setMockTtsSpeed(Number(e.target.value))}
                    />
                  </div>

                  <div className="dash-control-group">
                    <div className="dash-range-head">
                      <span>Pitch Suara</span>
                      <strong>{mockTtsPitch.toFixed(2)}</strong>
                    </div>
                    <input
                      type="range"
                      min="-0.5"
                      max="0.5"
                      step="0.05"
                      value={mockTtsPitch}
                      onChange={(e) => setMockTtsPitch(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="dash-btn-primary"
                    onClick={() => {
                      if (inTauri) {
                        void emit(PET_EVENTS.MOCK_USER_SEND, {
                          text: "Tes lip sync",
                          reply: "Tes satu dua tiga~ Mulut aku gerak ngikutin simulasi lip-sync nih!",
                        }).catch(() => {});
                      }
                      showToast("Simulasi Lip-Sync dikirim ke karakter!");
                    }}
                  >
                    Tes Lip-Sync di Karakter
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* TAB 5: ENVIRONMENT */}
          {activeTab === "environment" && (
            <section className="dash-section">
              <div className="dash-section-head">
                <h1>Environment & Desktop Integration</h1>
                <span className="dash-badge-mock">Mock UI</span>
              </div>

              <div className="dash-card">
                <div className="dash-toggle-list">
                  <label className="dash-switch-row">
                    <div>
                      <strong>Auto-Hide saat Fullscreen Game / Video</strong>
                      <small>Menyembunyikan pet otomatis ketika aplikasi fullscreen aktif</small>
                    </div>
                    <input
                      type="checkbox"
                      checked={mockAutoHideFullscreen}
                      onChange={(e) => setMockAutoHideFullscreen(e.target.checked)}
                    />
                  </label>
                  <label className="dash-switch-row">
                    <div>
                      <strong>Snap ke Taskbar Windows</strong>
                      <small>Karakter otomatis berdiri tepat di atas taskbar</small>
                    </div>
                    <input type="checkbox" defaultChecked />
                  </label>
                </div>

                <div className="dash-control-group" style={{ marginTop: 12 }}>
                  <div className="dash-range-head">
                    <span>Physics Wind Strength (Mock)</span>
                    <strong>{Math.round(mockWindStrength * 100)}%</strong>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={mockWindStrength}
                    onChange={(e) => setMockWindStrength(Number(e.target.value))}
                  />
                </div>
              </div>
            </section>
          )}

          {/* TAB 6: SETTINGS */}
          {activeTab === "settings" && (
            <section className="dash-section">
              <div className="dash-section-head">
                <h1>Settings</h1>
                <span className="dash-badge-live">Live + Mock</span>
              </div>

              <div className="dash-card">
                <h3>Kontrol Window Pet (Live)</h3>
                <div className="dash-toggle-list">
                  <label className="dash-switch-row">
                    <div>
                      <strong>Click-Through Mode (Tembus Klik)</strong>
                      <small>
                        Klik pada karakter tembus ke aplikasi belakang; matikan kembali dari sini
                        atau System Tray
                      </small>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.clickThrough}
                      onChange={(e) => patchPetSettings({ clickThrough: e.target.checked })}
                    />
                  </label>

                  <label className="dash-switch-row">
                    <div>
                      <strong>Always on Top</strong>
                      <small>Karakter selalu tampil di atas jendela aplikasi lain</small>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.alwaysOnTop}
                      onChange={(e) => patchPetSettings({ alwaysOnTop: e.target.checked })}
                    />
                  </label>

                  <label className="dash-switch-row">
                    <div>
                      <strong>Tampilkan Karakter di Desktop</strong>
                      <small>Sembunyikan sementara tanpa menutup aplikasi</small>
                    </div>
                    <input
                      type="checkbox"
                      checked={petVisible}
                      onChange={(e) => togglePetVisible(e.target.checked)}
                    />
                  </label>
                </div>
              </div>

              <div className="dash-card">
                <h3>Sistem & Performa (Mock)</h3>
                <div className="dash-toggle-list">
                  <label className="dash-switch-row">
                    <div>
                      <strong>Jalankan Otomatis Saat Windows Startup</strong>
                      <small>Auto-start di background system tray</small>
                    </div>
                    <input
                      type="checkbox"
                      checked={mockStartup}
                      onChange={(e) => setMockStartup(e.target.checked)}
                    />
                  </label>
                  <div className="dash-switch-row">
                    <div>
                      <strong>Target Frame Rate</strong>
                      <small>Batas FPS untuk menghemat daya GPU</small>
                    </div>
                    <select
                      className="dash-compact-select"
                      value={mockFpsCap}
                      onChange={(e) => setMockFpsCap(e.target.value)}
                    >
                      <option>30 FPS</option>
                      <option>60 FPS</option>
                      <option>120 FPS</option>
                    </select>
                  </div>
                </div>

                <div className="dash-actions-row">
                  <button
                    type="button"
                    className="dash-btn-secondary"
                    onClick={() => {
                      clearPersistedState();
                      setCustomModels([]);
                      switchModel(DEFAULT_MODEL_ID, []);
                      setLanguage("Indonesia");
                      patchPetSettings({
                        ...INITIAL_PET_SETTINGS,
                      });
                      showToast("Pengaturan & penyimpanan lokal dikembalikan ke default");
                    }}
                  >
                    Reset Default
                  </button>
                  <button
                    type="button"
                    className="dash-btn-danger"
                    onClick={() => {
                      if (inTauri) void invoke("exit_companion");
                    }}
                  >
                    Keluar Aplikasi
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* TAB 7: LIVE2D EDITOR / INSPECTOR */}
          {activeTab === "editor" && (
            <section className="dash-section">
              <div className="dash-section-head">
                <h1>Live2D Editor & Inspector</h1>
                <span className="dash-badge-mock">Mock Preview</span>
              </div>

              <div className="dash-card">
                <h3>Metadata Model Aktif</h3>
                <div className="dash-table">
                  <div className="dash-table-row">
                    <span>Karakter Aktif</span>
                    <strong>{activeModel.name}</strong>
                  </div>
                  <div className="dash-table-row">
                    <span>Manifest</span>
                    <code>{activeModel.modelUrl}</code>
                  </div>
                  <div className="dash-table-row">
                    <span>Format Model</span>
                    <span>{activeModel.format}</span>
                  </div>
                  <div className="dash-table-row">
                    <span>Runtime Core</span>
                    <span>Cubism SDK Core 6.0.1 + Adapter</span>
                  </div>
                  <div className="dash-table-row">
                    <span>Jumlah Ekspresi</span>
                    <span>{expressions.length} terdaftar</span>
                  </div>
                  <div className="dash-table-row">
                    <span>Jumlah Motion</span>
                    <span>{motions.length} terdaftar</span>
                  </div>
                  <div className="dash-table-row">
                    <span>Parameter Cubism Terdeteksi</span>
                    <span>{parametersCount} parameter</span>
                  </div>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
