import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import type { PetOverlaySettings } from "../App";
import { HomeTab } from "./HomeTab";
import { Live2DBlueprint } from "./Live2DBlueprint";
import { isTauriRuntime } from "../hooks/useWindowInteraction";
import {
  getProviderPreset,
  isKnownDefaultEndpoint,
  isKnownDefaultModel,
  testAiConnection,
  type AiConnectionTestResult,
} from "../services/aiConnection";
import type {
  Live2DMotionEntry,
  Live2DParameterInfo,
} from "../services/live2d";
import type { CharacterModelProfile, Live2DLoadState } from "../types/character";
import { pickRandom } from "../utils/animation";
import {
  MOCK_COMPANION_REPLIES,
  PET_EVENTS,
} from "../utils/constants";
import {
  appendDevLogEntry,
  clearDevLogs,
  pushDevLog,
  subscribeDevLogs,
  type DevLogCategory,
  type DevLogEntry,
  type DevLogLevel,
} from "../utils/devLog";
import { getTranslations } from "../utils/i18n";
import {
  DEFAULT_MODEL_ID,
  getAllModels,
  resolveActiveModel,
} from "../utils/models";
import {
  appendChatMessageSQLite,
  clearChatMessagesSQLite,
  clearPersistedState,
  exportDatabaseBackup,
  hydrateFromSQLite,
  importDatabaseBackup,
  INITIAL_PET_SETTINGS,
  loadPersistedState,
  normalizeChatMessages,
  PERSONA_PROMPTS,
  sanitizePersistedState,
  savePersistedState,
  type CustomPersonaItem,
  type CustomReminderItem,
  type DatabaseMeta,
  type DatabaseSnapshot,
  type PersonaPayload,
  type PersonaReplyLength,
  type PersonaTone,
  type ReactionSettings,
  type TargetFpsOption,
} from "../utils/storage";

