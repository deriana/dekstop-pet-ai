import { beforeEach, describe, expect, it } from "vitest";
import {
  loadPersistedState,
  sanitizePersistedState,
  savePersistedState,
  clearPersistedState,
} from "../utils/storage";

function installMockWindow() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: mockLocalStorage,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };
}

describe("storage", () => {
  beforeEach(() => {
    installMockWindow();
    clearPersistedState();
  });

  it("sanitizes invalid persisted state values safely", () => {
    const state = sanitizePersistedState({
      settings: {
        characterScale: 99,
        uiOpacity: -5,
        targetFps: 999,
        aiProvider: "Google Gemini",
        apiKey: "secret-key",
      },
      selectedModelId: "  ",
      language: "en",
    });

    expect(state.settings.characterScale).toBeLessThanOrEqual(2);
    expect(state.settings.uiOpacity).toBeGreaterThanOrEqual(0.15);
    expect(state.settings.targetFps).toBe(60);
    expect(state.settings.aiProvider).toBe("Google Gemini");
    expect(state.settings.apiKey).toBe("secret-key");
    expect(state.selectedModelId).toBe("witch");
    expect(state.language).toBe("en");
  });

  it("persists and reloads state round-trip via savePersistedState -> loadPersistedState", () => {
    savePersistedState({
      selectedModelId: "huohuo",
      language: "ja",
      settings: {
        ...loadPersistedState().settings,
        model: "qwen2.5:7b",
        apiKey: "sk-test-123",
      },
    });

    const loaded = loadPersistedState();
    expect(loaded.selectedModelId).toBe("huohuo");
    expect(loaded.language).toBe("ja");
    expect(loaded.settings.model).toBe("qwen2.5:7b");
    expect(loaded.settings.apiKey).toBe("sk-test-123");
  });
});
