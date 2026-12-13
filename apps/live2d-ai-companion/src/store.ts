import { useSyncExternalStore } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { isTauriRuntime } from "./hooks/useWindowInteraction";
import {
  INITIAL_PET_SETTINGS,
  loadPersistedState,
  normalizeChatMessages,
  sanitizeCustomModels,
  sanitizePersistedState,
  sanitizeSettings,
  savePersistedState,
  syncInMemoryPersistedState,
  type DatabaseMeta,
  type DatabaseSnapshot,
  type PersistedAppState,
  type StoredChatMessage,
} from "./utils/storage";

export interface AppStoreSnapshot {
  state: PersistedAppState;
  chatMessages: StoredChatMessage[];
  meta: DatabaseMeta | null;
  hydrated: boolean;
  hasApiKey: boolean;
}

const DEFAULT_SNAPSHOT: AppStoreSnapshot = {
  state: {
    selectedModelId: "witch",
    customModels: [],
    activeExpression: null,
    chatCollapsed: false,
    language: "Indonesia",
    settings: { ...INITIAL_PET_SETTINGS },
  },
  chatMessages: [],
  meta: null,
  hydrated: false,
  hasApiKey: false,
};

let currentSnapshot: AppStoreSnapshot = DEFAULT_SNAPSHOT;
const listeners = new Set<() => void>();
let unlistenStateChanged: UnlistenFn | null = null;
let pendingPatchTimer: number | null = null;
let queuedPatch: Record<string, unknown> = {};

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeAppStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAppStoreSnapshot(): AppStoreSnapshot {
  return currentSnapshot;
}

export function useAppStore(): AppStoreSnapshot {
  return useSyncExternalStore(
    subscribeAppStore,
    getAppStoreSnapshot,
    getAppStoreSnapshot,
  );
}

function applyDatabaseSnapshot(snap: DatabaseSnapshot, hasApiKey?: boolean): void {
  const nextState = snap.hasSavedState
    ? sanitizePersistedState(snap.stateJson, snap.customModels)
    : {
        ...currentSnapshot.state,
        customModels: sanitizeCustomModels(snap.customModels),
      };
  syncInMemoryPersistedState(nextState);
  currentSnapshot = {
    state: nextState,
    chatMessages: normalizeChatMessages(snap.chatMessages),
    meta: { dbPath: snap.dbPath, dbSizeBytes: snap.dbSizeBytes },
    hydrated: true,
    hasApiKey: hasApiKey ?? currentSnapshot.hasApiKey,
  };
  emitChange();
}

export async function hydrateAppStore(): Promise<AppStoreSnapshot> {
  if (!isTauriRuntime()) {
    const local = loadPersistedState();
    currentSnapshot = {
      state: local,
      chatMessages: [],
      meta: null,
      hydrated: true,
      hasApiKey: Boolean(local.settings.apiKey.trim()),
    };
    emitChange();
    return currentSnapshot;
  }

  if (!unlistenStateChanged) {
    unlistenStateChanged = await listen<DatabaseSnapshot>("state-changed", (e) => {
      if (e.payload) {
        applyDatabaseSnapshot(e.payload);
      }
    });
  }

  try {
    const [snap, hasKey] = await Promise.all([
      invoke<DatabaseSnapshot>("db_load_state"),
      invoke<boolean>("secrets_has_api_key").catch(() => false),
    ]);
    applyDatabaseSnapshot(snap, hasKey);
    return currentSnapshot;
  } catch (err) {
    console.error("[Store] hydrateAppStore failed:", err);
    currentSnapshot = { ...currentSnapshot, hydrated: true };
    emitChange();
    return currentSnapshot;
  }
}

function mergePatchObjects(
  base: Record<string, unknown>,
  incoming: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(incoming)) {
    if (
      v &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      out[k] &&
      typeof out[k] === "object" &&
      !Array.isArray(out[k])
    ) {
      out[k] = mergePatchObjects(
        out[k] as Record<string, unknown>,
        v as Record<string, unknown>,
      );
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function patchAppState(patch: Partial<PersistedAppState>): void {
  const prev = currentSnapshot.state;
  const nextState: PersistedAppState = {
    settings: patch.settings
      ? sanitizeSettings({ ...prev.settings, ...patch.settings })
      : prev.settings,
    selectedModelId:
      typeof patch.selectedModelId === "string" && patch.selectedModelId.trim()
        ? patch.selectedModelId
        : prev.selectedModelId,
    customModels: patch.customModels
      ? sanitizeCustomModels(patch.customModels)
      : prev.customModels,
    activeExpression:
      patch.activeExpression !== undefined
        ? patch.activeExpression
        : prev.activeExpression,
    chatCollapsed:
      typeof patch.chatCollapsed === "boolean"
        ? patch.chatCollapsed
        : prev.chatCollapsed,
    language:
      typeof patch.language === "string" && patch.language.trim()
        ? patch.language
        : prev.language,
  };

  let nextHasKey = currentSnapshot.hasApiKey;
  if (patch.settings && typeof patch.settings.apiKey === "string") {
    const trimmed = patch.settings.apiKey.trim();
    if (isTauriRuntime()) {
      if (trimmed) {
        nextHasKey = true;
        void invoke<boolean>("secrets_set_api_key", { apiKey: trimmed }).catch(
          () => {},
        );
      }
      nextState.settings = { ...nextState.settings, apiKey: "" };
    } else {
      nextHasKey = Boolean(trimmed);
    }
  }

  syncInMemoryPersistedState(nextState);
  currentSnapshot = {
    ...currentSnapshot,
    state: nextState,
    hasApiKey: nextHasKey,
  };
  emitChange();

  if (!isTauriRuntime()) {
    savePersistedState(patch);
    return;
  }

  const serializablePatch: Record<string, unknown> = {};
  if (patch.settings) {
    const { apiKey: _ignored, ...restSettings } = patch.settings;
    if (Object.keys(restSettings).length > 0) {
      serializablePatch.settings = restSettings;
    }
  }
  if (patch.selectedModelId !== undefined) {
    serializablePatch.selectedModelId = nextState.selectedModelId;
  }
  if (patch.activeExpression !== undefined) {
    serializablePatch.activeExpression = nextState.activeExpression;
  }
  if (patch.chatCollapsed !== undefined) {
    serializablePatch.chatCollapsed = nextState.chatCollapsed;
  }
  if (patch.language !== undefined) {
    serializablePatch.language = nextState.language;
  }

  if (Object.keys(serializablePatch).length > 0) {
    queuedPatch = mergePatchObjects(queuedPatch, serializablePatch);
    if (pendingPatchTimer !== null) {
      window.clearTimeout(pendingPatchTimer);
    }
    pendingPatchTimer = window.setTimeout(() => {
      const toSend = queuedPatch;
      queuedPatch = {};
      pendingPatchTimer = null;
      void invoke<DatabaseSnapshot>("db_patch_settings", { patch: toSend }).catch(
        (err) => {
          console.error("[Store] db_patch_settings failed:", err);
        },
      );
    }, 100);
  }
}

export async function clearStoredApiKey(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("secrets_clear_api_key");
  }
  currentSnapshot = { ...currentSnapshot, hasApiKey: false };
  emitChange();
}
