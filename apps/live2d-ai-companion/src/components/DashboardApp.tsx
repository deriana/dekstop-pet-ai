import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import type { PetOverlaySettings } from "../App";
import { CustomSelect } from "./CustomSelect";
import { DeveloperTab } from "./DeveloperTab";
import { HomeTab } from "./HomeTab";
import { NavIcon } from "./NavIcons";
import { PersonaTab } from "./PersonaTab";
import { SettingsTab } from "./SettingsTab";
import { StartupSplash } from "./StartupSplash";
import { ToggleSwitch } from "./ToggleSwitch";
import { isTauriRuntime } from "../hooks/useWindowInteraction";
import type { AiConnectionTestResult } from "../services/aiConnection";
import type {
  Live2DMotionEntry,
  Live2DParameterInfo,
} from "../services/live2d";
import type { CharacterModelProfile, Live2DLoadState } from "../types/character";
import { sendCompanionChat } from "../services/chat";
import {
  hydrateAppStore,
  patchAppState,
  useAppStore,
} from "../store";
import { PET_EVENTS } from "../utils/constants";
import {
  appendDevLogEntry,
  clearDevLogs,
  logText,
  pushDevLog,
  setDevLogLanguage,
  subscribeDevLogs,
  type DevLogEntry,
} from "../utils/devLog";
import type { EmotionTag } from "../utils/emotions";
import { getTranslations } from "../utils/i18n";
import {
  DEFAULT_MODEL_ID,
  getAllModels,
  resolveActiveModel,
} from "../utils/models";
import {
  clearChatMessagesSQLite,
  clearPersistedState,
  exportDatabaseBackup,
  importDatabaseBackup,
  INITIAL_PET_SETTINGS,
  normalizeChatMessages,
  type DatabaseSnapshot,
} from "../utils/storage";

const LibraryTab = lazy(() => import("../dashboard/LibraryTab"));
const AnimationTab = lazy(() => import("../dashboard/AnimationTab"));
const ChatTab = lazy(() => import("../dashboard/ChatTab"));
const EnvironmentTab = lazy(() => import("../dashboard/EnvironmentTab"));
const PluginsTab = lazy(() => import("../dashboard/PluginsTab"));
const TtsTab = lazy(() => import("../dashboard/TtsTab"));
const EditorTab = lazy(() => import("../dashboard/EditorTab"));

type SidebarTab =
  | "home"
  | "library"
  | "animation"
  | "persona"
  | "tts"
  | "chat"
  | "environment"
  | "plugins"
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
  templateId?: string;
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

const EMOTION_UI_META: Record<EmotionTag, string> = {
  NEUTRAL: "Tenang",
  HAPPY: "Senang",
  SHY: "Malu-malu",
  SAD: "Sedih",
  ANGRY: "Kesal",
  CURIOUS: "Penasaran",
  SURPRISED: "Kaget",
};

const INITIAL_MOCK_CHAT: MockLogMessage[] = [
  {
    id: "m-1",
    sender: "user",
    text: "*menyapa karakter di desktop*",
  },
  {
    id: "m-2",
    sender: "pet",
    text: "Kyaa!? Halo! Aku udah siap nemenin kamu di desktop nih~ Coba ketik pesan untuk mulai ngobrol!",
  },
];

