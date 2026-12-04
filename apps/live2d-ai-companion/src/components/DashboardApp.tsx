import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import type { PetOverlaySettings } from "../App";
import { CustomSelect } from "./CustomSelect";
import { DeveloperTab } from "./DeveloperTab";
import { HomeTab } from "./HomeTab";
import { Live2DBlueprint } from "./Live2DBlueprint";
import { NavIcon } from "./NavIcons";
import { PersonaTab } from "./PersonaTab";
import { SettingsTab } from "./SettingsTab";
import { StartupSplash } from "./StartupSplash";
import { ToggleSwitch } from "./ToggleSwitch";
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
import { sendBasicOllamaChat } from "../services/ollama";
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
import {
  EMOTION_TAGS,
  resolveExpressionForEmotion,
  type EmotionTag,
} from "../utils/emotions";
import { getTranslations } from "../utils/i18n";
import {
  DEFAULT_MODEL_ID,
  getAllModels,
  resolveActiveModel,
} from "../utils/models";
import {
  appendChatMessageSQLite,
  clearChatMessagesSQLite,
  compileSystemPromptFromPayload,
  clearPersistedState,
  exportDatabaseBackup,
  hydrateFromSQLite,
  importDatabaseBackup,
  INITIAL_PET_SETTINGS,
  loadPersistedState,
  normalizeChatMessages,
  sanitizePersistedState,
  savePersistedState,
  type CustomReminderItem,
  type AiResponseLanguage,
  type DatabaseMeta,
  type DatabaseSnapshot,
  type ReactionSettings,
} from "../utils/storage";

type SidebarTab =
  | "home"
  | "library"
  | "animation"
  | "persona"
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

const EMOTION_UI_META: Record<
  EmotionTag,
  { label: string; dotColor: string }