type SidebarTab =
  | "home"
  | "library"
  | "animation"
  | "chat"
  | "voice"
  | "environment"
  | "settings"
  | "editor"
  | "developer";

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

  const [activeTab, setActiveTab] = useState<SidebarTab>("home");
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
  const [parameters, setParameters] = useState<Live2DParameterInfo[]>([]);
  const [parameterOverrides, setParameterOverrides] = useState<Record<string, number>>({});
  const [paramSearch, setParamSearch] = useState<string>("");
  const [modelLoadState, setModelLoadState] = useState<Live2DLoadState>("idle");
  const [activeExpression, setActiveExpression] = useState<string | null>(
    () => initialPersisted.activeExpression,
  );

  // Upload & Database Backup UI state
  const [isImportingModel, setIsImportingModel] = useState<boolean>(false);
  const [isBusyBackup, setIsBusyBackup] = useState<boolean>(false);
  const [dbMeta, setDbMeta] = useState<DatabaseMeta | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState<boolean>(false);
  const [connectionTestResult, setConnectionTestResult] =
    useState<AiConnectionTestResult | null>(null);

  const allModels = getAllModels(customModels);
  const activeModel = resolveActiveModel(allModels, selectedModelId);

  // Persisted chat & UI state (SQLite-backed in Tauri)
  const [language, setLanguage] = useState<string>(() => initialPersisted.language);
  const [chatMessages, setChatMessages] = useState<MockLogMessage[]>(INITIAL_MOCK_CHAT);
  const [chatDraft, setChatDraft] = useState<string>("");
  const [translateEnabled, setTranslateEnabled] = useState<boolean>(true);

  const [mockTtsEngine, setMockTtsEngine] = useState<string>("VOICEVOX (Mock)");
  const [mockTtsSpeed, setMockTtsSpeed] = useState<number>(1.0);
  const [mockTtsPitch, setMockTtsPitch] = useState<number>(0.0);
  const [mockAutoHideFullscreen, setMockAutoHideFullscreen] = useState<boolean>(true);
  const [mockWindStrength, setMockWindStrength] = useState<number>(0.35);
  const [liveFps, setLiveFps] = useState<number | null>(null);
  const [mockStartup, setMockStartup] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [devLogs, setDevLogs] = useState<DevLogEntry[]>([]);
  const [devCategoryFilter, setDevCategoryFilter] = useState<"all" | DevLogCategory>("all");
  const [devLevelFilter, setDevLevelFilter] = useState<"all" | DevLogLevel>("all");
  const [devSearch, setDevSearch] = useState<string>("");
  const [newReminderLabel, setNewReminderLabel] = useState<string>("");
  const [newReminderMsg, setNewReminderMsg] = useState<string>("");
  const [newReminderMinutes, setNewReminderMinutes] = useState<number>(30);
  const [newPersonaName, setNewPersonaName] = useState<string>("");
  const [showPersonaJson, setShowPersonaJson] = useState<boolean>(false);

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

      pushDevLog("model", "info", `Ganti model ke "${target.name}"`, target.id);
      showToast(`Model diganti ke "${target.name}"`);
    },
    [customModels, inTauri, showToast],
  );

  const handleImportModel = useCallback(
    async (mode: "zip" | "folder") => {
      if (!inTauri) {
        showToast("Upload model hanya tersedia saat dijalankan di aplikasi Tauri (pnpm dev:tauri)");
        return;
      }
      if (isImportingModel) return;
      setIsImportingModel(true);
      try {
        const command = mode === "zip" ? "import_model_zip" : "import_model_folder";
        const imported = await invoke<{
          id: string;
          name: string;
          subtitle: string;
          modelUrl: string;
          format: string;
        } | null>(command);

        if (!imported) {
          return; // User cancelled picker
        }

        const profile: CharacterModelProfile = {
          id: imported.id,
          name: imported.name,
          subtitle: imported.subtitle,
          modelUrl: imported.modelUrl,
          format: imported.format,
          source: "custom",
        };
        const nextCustom = [...customModels, profile];
        switchModel(profile.id, nextCustom);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        pushDevLog("model", "error", `Gagal upload model (${mode})`, msg);
        showToast(`Gagal upload model: ${msg}`);
      } finally {
        setIsImportingModel(false);
      }
    },
    [customModels, inTauri, isImportingModel, showToast, switchModel],
  );

  const handleRemoveCustomModel = useCallback(
    (modelId: string) => {
      if (inTauri) {
        void invoke("delete_custom_model", { modelId }).catch(() => {});
      }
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
        showToast("Model custom & file lokalnya dihapus");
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

    const now = Date.now();
    const userId = `u-${now}`;
    const petId = `p-${now + 1}`;
    const reply = pickRandom(MOCK_COMPANION_REPLIES);

    setChatMessages((prev) => [
      ...prev,
      { id: userId, sender: "user", text },
      { id: petId, sender: "pet", text: reply },
    ]);
    setChatDraft("");

    if (inTauri) {
      void appendChatMessageSQLite(userId, activeModel.id, "user", text);
      void appendChatMessageSQLite(petId, activeModel.id, "pet", reply);
      void emit(PET_EVENTS.MOCK_USER_SEND, { text, reply }).catch(() => {});
    }
  }, [activeModel.id, chatDraft, inTauri]);

  const handleClearChat = useCallback(() => {
    setChatMessages(INITIAL_MOCK_CHAT);
    void clearChatMessagesSQLite();
    showToast("Riwayat chat di SQLite dibersihkan");
  }, [showToast]);

  const handleExportBackup = useCallback(async () => {
    if (!inTauri) {
      showToast("Backup SQLite hanya tersedia di aplikasi desktop Tauri");
      return;
    }
    if (isBusyBackup) return;
    setIsBusyBackup(true);
    try {
      const savedPath = await exportDatabaseBackup();
      if (savedPath) {
        pushDevLog("db", "info", "Backup SQLite berhasil diekspor", savedPath);
        showToast(`Backup berhasil disimpan ke ${savedPath}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      pushDevLog("db", "error", "Gagal ekspor backup SQLite", msg);
      showToast(`Gagal export backup: ${msg}`);
    } finally {
      setIsBusyBackup(false);
    }
  }, [inTauri, isBusyBackup, showToast]);

  const handleImportBackup = useCallback(async () => {
    if (!inTauri) {
      showToast("Import backup hanya tersedia di aplikasi desktop Tauri");
      return;
    }
    if (isBusyBackup) return;
    setIsBusyBackup(true);
    try {
      const snap = await importDatabaseBackup();
      if (!snap) return;
      const restored = sanitizePersistedState(snap.stateJson, snap.customModels);
      setSettings(restored.settings);
      setSelectedModelId(restored.selectedModelId);
      setCustomModels(restored.customModels);
      setActiveExpression(restored.activeExpression);
      setLanguage(restored.language);
      setDbMeta({ dbPath: snap.dbPath, dbSizeBytes: snap.dbSizeBytes });
      pushDevLog("db", "info", "Backup SQLite berhasil diimpor", snap.dbPath);
      const rows = normalizeChatMessages(snap.chatMessages);
      setChatMessages(
        rows.length > 0
          ? rows.map((r) => ({ id: r.id, sender: r.sender, text: r.text }))
          : INITIAL_MOCK_CHAT,
      );
      showToast("Backup SQLite berhasil dipulihkan!");
    } catch (err: unknown) {
      showToast(`Gagal import backup: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsBusyBackup(false);
    }
  }, [inTauri, isBusyBackup, showToast]);

  // Hydrate full state, chat history & DB metadata from SQLite on mount
  useEffect(() => {
    if (!inTauri) return;
    let active = true;
    hydrateFromSQLite().then(({ state, chatMessages: storedChats, meta }) => {
      if (!active) return;
      setSettings(state.settings);
      setSelectedModelId(state.selectedModelId);
      setCustomModels(state.customModels);
      setActiveExpression(state.activeExpression);
      setLanguage(state.language);
      if (meta) setDbMeta(meta);
      if (storedChats.length > 0) {
        setChatMessages(
          storedChats.map((m) => ({ id: m.id, sender: m.sender, text: m.text })),
        );
      }
    });
    return () => {
      active = false;
    };
  }, [inTauri]);

  // Listen to state & mock chat sync from the Pet Overlay window
  useEffect(() => {
    if (!inTauri) return;
    const unlisteners: Array<() => void> = [];

    listen<{
      selectedModelId?: string;
      customModels?: CharacterModelProfile[];
      expressions?: string[];
      motions?: Live2DMotionEntry[];
      parameters?: Live2DParameterInfo[];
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
      if (Array.isArray(e.payload?.parameters)) {
        setParameters(e.payload.parameters);
        setParameterOverrides({});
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

    listen<{ fps: number; targetFps: number }>(PET_EVENTS.FPS_UPDATE, (e) => {
      if (typeof e.payload?.fps === "number") {
        setLiveFps(e.payload.fps);
      }
    }).then((fn) => unlisteners.push(fn));

    listen<DatabaseSnapshot>("db-state-restored", (e) => {
      const snap = e.payload;
      if (!snap) return;
      const restored = sanitizePersistedState(snap.stateJson, snap.customModels);
      setSettings(restored.settings);
      setSelectedModelId(restored.selectedModelId);
      setCustomModels(restored.customModels);
      setActiveExpression(restored.activeExpression);
      setLanguage(restored.language);
      setDbMeta({ dbPath: snap.dbPath, dbSizeBytes: snap.dbSizeBytes });
      pushDevLog("db", "info", "Backup SQLite berhasil diimpor", snap.dbPath);
      const rows = normalizeChatMessages(snap.chatMessages);
      setChatMessages(
        rows.length > 0
          ? rows.map((r) => ({ id: r.id, sender: r.sender, text: r.text }))
          : INITIAL_MOCK_CHAT,
      );
    }).then((fn) => unlisteners.push(fn));

    listen<DevLogEntry>(PET_EVENTS.DEV_LOG, (e) => {
      if (e.payload?.id) {
        appendDevLogEntry(e.payload);
      }
    }).then((fn) => unlisteners.push(fn));

    void emit(PET_EVENTS.REQUEST_STATE).catch(() => {});

    return () => {
      for (const fn of unlisteners) fn();
    };
  }, [inTauri]);

  useEffect(() => {
    savePersistedState({ language });
    if (inTauri) {
      void emit(PET_EVENTS.LANGUAGE_CHANGE, { language }).catch(() => {});
    }
  }, [inTauri, language]);

  useEffect(() => {
    const unsubscribe = subscribeDevLogs(setDevLogs);
    pushDevLog("system", "info", "Control Center siap", `inTauri=${inTauri}`);
    return unsubscribe;
  }, [inTauri]);

  const t = getTranslations(language);

  const navItems: Array<{ id: SidebarTab; label: string; badge?: string }> = [
    { id: "home", label: t.nav.home },
    { id: "library", label: t.nav.library },
    { id: "animation", label: t.nav.animation },
    { id: "chat", label: t.nav.chat, badge: "Mock" },
    { id: "voice", label: t.nav.voice, badge: "Mock" },
    { id: "environment", label: t.nav.environment },
    { id: "settings", label: t.nav.settings },
    { id: "editor", label: t.nav.editor },
    { id: "developer", label: t.nav.developer },
  ];

  return (
    <div className="dash-shell" data-theme={settings.theme}>
      {/* Top Bar — inspired by Miri */}
      <header className="dash-topbar">
        <div className="dash-topbar-left">
          <label className="dash-inline-field">
            <span>{t.topbar.characterLabel}</span>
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
            <span>{t.topbar.showCharacter}</span>
          </label>

          {!petVisible && (
            <button
              type="button"
              className="dash-btn-reopen"
              onClick={() => togglePetVisible(true)}
            >
              {t.topbar.reopenCharacter}
            </button>
          )}

          <label className="dash-check">
            <input
              type="checkbox"
              checked={settings.alwaysOnTop}
              onChange={(e) => patchPetSettings({ alwaysOnTop: e.target.checked })}
            />
            <span>{t.topbar.alwaysOnTop}</span>
          </label>
        </div>

        <div className="dash-topbar-right">
          <button
            type="button"
            className="dash-btn-secondary"
            style={{ padding: "4px 10px", fontSize: 12 }}
            onClick={() =>
              patchPetSettings({
                theme: settings.theme === "light" ? "dark" : "light",
              })
            }
            title="Ganti Tema Dark / Light"
          >
            {settings.theme === "light" ? "☀️ Light" : "🌙 Dark"}
          </button>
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
              onClick={() => showToast("Versi 0.1.0 — Ruriru Companion (Live2D + SQLite)")}
            >
              {t.topbar.updates}
            </button>
            <div className="dash-fps-row">
              <i
                className="dash-dot-green"
                style={
                  liveFps !== null && liveFps < Math.min(20, settings.targetFps * 0.6)
                    ? { background: "#fbbf24" }
                    : undefined
                }
              />
              <span>
                {liveFps !== null
                  ? `${liveFps} / ${settings.targetFps} FPS`
                  : `${settings.targetFps} FPS cap`}{" "}
                • Tauri v2
              </span>
            </div>
          </div>
        </aside>

        {/* Main Workspace Panel */}
        <main className="dash-content">
          {toastMsg && <div className="dash-toast">{toastMsg}</div>}

          {/* TAB 0: HOME / GUIDE / CREDITS */}
          {activeTab === "home" && (
            <HomeTab
              t={t}
              activeModelName={activeModel.name}
              onGoLibrary={() => setActiveTab("library")}
              onGoEditor={() => setActiveTab("editor")}
              onGoReactions={() => {
                setActiveTab("chat");
                setChatSubTab("reactions");
              }}
            />
          )}

          {/* TAB 1: CHARACTER LIBRARY */}
          {activeTab === "library" && (
            <section className="dash-section">
              <div className="dash-section-head">
                <h1>Character Library</h1>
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
                        onClick={handleClearChat}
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
                      <span>Opasitas Floating Bar &amp; Speech Bubble</span>
                      <strong>{Math.round(settings.uiOpacity * 100)}%</strong>
                    </div>
                    <input
                      type="range"
                      min="0.15"
                      max="1"
                      step="0.05"
                      value={settings.uiOpacity}
                      onChange={(e) => patchPetSettings({ uiOpacity: Number(e.target.value) })}
                    />
                  </div>
                </div>
              )}

              {chatSubTab === "apikey" && (() => {
                const providerPreset = getProviderPreset(settings.aiProvider);
                return (
                <div className="dash-card">
                  <h3>Provider &amp; API Key (Tersimpan di SQLite)</h3>
                  <p className="dash-muted">
                    Seluruh konfigurasi AI tersimpan otomatis di database SQLite lokal (
                    <code>ruriru.db</code>) dan ikut terbawa saat Backup/Import. Uji koneksi
                    langsung untuk Ollama lokal maupun API pihak ketiga (Google Gemini, OpenRouter,
                    OpenAI-compatible).
                  </p>
                  <div className="dash-form-stack">
                    <label className="dash-field">
                      <span>LLM Provider</span>
                      <select
                        value={settings.aiProvider}
                        onChange={(e) => {
                          const nextProvider = e.target.value;
                          const nextPreset = getProviderPreset(nextProvider);
                          const patch: Partial<PetOverlaySettings> = {
                            aiProvider: nextProvider,
                          };
                          if (isKnownDefaultEndpoint(settings.ollamaEndpoint)) {
                            patch.ollamaEndpoint = nextPreset.defaultEndpoint;
                          }
                          if (isKnownDefaultModel(settings.model)) {
                            patch.model = nextPreset.defaultModel;
                          }
                          patchPetSettings(patch);
                          setConnectionTestResult(null);
                        }}
                      >
                        <option>Ollama (Lokal)</option>
                        <option>OpenAI Compatible</option>
                        <option>Google Gemini</option>
                        <option>OpenRouter</option>
                      </select>
                    </label>
                    <label className="dash-field">
                      <span>Endpoint URL</span>
                      <input
                        type="text"
                        value={settings.ollamaEndpoint}
                        placeholder={providerPreset.endpointPlaceholder}
                        onChange={(e) => {
                          patchPetSettings({ ollamaEndpoint: e.target.value });
                          setConnectionTestResult(null);
                        }}
                      />
                    </label>
                    <label className="dash-field">
                      <span>Model ({providerPreset.id})</span>
                      <input
                        type="text"
                        value={settings.model}
                        placeholder={providerPreset.modelPlaceholder}
                        onChange={(e) => patchPetSettings({ model: e.target.value })}
                      />
                    </label>
                    <div className="dash-chip-grid">
                      {providerPreset.suggestedModels.map((presetModel) => (
                        <button
                          key={presetModel}
                          type="button"
                          className={`dash-chip-btn ${
                            settings.model === presetModel ? "is-active" : ""
                          }`}
                          onClick={() => patchPetSettings({ model: presetModel })}
                        >
                          {presetModel}
                        </button>
                      ))}
                    </div>
                    <label className="dash-field">
                      <span>
                        API Key{" "}
                        {providerPreset.requiresApiKey
                          ? "(Wajib untuk Cloud)"
                          : "(Opsional untuk Lokal / Custom)"}
                      </span>
                      <input
                        type="password"
                        value={settings.apiKey}
                        onChange={(e) => {
                          patchPetSettings({ apiKey: e.target.value });
                          setConnectionTestResult(null);
                        }}
                        placeholder={
                          providerPreset.id === "Google Gemini"
                            ? "AIza••••••••••••••••"
                            : "sk-••••••••••••••••"
                        }
                      />
                    </label>

                    <div className="dash-row-actions">
                      <button
                        type="button"
                        className="dash-btn-primary"
                        disabled={isTestingConnection}
                        onClick={async () => {
                          setIsTestingConnection(true);
                          setConnectionTestResult(null);
                          try {
                            const result = await testAiConnection({
                              provider: settings.aiProvider,
                              endpoint: settings.ollamaEndpoint,
                              apiKey: settings.apiKey,
                            });
                            setConnectionTestResult(result);
                          } finally {
                            setIsTestingConnection(false);
                          }
                        }}
                      >
                        {isTestingConnection
                          ? "Menguji koneksi..."
                          : `Tes Koneksi ${providerPreset.id}`}
                      </button>
                    </div>

                    {connectionTestResult && (
                      <div
                        style={{
                          padding: "10px 12px",
                          borderRadius: 10,
                          border: `1px solid ${
                            connectionTestResult.ok
                              ? "rgba(34, 197, 94, 0.35)"
                              : "rgba(239, 68, 68, 0.35)"
                          }`,
                          background: connectionTestResult.ok
                            ? "rgba(34, 197, 94, 0.1)"
                            : "rgba(239, 68, 68, 0.1)",
                          fontSize: 12.5,
                        }}
                      >
                        <div style={{ fontWeight: 600, marginBottom: connectionTestResult.models.length > 0 ? 8 : 0 }}>
                          {connectionTestResult.ok ? "✅ " : "❌ "}
                          {connectionTestResult.message}
                        </div>
                        {connectionTestResult.models.length > 0 && (
                          <div>
                            <div className="dash-muted" style={{ marginBottom: 6 }}>
                              Klik model untuk langsung memilih:
                            </div>
                            <div className="dash-chip-grid">
                              {connectionTestResult.models.slice(0, 15).map((modelName) => (
                                <button
                                  key={modelName}
                                  type="button"
                                  className={`dash-chip-btn ${
                                    settings.model === modelName ? "is-active" : ""
                                  }`}
                                  onClick={() => {
                                    patchPetSettings({ model: modelName });
                                    showToast(`Model dipilih: ${modelName}`);
                                  }}
                                >
                                  {modelName}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                );
              })()}

              {chatSubTab === "memory" && (
                <div className="dash-card">
                  <h3>Memori Percakapan</h3>
                  <p className="dash-muted">
                    Riwayat chat saat ini disimpan sementara di tabel{" "}
                    <code>chat_messages</code> SQLite ({chatMessages.length} pesan aktif). Vector
                    Database untuk Long-Term Memory disiapkan pada fase major.
                  </p>
                  <div className="dash-toggle-list">
                    <label className="dash-switch-row">
                      <div>
                        <strong>SQLite Chat History (Aktif Sementara)</strong>
                        <small>Menyimpan riwayat percakapan di ruriru.db</small>
                      </div>
                      <input type="checkbox" checked readOnly />
                    </label>
                    <label className="dash-switch-row">
                      <div>
                        <strong>Long-Term Vector Database Memory (Fase Major)</strong>
                        <small>Semantic recall berbasis embedding vektor</small>
                      </div>
                      <input type="checkbox" disabled />
                    </label>
                  </div>
                </div>
              )}

              {chatSubTab === "persona" && (() => {
                const pp = settings.personaPayload;
                const patchPayload = (patch: Partial<PersonaPayload>) => {
                  patchPetSettings({ personaPayload: { ...pp, ...patch } });
                };
                const builtPayloadJson = {
                  preset: settings.personaPreset,
                  characterName: pp.characterName,
                  tone: pp.tone,
                  responseLanguage: pp.responseLanguage,
                  replyLength: pp.replyLength,
                  temperature: pp.temperature,
                  maxTokens: pp.maxTokens,
                  greetingMessage: pp.greetingMessage,
                  systemPrompt: settings.systemPrompt,
                  exampleDialogue: pp.exampleDialogue,
                };

                return (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div className="dash-card">
                    <h3>Persona &amp; Kepribadian (Tersimpan di SQLite)</h3>
                    <div className="dash-chip-grid" style={{ marginBottom: 12 }}>
                      {Object.keys(PERSONA_PROMPTS).map((p) => (
                        <button
                          key={p}
                          type="button"
                          className={`dash-chip-btn ${settings.personaPreset === p ? "is-active" : ""}`}
                          onClick={() =>
                            patchPetSettings({
                              personaPreset: p,
                              systemPrompt: PERSONA_PROMPTS[p],
                              personaPayload: {
                                ...pp,
                                tone: p.toLowerCase() as PersonaTone,
                              },
                            })
                          }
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
                          onClick={() =>
                            patchPetSettings({
                              personaPreset: cp.name,
                              systemPrompt: cp.prompt,
                              ...(cp.payload ? { personaPayload: cp.payload } : {}),
                            })
                          }
                        >
                          ★ {cp.name}
                        </button>
                      ))}
                    </div>

                    <div className="dash-grid-2" style={{ marginBottom: 12 }}>
                      <label className="dash-field">
                        <span>Nama Panggilan Karakter</span>
                        <input
                          type="text"
                          value={pp.characterName}
                          onChange={(e) => patchPayload({ characterName: e.target.value })}
                          placeholder="Ruriru"
                        />
                      </label>
                      <label className="dash-field">
                        <span>Nada Bicara (Tone)</span>
                        <select
                          value={pp.tone}
                          onChange={(e) => patchPayload({ tone: e.target.value as PersonaTone })}
                        >
                          <option value="playful">Playful</option>
                          <option value="cheerful">Cheerful</option>
                          <option value="tsundere">Tsundere</option>
                          <option value="calm">Calm</option>
                          <option value="kuudere">Kuudere</option>
                          <option value="professional">Professional</option>
                        </select>
                      </label>
                      <label className="dash-field">
                        <span>Bahasa Balasan</span>
                        <select
                          value={pp.responseLanguage}
                          onChange={(e) =>
                            patchPayload({
                              responseLanguage: e.target.value as PersonaPayload["responseLanguage"],
                            })
                          }
                        >
                          <option value="Indonesia">Indonesia</option>
                          <option value="English">English</option>
                          <option value="日本語">日本語</option>
                          <option value="Auto">Auto</option>
                        </select>
                      </label>
                      <label className="dash-field">
                        <span>Panjang Balasan</span>
                        <select
                          value={pp.replyLength}
                          onChange={(e) =>
                            patchPayload({ replyLength: e.target.value as PersonaReplyLength })
                          }
                        >
                          <option value="short">Singkat (1–2 kalimat)</option>
                          <option value="medium">Sedang (2–4 kalimat)</option>
                          <option value="detailed">Detail / Lengkap</option>
                        </select>
                      </label>
                      <label className="dash-field">
                        <span>Temperature ({pp.temperature.toFixed(2)})</span>
                        <input
                          type="range"
                          min="0"
                          max="1.5"
                          step="0.05"
                          value={pp.temperature}
                          onChange={(e) => patchPayload({ temperature: Number(e.target.value) })}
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
                            patchPayload({
                              maxTokens: Math.max(64, Math.min(2048, Number(e.target.value) || 256)),
                            })
                          }
                        />
                      </label>
                    </div>

                    <div className="dash-form-stack">
                      <label className="dash-field">
                        <span>Sapaan Pembuka (Startup Greeting)</span>
                        <input
                          type="text"
                          value={pp.greetingMessage}
                          onChange={(e) => patchPayload({ greetingMessage: e.target.value })}
                          placeholder="Halo! Aku Ruriru..."
                        />
                      </label>
                      <label className="dash-field">
                        <span>System Prompt</span>
                        <textarea
                          rows={4}
                          value={settings.systemPrompt}
                          onChange={(e) => patchPetSettings({ systemPrompt: e.target.value })}
                        />
                      </label>
                      <label className="dash-field">
                        <span>Contoh Dialog (Few-Shot / Gaya Bicara)</span>
                        <textarea
                          rows={3}
                          value={pp.exampleDialogue}
                          onChange={(e) => patchPayload({ exampleDialogue: e.target.value })}
                        />
                      </label>
                    </div>

                    <div className="dash-row-actions" style={{ marginTop: 12 }}>
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        onClick={() => setShowPersonaJson((v) => !v)}
                      >
                        {showPersonaJson ? "Sembunyikan JSON Payload" : "Lihat JSON Payload"}
                      </button>
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              JSON.stringify(builtPayloadJson, null, 2),
                            );
                            showToast("Persona JSON payload disalin");
                          } catch {
                            showToast("Gagal menyalin payload");
                          }
                        }}
                      >
                        Salin Payload
                      </button>
                    </div>

                    {showPersonaJson && (
                      <pre
                        style={{
                          marginTop: 10,
                          padding: 12,
                          borderRadius: 10,
                          background: "#0b0f17",
                          color: "#93c5fd",
                          border: "1px solid rgba(255,255,255,0.1)",
                          fontSize: 11.5,
                          overflowX: "auto",
                        }}
                      >
                        {JSON.stringify(builtPayloadJson, null, 2)}
                      </pre>
                    )}
                  </div>

                  <div className="dash-card">
                    <h3>Tambah / Kelola Persona Custom</h3>
                    <p className="dash-muted" style={{ marginBottom: 10 }}>
                      Simpan System Prompt &amp; seluruh Payload di atas sebagai preset persona baru
                      agar bisa diganti-ganti kapan saja.
                    </p>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                      <input
                        type="text"
                        value={newPersonaName}
                        onChange={(e) => setNewPersonaName(e.target.value)}
                        placeholder="Nama persona baru (misal: Kuudere, Coding Mentor)..."
                        style={{ flex: 1, minWidth: 200 }}
                      />
                      <button
                        type="button"
                        className="dash-btn-primary"
                        disabled={!newPersonaName.trim() || !settings.systemPrompt.trim()}
                        onClick={() => {
                          const name = newPersonaName.trim();
                          const item: CustomPersonaItem = {
                            id: `persona-${Date.now()}`,
                            name,
                            prompt: settings.systemPrompt.trim(),
                            payload: { ...pp },
                          };
                          patchPetSettings({
                            personaPreset: name,
                            customPersonas: [...settings.customPersonas, item],
                          });
                          setNewPersonaName("");
                          showToast(`Persona "${name}" beserta payload disimpan ke SQLite`);
                        }}
                      >
                        + Simpan Persona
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
                                  ? `${cp.payload.characterName} • ${cp.payload.tone} • temp ${cp.payload.temperature}`
                                  : `${cp.prompt.slice(0, 80)}...`}
                              </small>
                            </div>
                            <div className="dash-row-actions">
                              <button
                                type="button"
                                className="dash-btn-secondary"
                                style={{ padding: "4px 10px", fontSize: 12 }}
                                onClick={() =>
                                  patchPetSettings({
                                    personaPreset: cp.name,
                                    systemPrompt: cp.prompt,
                                    ...(cp.payload ? { personaPayload: cp.payload } : {}),
                                  })
                                }
                              >
                                Pakai
                              </button>
                              <button
                                type="button"
                                className="dash-btn-danger"
                                style={{ padding: "4px 10px", fontSize: 12 }}
                                onClick={() => {
                                  patchPetSettings({
                                    customPersonas: settings.customPersonas.filter(
                                      (x) => x.id !== cp.id,
                                    ),
                                  });
                                  showToast(`Persona "${cp.name}" dihapus`);
                                }}
                              >
                                Hapus
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                );
              })()}

              {chatSubTab === "reactions" && (() => {
                const rx = settings.reactions;
                const patchReactions = (patch: Partial<ReactionSettings>) => {
                  patchPetSettings({ reactions: { ...rx, ...patch } });
                };
                const testReminderBubble = (label: string, message: string) => {
                  if (inTauri) {
                    void emit(PET_EVENTS.TEST_REMINDER, { label, message }).catch(() => {});
                  }
                  showToast(`Mengirim bubble pengingat "${label}" ke pet`);
                };

                return (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div className="dash-card">
                    <h3>Auto Reaksi Karakter (Tersimpan di SQLite)</h3>
                    <div className="dash-toggle-list">
                      <label className="dash-switch-row">
                        <div>
                          <strong>Reaksi saat diangkat / drag (Atas, Bawah, Kiri, Kanan)</strong>
                          <small>Ekspresi kaget + dialog sesuai arah gerakan saat pet dipindahkan</small>
                        </div>
                        <input
                          type="checkbox"
                          checked={rx.dragReactionEnabled}
                          onChange={(e) => patchReactions({ dragReactionEnabled: e.target.checked })}
                        />
                      </label>
                      <label className="dash-switch-row">
                        <div>
                          <strong>Reaksi saat dielus kepala / dipegang tahan</strong>
                          <small>Gosok area kepala untuk elus, atau tahan klik &gt; 0.5 detik untuk pegang</small>
                        </div>
                        <input
                          type="checkbox"
                          checked={rx.petHoldReactionEnabled}
                          onChange={(e) => patchReactions({ petHoldReactionEnabled: e.target.checked })}
                        />
                      </label>
                      <label className="dash-switch-row">
                        <div>
                          <strong>Sapaan otomatis saat aplikasi dibuka</strong>
                          <small>Menyapa dengan ekspresi ramah begitu karakter selesai dimuat</small>
                        </div>
                        <input
                          type="checkbox"
                          checked={rx.startupGreetingEnabled}
                          onChange={(e) => patchReactions({ startupGreetingEnabled: e.target.checked })}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="dash-card">
                    <h3>Timer Pengingat (Bubble Khusus Pengingat)</h3>
                    <p className="dash-muted" style={{ marginBottom: 12 }}>
                      Saat timer aktif berbunyi, karakter menampilkan bubble khusus berwarna kuning-amber
                      agar mudah dibedakan dari obrolan biasa.
                    </p>

                    <div className="dash-toggle-list" style={{ marginBottom: 14 }}>
                      <div className="dash-switch-row" style={{ flexWrap: "wrap", gap: 10 }}>
                        <div style={{ flex: 1, minWidth: 180 }}>
                          <strong>Pengingat Istirahat &amp; Peregangan</strong>
                          <small>Setiap {rx.restIntervalMinutes} menit</small>
                        </div>
                        <div className="dash-row-actions">
                          <input
                            type="number"
                            min={5}
                            max={240}
                            value={rx.restIntervalMinutes}
                            onChange={(e) =>
                              patchReactions({
                                restIntervalMinutes: Math.max(5, Math.min(240, Number(e.target.value) || 45)),
                              })
                            }
                            style={{ width: 64, padding: "4px 8px", borderRadius: 6 }}
                            aria-label="Interval istirahat (menit)"
                          />
                          <span className="dash-muted" style={{ fontSize: 12 }}>mnt</span>
                          <button
                            type="button"
                            className="dash-btn-secondary"
                            style={{ padding: "4px 10px", fontSize: 12 }}
                            onClick={() =>
                              testReminderBubble(
                                "Istirahat & Peregangan",
                                `Sudah ${rx.restIntervalMinutes} menit nih~ Yuk istirahat sebentar, lemaskan bahu dan mata kamu!`,
                              )
                            }
                          >
                            Tes
                          </button>
                          <input
                            type="checkbox"
                            checked={rx.restReminderEnabled}
                            onChange={(e) => patchReactions({ restReminderEnabled: e.target.checked })}
                          />
                        </div>
                      </div>

                      <div className="dash-switch-row" style={{ flexWrap: "wrap", gap: 10 }}>
                        <div style={{ flex: 1, minWidth: 180 }}>
                          <strong>Pengingat Minum Air</strong>
                          <small>Setiap {rx.waterIntervalMinutes} menit</small>
                        </div>
                        <div className="dash-row-actions">
                          <input
                            type="number"
                            min={5}
                            max={240}
                            value={rx.waterIntervalMinutes}
                            onChange={(e) =>
                              patchReactions({
                                waterIntervalMinutes: Math.max(5, Math.min(240, Number(e.target.value) || 30)),
                              })
                            }
                            style={{ width: 64, padding: "4px 8px", borderRadius: 6 }}
                            aria-label="Interval minum air (menit)"
                          />
                          <span className="dash-muted" style={{ fontSize: 12 }}>mnt</span>
                          <button
                            type="button"
                            className="dash-btn-secondary"
                            style={{ padding: "4px 10px", fontSize: 12 }}
                            onClick={() =>
                              testReminderBubble(
                                "Minum Air",
                                "Waktunya minum air putih dulu ya~ Biar tetap fokus dan nggak dehidrasi!",
                              )
                            }
                          >
                            Tes
                          </button>
                          <input
                            type="checkbox"
                            checked={rx.waterReminderEnabled}
                            onChange={(e) => patchReactions({ waterReminderEnabled: e.target.checked })}
                          />
                        </div>
                      </div>
                    </div>

                    <h3 style={{ marginTop: 8 }}>Pengingat Custom (Atur Sendiri)</h3>
                    <div className="dash-form-stack" style={{ marginBottom: 12 }}>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <input
                          type="text"
                          value={newReminderLabel}
                          onChange={(e) => setNewReminderLabel(e.target.value)}
                          placeholder="Judul (misal: Istirahat Mata)"
                          style={{ flex: 1, minWidth: 150 }}
                        />
                        <input
                          type="number"
                          min={1}
                          max={240}
                          value={newReminderMinutes}
                          onChange={(e) =>
                            setNewReminderMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 30)))
                          }
                          style={{ width: 84 }}
                          aria-label="Interval custom (menit)"
                        />
                        <span className="dash-muted" style={{ alignSelf: "center", fontSize: 12 }}>
                          menit
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <input
                          type="text"
                          value={newReminderMsg}
                          onChange={(e) => setNewReminderMsg(e.target.value)}
                          placeholder="Pesan pengingat yang diucapkan karakter..."
                          style={{ flex: 1, minWidth: 200 }}
                        />
                        <button
                          type="button"
                          className="dash-btn-primary"
                          disabled={!newReminderLabel.trim() || !newReminderMsg.trim()}
                          onClick={() => {
                            const item: CustomReminderItem = {
                              id: `rem-${Date.now()}`,
                              label: newReminderLabel.trim(),
                              message: newReminderMsg.trim(),
                              intervalMinutes: newReminderMinutes,
                              enabled: true,
                            };
                            patchReactions({
                              customReminders: [...rx.customReminders, item],
                            });
                            setNewReminderLabel("");
                            setNewReminderMsg("");
                            showToast(`Pengingat "${item.label}" ditambahkan`);
                          }}
                        >
                          + Tambah
                        </button>
                      </div>
                    </div>

                    {rx.customReminders.length === 0 ? (
                      <p className="dash-muted" style={{ fontSize: 12 }}>
                        Belum ada pengingat custom. Tambahkan di atas sesuai kebutuhanmu.
                      </p>
                    ) : (
                      <div className="dash-toggle-list">
                        {rx.customReminders.map((item) => (
                          <div key={item.id} className="dash-switch-row" style={{ flexWrap: "wrap", gap: 8 }}>
                            <div style={{ flex: 1, minWidth: 180 }}>
                              <strong>
                                {item.label} ({item.intervalMinutes} mnt)
                              </strong>
                              <small>{item.message}</small>
                            </div>
                            <div className="dash-row-actions">
                              <button
                                type="button"
                                className="dash-btn-secondary"
                                style={{ padding: "4px 10px", fontSize: 12 }}
                                onClick={() => testReminderBubble(item.label, item.message)}
                              >
                                Tes
                              </button>
                              <input
                                type="checkbox"
                                checked={item.enabled}
                                onChange={(e) =>
                                  patchReactions({
                                    customReminders: rx.customReminders.map((r) =>
                                      r.id === item.id ? { ...r, enabled: e.target.checked } : r,
                                    ),
                                  })
                                }
                              />
                              <button
                                type="button"
                                className="dash-btn-danger"
                                style={{ padding: "4px 10px", fontSize: 12 }}
                                onClick={() =>
                                  patchReactions({
                                    customReminders: rx.customReminders.filter((r) => r.id !== item.id),
                                  })
                                }
                              >
                                Hapus
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                );
              })()}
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
                      onChange={(e) => {
                        setMockTtsEngine(e.target.value);
                        pushDevLog("tts", "info", `Engine TTS diubah ke ${e.target.value}`);
                      }}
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
                      <small>
                        Karakter otomatis berdiri tepat di atas taskbar (Windows/macOS; Wayland
                        mengikuti compositor)
                      </small>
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
                      Posisi Terakhir Pet:{" "}
                      <code>
                        {settings.petPosition
                          ? `X=${settings.petPosition.x}, Y=${settings.petPosition.y}`
                          : "Default (Tengah)"}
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
                        Snap Sekarang
                      </button>
                    </div>
                  </div>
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
                <div className="dash-card-top">
                  <h3>Database &amp; Backup (SQLite)</h3>
                  <span className="dash-badge-live">SQLite Aktif</span>
                </div>
                <p className="dash-muted">
                  Semua pengaturan aplikasi, konfigurasi AI, slot model custom, dan riwayat chat
                  sementara disimpan di SQLite lokal (<code>ruriru.db</code>).
                </p>
                <div className="dash-table" style={{ marginBottom: 12 }}>
                  <div className="dash-table-row">
                    <span>Lokasi Database</span>
                    <code style={{ maxWidth: 420, overflow: "hidden", textOverflow: "ellipsis" }}>
                      {dbMeta?.dbPath ?? "AppData/ruriru.db"}
                    </code>
                  </div>
                  <div className="dash-table-row">
                    <span>Ukuran File</span>
                    <span>
                      {dbMeta ? `${(dbMeta.dbSizeBytes / 1024).toFixed(1)} KB` : "-"}
                    </span>
                  </div>
                  <div className="dash-table-row">
                    <span>Data Tersimpan</span>
                    <span>
                      {customModels.length} model custom • {chatMessages.length} pesan chat
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="dash-btn-primary"
                    disabled={isBusyBackup}
                    onClick={() => void handleExportBackup()}
                  >
                    {isBusyBackup ? "Memproses..." : "Export Backup (.db / .json)"}
                  </button>
                  <button
                    type="button"
                    className="dash-btn-secondary"
                    disabled={isBusyBackup}
                    onClick={() => void handleImportBackup()}
                  >
                    Import / Restore Backup
                  </button>
                </div>
              </div>

              <div className="dash-card">
                <h3>Sistem &amp; Performa (Mock)</h3>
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
                      <strong>Target Frame Rate (Live • SQLite)</strong>
                      <small>
                        Membatasi PIXI ticker maxFPS untuk menghemat daya GPU (aktual:{" "}
                        {liveFps !== null ? `${liveFps} FPS` : "-"})
                      </small>
                    </div>
                    <select
                      className="dash-compact-select"
                      value={settings.targetFps}
                      onChange={(e) => {
                        const nextFps = Number(e.target.value) as TargetFpsOption;
                        patchPetSettings({ targetFps: nextFps });
                        showToast(`Target frame rate diatur ke ${nextFps} FPS`);
                      }}
                    >
                      <option value={30}>30 FPS (Hemat Daya)</option>
                      <option value={60}>60 FPS (Standar)</option>
                      <option value={120}>120 FPS (Halus)</option>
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

              <Live2DBlueprint
                modelName={activeModel.name}
                modelUrl={activeModel.modelUrl}
                expressions={expressions}
                activeExpression={activeExpression}
                overrides={parameterOverrides}
                onSelectExpression={(name) => {
                  setActiveExpression(name);
                  savePersistedState({ activeExpression: name });
                  if (inTauri) {
                    void emit(PET_EVENTS.TRIGGER_EXPRESSION, { name }).catch(() => {});
                  }
                }}
                onResetExpression={() => {
                  setActiveExpression(null);
                  savePersistedState({ activeExpression: null });
                  if (inTauri) {
                    void emit(PET_EVENTS.RESET_EXPRESSION, {}).catch(() => {});
                  }
                }}
              />

              <div className="dash-card">
                <div className="dash-card-head-row" style={{ marginBottom: 10 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>Live2D Parameter Tester</h3>
                    <p className="dash-muted" style={{ margin: "4px 0 0" }}>
                      Uji parameter Cubism asli model aktif secara langsung. Nilai override
                      dipertahankan di atas tracking/idle hingga di-reset.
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
                      showToast("Semua parameter dikembalikan ke kontrol otomatis");
                    }}
                  >
                    Reset Semua ({Object.keys(parameterOverrides).length})
                  </button>
                </div>

                <div className="dash-field" style={{ marginBottom: 12 }}>
                  <input
                    type="text"
                    value={paramSearch}
                    onChange={(e) => setParamSearch(e.target.value)}
                    placeholder="Cari parameter Cubism (misal: ParamAngle, Eye, Mouth, Cheek)..."
                  />
                </div>

                {parameters.length === 0 ? (
                  <p className="dash-muted">
                    Belum ada parameter Cubism yang tersinkron dari jendela pet. Pastikan model
                    sudah selesai dimuat.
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
          )}

          {/* TAB 8: DEVELOPER TERMINAL LOG */}
          {activeTab === "developer" && (() => {
            const filteredLogs = devLogs.filter((entry) => {
              if (devCategoryFilter !== "all" && entry.category !== devCategoryFilter) {
                return false;
              }
              if (devLevelFilter !== "all" && entry.level !== devLevelFilter) {
                return false;
              }
              const q = devSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                entry.message.toLowerCase().includes(q) ||
                (entry.detail?.toLowerCase().includes(q) ?? false) ||
                entry.category.toLowerCase().includes(q)
              );
            });

            const levelColor = (level: DevLogLevel): string => {
              if (level === "error") return "#f87171";
              if (level === "warn") return "#fbbf24";
              return "#34d399";
            };

            return (
              <section className="dash-section">
                <div className="dash-section-head">
                  <h1>Developer Terminal Log</h1>
                  <span className="dash-badge-live">
                    {filteredLogs.length} / {devLogs.length} log
                  </span>
                </div>

                <div className="dash-card">
                  <div className="dash-card-head-row" style={{ marginBottom: 12 }}>
                    <div>
                      <h3 style={{ margin: 0 }}>Aktivitas &amp; Diagnostik Sistem</h3>
                      <p className="dash-muted" style={{ margin: "4px 0 0" }}>
                        Mencatat aktivitas Model Live2D, Tes Koneksi API Key, TTS, SQLite, dan
                        sistem secara real-time untuk keperluan debugging.
                      </p>
                    </div>
                    <div className="dash-row-actions">
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        disabled={filteredLogs.length === 0}
                        onClick={async () => {
                          const text = filteredLogs
                            .map(
                              (l) =>
                                `[${l.timestamp}] [${l.level.toUpperCase()}] [${l.category}] [${l.source}] ${l.message}${l.detail ? ` — ${l.detail}` : ""}`,
                            )
                            .join("\n");
                          try {
                            await navigator.clipboard.writeText(text);
                            showToast("Log terminal disalin ke clipboard");
                          } catch {
                            showToast("Gagal menyalin ke clipboard");
                          }
                        }}
                      >
                        Salin Log
                      </button>
                      <button
                        type="button"
                        className="dash-btn-danger"
                        disabled={devLogs.length === 0}
                        onClick={() => {
                          clearDevLogs();
                          showToast("Terminal log dibersihkan");
                        }}
                      >
                        Bersihkan
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 8,
                      alignItems: "center",
                      marginBottom: 12,
                    }}
                  >
                    <select
                      className="dash-compact-select"
                      value={devCategoryFilter}
                      onChange={(e) =>
                        setDevCategoryFilter(e.target.value as "all" | DevLogCategory)
                      }
                      aria-label="Filter Kategori"
                    >
                      <option value="all">Semua Kategori</option>
                      <option value="model">Model</option>
                      <option value="api">API Key / LLM</option>
                      <option value="tts">TTS / Voice</option>
                      <option value="db">Database / SQLite</option>
                      <option value="system">System</option>
                    </select>

                    <select
                      className="dash-compact-select"
                      value={devLevelFilter}
                      onChange={(e) => setDevLevelFilter(e.target.value as "all" | DevLogLevel)}
                      aria-label="Filter Level"
                    >
                      <option value="all">Semua Level</option>
                      <option value="info">Info</option>
                      <option value="warn">Warn</option>
                      <option value="error">Error</option>
                    </select>

                    <input
                      type="text"
                      value={devSearch}
                      onChange={(e) => setDevSearch(e.target.value)}
                      placeholder="Cari pesan atau error..."
                      style={{
                        flex: 1,
                        minWidth: 180,
                        padding: "6px 10px",
                        borderRadius: 8,
                        border: "1px solid rgba(255,255,255,0.12)",
                        background: "rgba(0,0,0,0.22)",
                        color: "inherit",
                        fontSize: 12.5,
                      }}
                    />
                  </div>

                  <div
                    style={{
                      background: "#0b0f17",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: 10,
                      padding: "12px",
                      fontFamily:
                        "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                      fontSize: 12,
                      lineHeight: 1.55,
                      height: 360,
                      overflowY: "auto",
                      color: "#e2e8f0",
                    }}
                  >
                    {filteredLogs.length === 0 ? (
                      <div style={{ color: "#64748b" }}>
                        $ belum ada log untuk filter saat ini...
                      </div>
                    ) : (
                      filteredLogs.map((entry) => (
                        <div
                          key={entry.id}
                          style={{
                            padding: "2px 0",
                            borderBottom: "1px dashed rgba(255,255,255,0.05)",
                            wordBreak: "break-word",
                          }}
                        >
                          <span style={{ color: "#64748b" }}>[{entry.timestamp}]</span>{" "}
                          <span style={{ color: levelColor(entry.level), fontWeight: 600 }}>
                            [{entry.level.toUpperCase()}]
                          </span>{" "}
                          <span style={{ color: "#60a5fa" }}>[{entry.category}]</span>{" "}
                          <span style={{ color: "#a78bfa" }}>[{entry.source}]</span>{" "}
                          <span>{entry.message}</span>
                          {entry.detail && (
                            <span style={{ color: "#94a3b8" }}> — {entry.detail}</span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </section>
            );
          })()}
        </main>
      </div>
    </div>
  );
}