export function DashboardApp() {
  const inTauri = isTauriRuntime();

  const [activeTab, setActiveTab] = useState<SidebarTab>("home");
  const [chatSubTab, setChatSubTab] = useState<ChatSubTab>("chat");

  const {
    state: storeState,
    chatMessages: storeChats,
    meta: dbMeta,
    hydrated: dbHydrated,
    hasApiKey,
  } = useAppStore();
  const {
    settings,
    selectedModelId,
    customModels,
    activeExpression,
    language,
  } = storeState;

  // Live synced runtime state with Pet Overlay window
  const [petVisible, setPetVisible] = useState<boolean>(true);
  const [expressions, setExpressions] = useState<string[]>([]);
  const [motions, setMotions] = useState<Live2DMotionEntry[]>([]);
  const [parametersCount, setParametersCount] = useState<number>(0);
  const [parameters, setParameters] = useState<Live2DParameterInfo[]>([]);
  const [parameterOverrides, setParameterOverrides] = useState<Record<string, number>>({});
  const [paramSearch, setParamSearch] = useState<string>("");
  const [modelLoadState, setModelLoadState] = useState<Live2DLoadState>("idle");

  // Upload & Database Backup UI state
  const [isImportingModel, setIsImportingModel] = useState<boolean>(false);
  const [isBusyBackup, setIsBusyBackup] = useState<boolean>(false);
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);
  const [testingEmotionTag, setTestingEmotionTag] = useState<EmotionTag | null>(null);
  const chatLogRef = useRef<HTMLDivElement | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState<boolean>(false);
  const [connectionTestResult, setConnectionTestResult] =
    useState<AiConnectionTestResult | null>(null);

  const allModels = getAllModels(customModels);
  const activeModel = resolveActiveModel(allModels, selectedModelId);

  const [chatMessages, setChatMessages] = useState<MockLogMessage[]>(INITIAL_MOCK_CHAT);
  const [chatDraft, setChatDraft] = useState<string>("");
  const initialChatsAppliedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!dbHydrated || initialChatsAppliedRef.current) return;
    initialChatsAppliedRef.current = true;
    if (storeChats.length > 0) {
      setChatMessages(
        storeChats.map((m) => ({
          id: m.id,
          sender: m.sender,
          text: m.text,
          templateId: m.templateId,
        })),
      );
    }
  }, [dbHydrated, storeChats]);

  useEffect(() => {
    const el = chatLogRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [chatMessages, activeTab, chatSubTab]);

  const [liveFps, setLiveFps] = useState<number | null>(null);
  const [bootVisible, setBootVisible] = useState<boolean>(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [devLogs, setDevLogs] = useState<DevLogEntry[]>([]);
  const [newReminderLabel, setNewReminderLabel] = useState<string>("");
  const [newReminderMsg, setNewReminderMsg] = useState<string>("");
  const [newReminderMinutes, setNewReminderMinutes] = useState<number>(30);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2400);
  }, []);

  const patchPetSettings = useCallback(
    (patch: Partial<PetOverlaySettings>) => {
      patchAppState({ settings: { ...settingsRef.current, ...patch } });
      if (!inTauri) return;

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

      patchAppState({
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

      pushDevLog(
        "model",
        "info",
        logText(
          `Ganti model ke "${target.name}"`,
          `Switched model to "${target.name}"`,
          `モデルを "${target.name}" に切り替えました`,
        ),
        target.id,
      );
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
      if (selectedModelId === modelId) {
        switchModel(nextSelected, nextCustom);
      } else {
        patchAppState({ customModels: nextCustom });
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
      patchAppState({ activeExpression: name });
      if (inTauri) {
        void emit(PET_EVENTS.TRIGGER_EXPRESSION, { name }).catch(() => {});
      }
      showToast(`Mode "${formatExpressionLabel(name, activeModel)}" diaktifkan`);
    },
    [activeModel, inTauri, showToast],
  );

  const resetExpression = useCallback(() => {
    patchAppState({ activeExpression: null });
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

  const sendMockChat = useCallback(async () => {
    const text = chatDraft.trim();
    if (!text || isSendingChat) return;

    const now = Date.now();
    const userId = `u-${now}`;
    const petId = `p-${now + 1}`;
    const activeTplId =
      settings.personaMode === "template" ? (settings.activeTemplateId ?? "") : "";

    setChatMessages((prev) => [
      ...prev,
      { id: userId, sender: "user", text, templateId: activeTplId },
      { id: petId, sender: "pet", text: "...", templateId: activeTplId },
    ]);
    setChatDraft("");
    setIsSendingChat(true);

    try {
      const result = await sendCompanionChat({
        settings,
        modelId: activeModel.id,
        userText: text,
        history: chatMessages,
        onToken: (accumulated) => {
          setChatMessages((prev) =>
            prev.map((m) => (m.id === petId ? { ...m, text: accumulated } : m)),
          );
        },
      });

      const reply = result.content;
      setChatMessages((prev) =>
        prev.map((m) => (m.id === petId ? { ...m, text: reply } : m)),
      );

      if (inTauri && !result.isFallback && result.errorReason !== "aborted") {
        void emit(PET_EVENTS.MOCK_USER_SEND, {
          text,
          reply,
          emotion: result.emotionTag,
        }).catch(() => {});
      }
    } finally {
      setIsSendingChat(false);
    }
  }, [
    activeModel.id,
    chatDraft,
    chatMessages,
    inTauri,
    isSendingChat,
    settings,
  ]);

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
      pushDevLog("db", "info", "Backup SQLite berhasil diimpor", snap.dbPath);
      const rows = normalizeChatMessages(snap.chatMessages);
      setChatMessages(
        rows.length > 0
          ? rows.map((r) => ({ id: r.id, sender: r.sender, text: r.text, templateId: r.templateId }))
          : INITIAL_MOCK_CHAT,
      );
      showToast("Backup SQLite berhasil dipulihkan!");
    } catch (err: unknown) {
      showToast(`Gagal import backup: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsBusyBackup(false);
    }
  }, [inTauri, isBusyBackup, showToast]);

  // Hydrate full state, chat history & DB metadata from Rust store on mount
  useEffect(() => {
    void hydrateAppStore();
  }, []);

  const modelBootReady =
    !inTauri || modelLoadState === "ready" || modelLoadState === "error";

  // Dismiss startup splash once SQLite + initial model sync settle (with hard timeout)
  useEffect(() => {
    if (!bootVisible) return;
    const hardTimeout = window.setTimeout(() => {
      setBootVisible(false);
    }, 2200);

    let readyTimeout: number | undefined;
    if (dbHydrated && modelBootReady) {
      readyTimeout = window.setTimeout(() => {
        setBootVisible(false);
      }, 650);
    }

    return () => {
      window.clearTimeout(hardTimeout);
      if (readyTimeout !== undefined) window.clearTimeout(readyTimeout);
    };
  }, [bootVisible, dbHydrated, modelBootReady]);

  // Listen to state & mock chat sync from the Pet Overlay window
  useEffect(() => {
    if (!inTauri) return;
    const unlisteners: Array<() => void> = [];

    listen<{
      expressions?: string[];
      motions?: Live2DMotionEntry[];
      parameters?: Live2DParameterInfo[];
      parametersCount?: number;
      loadState?: Live2DLoadState;
    }>(PET_EVENTS.STATE_SYNC, (e) => {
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
      pushDevLog("db", "info", "Backup SQLite berhasil diimpor", snap.dbPath);
      const rows = normalizeChatMessages(snap.chatMessages);
      setChatMessages(
        rows.length > 0
          ? rows.map((r) => ({ id: r.id, sender: r.sender, text: r.text, templateId: r.templateId }))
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
    setDevLogLanguage(language);
  }, [language]);

  useEffect(() => {
    const unsubscribe = subscribeDevLogs(setDevLogs);
    pushDevLog(
      "system",
      "info",
      logText("Control Center siap", "Control Center ready", "Control Center 準備完了"),
      `inTauri=${inTauri}`,
    );
    return unsubscribe;
  }, [inTauri]);

  const t = getTranslations(language);

  const navItems: Array<{ id: SidebarTab; label: string; badge?: string }> = [
    { id: "home", label: t.nav.home },
    { id: "library", label: t.nav.library },
    { id: "chat", label: t.nav.chat },
    { id: "animation", label: t.nav.animation },
    { id: "persona", label: t.nav.persona },
    { id: "tts", label: "TTS Voice" },
    { id: "environment", label: t.nav.environment },
    { id: "plugins", label: t.nav.plugins },
    { id: "editor", label: t.nav.editor },
    { id: "settings", label: t.nav.settings },
    { id: "developer", label: t.nav.developer },
  ];

  return (
    <div className="dash-shell" data-theme={settings.theme}>
      <StartupSplash
        visible={bootVisible}
        dbReady={dbHydrated}
        modelReady={modelBootReady}
        modelName={activeModel.name}
        t={t.boot}
      />
      {/* Top Control Bar — Linear / Raycast inspired */}
      <header className="dash-topbar">
        <div className="dash-topbar-left">
          <CustomSelect
            compact
            ariaLabel={t.topbar.characterLabel}
            value={activeModel.id}
            onChange={(val) => switchModel(val)}
            options={allModels.map((m) => ({
              value: m.id,
              label: m.source === "custom" ? `Custom • ${m.name}` : m.name,
            }))}
          />

          <button
            type="button"
            className="dash-icon-btn"
            onClick={() => void emit(PET_EVENTS.RELOAD_MODEL).catch(() => {})}
            title={t.labels.reloadModel}
            aria-label={t.labels.reloadModel}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
          </button>
        </div>

        <div className="dash-topbar-center">
          <ToggleSwitch
            checked={petVisible}
            onChange={(next) => togglePetVisible(next)}
            label={t.topbar.showCharacter}
          />

          {!petVisible && (
            <button
              type="button"
              className="dash-btn-reopen"
              onClick={() => togglePetVisible(true)}
            >
              {t.topbar.reopenCharacter}
            </button>
          )}

          <ToggleSwitch
            checked={settings.alwaysOnTop}
            onChange={(next) => patchPetSettings({ alwaysOnTop: next })}
            label={t.topbar.alwaysOnTop}
          />
        </div>

        <div className="dash-topbar-right">
          <button
            type="button"
            className="dash-icon-btn"
            onClick={() =>
              patchPetSettings({
                theme: settings.theme === "light" ? "dark" : "light",
              })
            }
            title={settings.theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
            aria-label="Toggle Theme"
          >
            {settings.theme === "light" ? (
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            )}
          </button>

          <CustomSelect
            compact
            ariaLabel="Bahasa UI"
            value={language}
            onChange={(val) => patchAppState({ language: val })}
            options={[
              { value: "Indonesia", label: "ID" },
              { value: "English", label: "EN" },
              { value: "日本語", label: "JP" },
            ]}
          />

          <span className="dash-version-badge">v0.1.0</span>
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
                <span className="dash-nav-item-left">
                  <NavIcon id={item.id} />
                  <span>{item.label}</span>
                </span>
                {item.badge && <em className="dash-nav-tag">{item.badge}</em>}
              </button>
            ))}
          </nav>

          <div className="dash-sidebar-footer">
            <button
              type="button"
              className="dash-footer-plain"
              onClick={() => showToast("Versi 0.1.0 — Ruriru Companion (Live2D + SQLite)")}
            >
              {t.topbar.updates} • v0.1.0
            </button>
            <div className="dash-fps-plain">
              {liveFps !== null
                ? `${liveFps} / ${settings.targetFps} FPS`
                : `${settings.targetFps} FPS cap`}{" "}
              • Tauri v2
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

          {/* TAB 1 & 2: CHARACTER LIBRARY & ANIMASI */}
          {activeTab === "library" && (
            <Suspense fallback={<div className="dash-card">Memuat...</div>}>
              <LibraryTab
                t={t}
                language={language}
                activeModel={activeModel}
                allModels={allModels}
                modelLoadState={modelLoadState}
                expressions={expressions}
                motionsCount={motions.length}
                settings={settings}
                activeExpression={activeExpression}
                isImportingModel={isImportingModel}
                patchPetSettings={patchPetSettings}
                handleImportModel={handleImportModel}
                switchModel={switchModel}
                handleRemoveCustomModel={handleRemoveCustomModel}
                triggerExpression={triggerExpression}
                resetExpression={resetExpression}
                formatExpressionLabel={formatExpressionLabel}
              />
            </Suspense>
          )}

          {activeTab === "animation" && (
            <Suspense fallback={<div className="dash-card">Memuat...</div>}>
              <AnimationTab
                t={t}
                language={language}
                activeModel={activeModel}
                expressions={expressions}
                motions={motions}
                activeExpression={activeExpression}
                testingEmotionTag={testingEmotionTag}
                setTestingEmotionTag={setTestingEmotionTag}
                settings={settings}
                emotionUiMeta={EMOTION_UI_META}
                patchPetSettings={patchPetSettings}
                triggerExpression={triggerExpression}
                resetExpression={resetExpression}
                triggerMotion={triggerMotion}
                formatExpressionLabel={formatExpressionLabel}
                formatMotionLabel={formatMotionLabel}
                showToast={showToast}
              />
            </Suspense>
          )}

          {/* TAB 2B: DEDICATED PERSONA & TRAITS */}
          {activeTab === "persona" && (
            <PersonaTab
              t={t}
              language={language}
              title={t.sections.persona}
              settings={settings}
              patchPetSettings={patchPetSettings}
              showToast={showToast}
            />
          )}

          {activeTab === "tts" && (
            <Suspense fallback={<div className="dash-card">Memuat...</div>}>
              <TtsTab
                language={language}
                settings={settings}
                patchPetSettings={patchPetSettings}
                showToast={showToast}
              />
            </Suspense>
          )}

          {/* TAB 3 & 5: CHAT & ENVIRONMENT */}
          {activeTab === "chat" && (
            <Suspense fallback={<div className="dash-card">Memuat...</div>}>
              <ChatTab
                t={t}
                language={language}
                inTauri={inTauri}
                activeModel={activeModel}
                settings={settings}
                hasApiKey={hasApiKey}
                chatSubTab={chatSubTab}
                setChatSubTab={setChatSubTab}
                chatMessages={chatMessages}
                chatDraft={chatDraft}
                setChatDraft={setChatDraft}
                isSendingChat={isSendingChat}
                chatLogRef={chatLogRef}
                isTestingConnection={isTestingConnection}
                setIsTestingConnection={setIsTestingConnection}
                connectionTestResult={connectionTestResult}
                setConnectionTestResult={setConnectionTestResult}
                newReminderLabel={newReminderLabel}
                setNewReminderLabel={setNewReminderLabel}
                newReminderMinutes={newReminderMinutes}
                setNewReminderMinutes={setNewReminderMinutes}
                newReminderMsg={newReminderMsg}
                setNewReminderMsg={setNewReminderMsg}
                patchPetSettings={patchPetSettings}
                sendMockChat={sendMockChat}
                handleClearChat={handleClearChat}
                onOpenPersonaTab={() => setActiveTab("persona")}
                showToast={showToast}
              />
            </Suspense>
          )}

          {activeTab === "environment" && (
            <Suspense fallback={<div className="dash-card">Memuat...</div>}>
              <EnvironmentTab
                t={t}
                inTauri={inTauri}
                settings={settings}
                patchPetSettings={patchPetSettings}
                showToast={showToast}
              />
            </Suspense>
          )}

          {activeTab === "plugins" && (
            <Suspense fallback={<div className="dash-card">Memuat...</div>}>
              <PluginsTab
                title={t.sections.plugins}
                language={language}
                t={t.settingsPage}
                settings={settings}
                inTauri={inTauri}
                onPatchSettings={patchPetSettings}
                onShowToast={showToast}
              />
            </Suspense>
          )}

          {/* TAB 6: SETTINGS */}
          {activeTab === "settings" && (
            <SettingsTab
              title={t.sections.settings}
              sqliteStatusLabel={t.common.sqliteActive}
              t={t.settingsPage}
              settings={settings}
              petVisible={petVisible}
              liveFps={liveFps}
              language={language}
              dbMeta={dbMeta}
              customModelsCount={customModels.length}
              chatMessagesCount={chatMessages.length}
              isBusyBackup={isBusyBackup}
              inTauri={inTauri}
              onPatchSettings={patchPetSettings}
              onTogglePetVisible={togglePetVisible}
              onChangeLanguage={(lang) => patchAppState({ language: lang })}
              onExportBackup={() => void handleExportBackup()}
              onImportBackup={() => void handleImportBackup()}
              onResetDefaults={() => {
                clearPersistedState();
                switchModel(DEFAULT_MODEL_ID, []);
                patchAppState({
                  language: "Indonesia",
                  settings: { ...INITIAL_PET_SETTINGS },
                });
                showToast("Pengaturan & penyimpanan lokal dikembalikan ke default");
              }}
              onExitApp={() => {
                if (inTauri) void invoke("exit_companion");
              }}
              onShowToast={showToast}
            />
          )}

          {/* TAB 7: LIVE2D EDITOR / INSPECTOR */}
          {activeTab === "editor" && (
            <Suspense fallback={<div className="dash-card">Memuat...</div>}>
              <EditorTab
                t={t}
                language={language}
                inTauri={inTauri}
                activeModel={activeModel}
                expressions={expressions}
                motionsCount={motions.length}
                parameters={parameters}
                parametersCount={parametersCount}
                activeExpression={activeExpression}
                parameterOverrides={parameterOverrides}
                paramSearch={paramSearch}
                setParamSearch={setParamSearch}
                setParameterOverrides={setParameterOverrides}
                onSelectExpression={(name) => {
                  patchAppState({ activeExpression: name });
                  if (inTauri) {
                    void emit(PET_EVENTS.TRIGGER_EXPRESSION, { name }).catch(() => {});
                  }
                }}
                onResetExpression={() => {
                  patchAppState({ activeExpression: null });
                  if (inTauri) {
                    void emit(PET_EVENTS.RESET_EXPRESSION, {}).catch(() => {});
                  }
                }}
                showToast={showToast}
              />
            </Suspense>
          )}

          {/* TAB 8: DEVELOPER TERMINAL LOG */}
          {activeTab === "developer" && (
            <DeveloperTab
              title={t.sections.developer}
              logs={devLogs}
              t={t.developer}
              copyLogLabel={t.labels.copyLog}
              onClearLogs={clearDevLogs}
              onShowToast={showToast}
            />
          )}
        </main>
      </div>
    </div>
  );
}