> = {
  NEUTRAL: { label: "Tenang / Normal", dotColor: "#94A3B8" },
  HAPPY: { label: "Senang / Ceria", dotColor: "#34D399" },
  SHY: { label: "Malu-malu", dotColor: "#F472B6" },
  SAD: { label: "Sedih", dotColor: "#60A5FA" },
  ANGRY: { label: "Kesal / Marah", dotColor: "#F87171" },
  CURIOUS: { label: "Penasaran", dotColor: "#A78BFA" },
  SURPRISED: { label: "Kaget", dotColor: "#FBBF24" },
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
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);
  const [testingEmotionTag, setTestingEmotionTag] = useState<EmotionTag | null>(null);
  const chatLogRef = useRef<HTMLDivElement | null>(null);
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

  useEffect(() => {
    const el = chatLogRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [chatMessages, activeTab, chatSubTab]);

  const [mockTtsEngine, setMockTtsEngine] = useState<string>("VOICEVOX (Mock)");
  const [mockTtsSpeed, setMockTtsSpeed] = useState<number>(1.0);
  const [mockTtsPitch, setMockTtsPitch] = useState<number>(0.0);
  const [mockAutoHideFullscreen, setMockAutoHideFullscreen] = useState<boolean>(true);
  const [mockWindStrength, setMockWindStrength] = useState<number>(0.35);
  const [liveFps, setLiveFps] = useState<number | null>(null);
  const [dbHydrated, setDbHydrated] = useState<boolean>(!inTauri);
  const [bootVisible, setBootVisible] = useState<boolean>(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [devLogs, setDevLogs] = useState<DevLogEntry[]>([]);
  const [newReminderLabel, setNewReminderLabel] = useState<string>("");
  const [newReminderMsg, setNewReminderMsg] = useState<string>("");
  const [newReminderMinutes, setNewReminderMinutes] = useState<number>(30);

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

  const sendMockChat = useCallback(async () => {
    const text = chatDraft.trim();
    if (!text || isSendingChat) return;

    const now = Date.now();
    const userId = `u-${now}`;
    const petId = `p-${now + 1}`;
    const historySnapshot = chatMessages.slice(-6);

    setChatMessages((prev) => [
      ...prev,
      { id: userId, sender: "user", text },
      { id: petId, sender: "pet", text: "..." },
    ]);
    setChatDraft("");
    setIsSendingChat(true);

    try {
      const result = await sendBasicOllamaChat({
        endpoint: settings.ollamaEndpoint,
        model: settings.model,
        provider: settings.aiProvider,
        apiKey: settings.apiKey,
        systemPrompt:
          settings.systemPrompt ||
          compileSystemPromptFromPayload(settings.personaPayload),
        responseLanguage: settings.aiResponseLanguage,
        userText: text,
        history: historySnapshot,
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

      if (inTauri) {
        void appendChatMessageSQLite(userId, activeModel.id, "user", text);
        void appendChatMessageSQLite(petId, activeModel.id, "pet", reply);
        void emit(PET_EVENTS.MOCK_USER_SEND, {
          text,
          reply,
          mood: result.mood,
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
    settings.aiProvider,
    settings.aiResponseLanguage,
    settings.apiKey,
    settings.model,
    settings.ollamaEndpoint,
    settings.personaPayload,
    settings.systemPrompt,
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
    hydrateFromSQLite()
      .then(({ state, chatMessages: storedChats, meta }) => {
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
      })
      .finally(() => {
        if (active) setDbHydrated(true);
      });
    return () => {
      active = false;
    };
  }, [inTauri]);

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
    setDevLogLanguage(language);
    savePersistedState({ language });
    if (inTauri) {
      void emit(PET_EVENTS.LANGUAGE_CHANGE, { language }).catch(() => {});
    }
  }, [inTauri, language]);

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

  const navGroups: Array<{
    groupLabel: string;
    items: Array<{ id: SidebarTab; label: string; badge?: string }>;
  }> = [
    {
      groupLabel: "UTAMA",
      items: [
        { id: "home", label: t.nav.home },
        { id: "library", label: t.nav.library },
        { id: "chat", label: t.nav.chat },
      ],
    },
    {
      groupLabel: "KUSTOMISASI",
      items: [
        { id: "animation", label: t.nav.animation },
        { id: "persona", label: t.nav.persona },
        { id: "voice", label: t.nav.voice, badge: "Preview" },
        { id: "environment", label: t.nav.environment },
      ],
    },
    {
      groupLabel: "SISTEM",
      items: [
        { id: "editor", label: t.nav.editor },
        { id: "settings", label: t.nav.settings },
        { id: "developer", label: t.nav.developer },
      ],
    },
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
            onChange={(val) => setLanguage(val)}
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
            {navGroups.map((group) => (
              <div key={group.groupLabel} className="dash-nav-group">
                <div className="dash-nav-group-label">{group.groupLabel}</div>
                {group.items.map((item) => (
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
              </div>
            ))}
          </nav>

          <div className="dash-sidebar-footer">
            <div className="dash-status-card">
              <button
                type="button"
                className="dash-footer-btn"
                onClick={() => showToast("Versi 0.1.0 — Ruriru Companion (Live2D + SQLite)")}
              >
                <span>{t.topbar.updates}</span>
                <span className="dash-footer-ver">v0.1.0</span>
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
          )}

          {/* TAB 2: ANIMASI */}
          {activeTab === "animation" && (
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
                    const meta = EMOTION_UI_META[tag];
                    const currentMap = settings.modelExpressionMappings[activeModel.id] ?? {};
                    const selectedVal = currentMap[tag] ?? "__auto__";
                    const autoResolved = resolveExpressionForEmotion(tag, expressions);
                    const autoLabel =
                      autoResolved === "__reset__"
                        ? "Normal (Reset)"
                        : autoResolved
                          ? formatExpressionLabel(autoResolved, activeModel)
                          : "Belum ada cocok";
                    const isTesting = testingEmotionTag === tag;
                    return (
                      <div key={tag} className="dash-emotion-row">
                        <div className="dash-emotion-info">
                          <span className="dash-emotion-pill">
                            <i
                              className="dash-emotion-dot"
                              style={{ background: meta.dotColor }}
                            />
                            <code>{tag}</code>
                          </span>
                          <span className="dash-emotion-human">{meta.label}</span>
                        </div>

                        <CustomSelect
                          ariaLabel={`Ekspresi untuk ${meta.label}`}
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
                            );
                            if (resolved === "__reset__") {
                              resetExpression();
                            } else if (resolved) {
                              triggerExpression(resolved);
                            } else {
                              showToast(`Belum ada ekspresi cocok untuk ${meta.label}`);
                            }
                          }}
                        >
                          <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                            <polygon points="6 4 20 12 6 20 6 4" />
                          </svg>
                          <span>{isTesting ? "Aktif" : "Tes"}</span>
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
          )}

          {/* TAB 2B: DEDICATED PERSONA & TRAITS */}
          {activeTab === "persona" && (
            <PersonaTab
              t={t}
              title={t.sections.persona}
              settings={settings}
              patchPetSettings={patchPetSettings}
              showToast={showToast}
            />
          )}

          {/* TAB 3: CHAT (Miri-style with 6 sub-tabs, Mock UI) */}
          {activeTab === "chat" && (
            <section className="dash-section">
              <div className="dash-section-head">
                <h1>Chat</h1>
                <span className="dash-badge-live">{t.common.localChatReactions}</span>
              </div>

              <div className="dash-subtabs">
                {(
                  [
                    ["chat", t.chatSubtabs.chat],
                    ["display", t.chatSubtabs.display],
                    ["apikey", t.chatSubtabs.apikey],
                    ["memory", t.chatSubtabs.memory],
                    ["persona", t.chatSubtabs.persona],
                    ["reactions", t.chatSubtabs.reactions],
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
                      <span>
                        {t.tabs.chat.talkWith}{" "}
                        {settings.personaPayload.identity.name.trim() || activeModel.name}
                      </span>
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        onClick={handleClearChat}
                      >
                        {t.tabs.chat.newChat}
                      </button>
                    </div>

                    <div className="dash-chat-log" ref={chatLogRef}>
                      {chatMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`dash-chat-row ${msg.sender === "user" ? "is-user" : "is-pet"}`}
                        >
                          <div className="dash-chat-bubble">
                            <span className="dash-chat-author">
                              {msg.sender === "user"
                                ? "You"
                                : settings.personaPayload.identity.name.trim() || activeModel.name}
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
                            void sendMockChat();
                          }
                        }}
                        placeholder={t.tabs.chat.inputPlaceholder}
                      />
                      <button
                        type="button"
                        className="dash-btn-primary"
                        onClick={() => void sendMockChat()}
                        disabled={!chatDraft.trim() || isSendingChat}
                      >
                        {isSendingChat ? "..." : t.tabs.chat.send}
                      </button>
                    </div>
                  </div>

                  <div className="dash-card">
                    <h3>{t.tabs.chat.mockMethodTitle}</h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      <div className="dash-inline-field">
                        <span>Bahasa Balasan AI</span>
                        <CustomSelect
                          ariaLabel="Bahasa Balasan AI"
                          value={settings.aiResponseLanguage}
                          onChange={(val) =>
                            patchPetSettings({
                              aiResponseLanguage: val as AiResponseLanguage,
                            })
                          }
                          options={[
                            { value: "auto", label: "Otomatis (Ikuti bahasa user)" },
                            { value: "Indonesia", label: "Indonesia" },
                            { value: "English", label: "English" },
                            { value: "日本語", label: "日本語 (Jepang)" },
                          ]}
                        />
                      </div>
                      <small className="dash-muted">
                        Misal kamu chat pakai bahasa Indonesia tapi pilih <strong>日本語</strong>{" "}
                        atau <strong>English</strong>, AI akan membalas dalam bahasa yang dipilih.
                      </small>
                    </div>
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
                    <div className="dash-field">
                      <span>LLM Provider</span>
                      <CustomSelect
                        ariaLabel="LLM Provider"
                        value={settings.aiProvider}
                        onChange={(nextProvider) => {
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
                        options={[
                          { value: "Ollama (Lokal)", label: "Ollama (Lokal)" },
                          { value: "OpenAI Compatible", label: "OpenAI Compatible" },
                          { value: "Google Gemini", label: "Google Gemini" },
                          { value: "Anthropic Claude", label: "Anthropic Claude" },
                          { value: "OpenRouter", label: "OpenRouter" },
                        ]}
                      />
                    </div>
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

              {chatSubTab === "persona" && (
                <div className="dash-card">
                  <div className="dash-card-head-row">
                    <div>
                      <h3 style={{ margin: 0 }}>
                        Persona Aktif: {settings.personaPayload.identity.name} ({settings.personaPayload.identity.archetype})
                      </h3>
                      <p className="dash-muted" style={{ margin: "4px 0 0" }}>
                        {settings.personaPayload.identity.role} • {settings.personaPayload.personality.core_traits.join(", ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="dash-btn-primary"
                      onClick={() => setActiveTab("persona")}
                    >
                      Buka Tab Persona &amp; Sifat
                    </button>
                  </div>
                  <p className="dash-muted" style={{ margin: 0 }}>
                    Pengaturan lengkap sifat (core traits, dere/tsun triggers), gaya bicara,
                    catchphrases, batasan, contoh dialog, dan JSON payload kini tersedia di tab
                    khusus <strong>Persona &amp; Sifat</strong> di sidebar kiri.
                  </p>
                </div>
              )}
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
                <h1>{t.sections.voice}</h1>
                <span className="dash-badge-live">{t.common.active}</span>
              </div>

              <div className="dash-card">
                <div className="dash-form-stack">
                  <div className="dash-field">
                    <span>{t.tabs.voice.ttsEngine}</span>
                    <CustomSelect
                      ariaLabel={t.tabs.voice.ttsEngine}
                      value={mockTtsEngine}
                      onChange={(val) => {
                        setMockTtsEngine(val);
                        pushDevLog(
                          "tts",
                          "info",
                          logText(
                            `Engine TTS diubah ke ${val}`,
                            `TTS engine changed to ${val}`,
                            `TTS エンジンを変更: ${val}`,
                          ),
                        );
                      }}
                      options={[
                        { value: "VOICEVOX (Mock)", label: "VOICEVOX (Mock)" },
                        { value: "AivisSpeech (Mock)", label: "AivisSpeech (Mock)" },
                        { value: "Edge TTS (Mock)", label: "Edge TTS (Mock)" },
                        { value: "Off (Lip-Sync Simulation Only)", label: "Off (Lip-Sync Simulation Only)" },
                      ]}
                    />
                  </div>

                  <div className="dash-control-group">
                    <div className="dash-range-head">
                      <span>{t.tabs.voice.speechSpeed}</span>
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
                      <span>{t.tabs.voice.speechPitch}</span>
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
                      showToast("Lip-sync simulation sent to character");
                    }}
                  >
                    {t.tabs.voice.testLipSync}
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* TAB 5: ENVIRONMENT */}
          {activeTab === "environment" && (
            <section className="dash-section">
              <div className="dash-section-head">
                <h1>{t.sections.environment}</h1>
                <span className="dash-badge-live">{t.common.active}</span>
              </div>

              <div className="dash-card">
                <div className="dash-toggle-list">
                  <label className="dash-switch-row">
                    <div>
                      <strong>{t.tabs.environment.autoHideTitle}</strong>
                      <small>{t.tabs.environment.autoHideDesc}</small>
                    </div>
                    <input
                      type="checkbox"
                      checked={mockAutoHideFullscreen}
                      onChange={(e) => setMockAutoHideFullscreen(e.target.checked)}
                    />
                  </label>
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
              onChangeLanguage={setLanguage}
              onExportBackup={() => void handleExportBackup()}
              onImportBackup={() => void handleImportBackup()}
              onResetDefaults={() => {
                clearPersistedState();
                setCustomModels([]);
                switchModel(DEFAULT_MODEL_ID, []);
                setLanguage("Indonesia");
                patchPetSettings({
                  ...INITIAL_PET_SETTINGS,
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
                      {motions.length} {t.tabs.editor.registeredUnit}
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
