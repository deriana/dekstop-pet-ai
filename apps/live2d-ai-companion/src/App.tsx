import { useCallback, useEffect, useRef, useState } from "react";
import { emit, listen } from "@tauri-apps/api/event";
import { Live2DCanvas } from "./components/Live2DCanvas";
import { useLive2D } from "./hooks/useLive2D";
import {
  isTauriRuntime,
  useWindowInteraction,
} from "./hooks/useWindowInteraction";
import type { CharacterModelProfile, CompanionMood } from "./types/character";
import { pickRandom } from "./utils/animation";
import { MOCK_COMPANION_REPLIES, PET_EVENTS } from "./utils/constants";
import { getAllModels, resolveActiveModel } from "./utils/models";
import {
  loadPersistedState,
  savePersistedState,
  type PetOverlaySettings,
} from "./utils/storage";

export type { PetOverlaySettings };

/**
 * Pure Transparent Desktop Pet Overlay (`main` window).
 * Inspired by Miri: zero dark backdrop box, zero corner-drifting modals.
 * All settings live in the separate `dashboard` Control Center window.
 */
export function App() {
  const initialStateRef = useRef(loadPersistedState());
  const [settings, setSettings] = useState<PetOverlaySettings>(
    () => initialStateRef.current.settings,
  );
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => initialStateRef.current.selectedModelId,
  );
  const [customModels, setCustomModels] = useState<CharacterModelProfile[]>(
    () => initialStateRef.current.customModels,
  );
  const [activeExpression, setActiveExpression] = useState<string | null>(
    () => initialStateRef.current.activeExpression,
  );
  const [chatCollapsed, setChatCollapsed] = useState<boolean>(
    () => initialStateRef.current.chatCollapsed,
  );
  const restoredExpressionAppliedRef = useRef<boolean>(false);

  const allModels = getAllModels(customModels);
  const activeModel = resolveActiveModel(allModels, selectedModelId);
  const [mockInput, setMockInput] = useState<string>("");
  const [bubbleText, setBubbleText] = useState<string>("");
  const [bubbleVisible, setBubbleVisible] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [mood, setMood] = useState<CompanionMood>("neutral");

  const hideTimerRef = useRef<number | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const inTauri = isTauriRuntime();

  const clearTimers = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (speakTimerRef.current !== null) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
  }, []);

  const speakMock = useCallback(
    (text: string, nextMood: CompanionMood = "happy") => {
      clearTimers();
      setBubbleText(text);
      setBubbleVisible(true);
      setMood(nextMood);
      setIsSpeaking(true);

      const speakDuration = Math.min(Math.max(text.length * 40, 1100), 3200);
      speakTimerRef.current = window.setTimeout(() => {
        setIsSpeaking(false);
      }, speakDuration);

      hideTimerRef.current = window.setTimeout(() => {
        setBubbleVisible(false);
        setMood("neutral");
      }, 7500);
    },
    [clearTimers],
  );

  useEffect(() => clearTimers, [clearTimers]);

  const live2d = useLive2D({
    // In Tauri mode, the transparent window itself resizes with characterScale
    scale: inTauri ? 1.0 : settings.characterScale,
    sensitivity: settings.interactionSensitivity,
    isSpeaking,
    mood,
    autoExpression: settings.autoExpression,
    modelUrl: activeModel.modelUrl,
  });

  // Persist overlay settings, active model & collapsed state automatically
  useEffect(() => {
    savePersistedState({
      settings,
      selectedModelId: activeModel.id,
      customModels,
      chatCollapsed,
      activeExpression,
    });
  }, [settings, activeModel.id, customModels, chatCollapsed, activeExpression]);

  // Reset restore flag whenever model changes
  useEffect(() => {
    restoredExpressionAppliedRef.current = false;
  }, [activeModel.modelUrl]);

  // Re-apply saved locked/active expression once the Live2D model finishes loading
  useEffect(() => {
    if (live2d.loadState !== "ready" || restoredExpressionAppliedRef.current) return;
    restoredExpressionAppliedRef.current = true;
    if (activeExpression && live2d.availableExpressions.includes(activeExpression)) {
      live2d.triggerExpression(activeExpression);
    }
  }, [live2d, activeExpression]);

  const handleCharacterClick = useCallback(
    (localX: number, localY: number) => {
      const ev = live2d.triggerTap(localX, localY);
      if (ev && settings.showSpeechBubble) {
        speakMock(ev.reactionText, ev.hitArea === "head" ? "blush" : "happy");
      }
    },
    [live2d, settings.showSpeechBubble, speakMock],
  );

  const handleClickThroughSync = useCallback((enabled: boolean) => {
    setSettings((prev) =>
      prev.clickThrough === enabled ? prev : { ...prev, clickThrough: enabled },
    );
  }, []);

  const handleAlwaysOnTopSync = useCallback((enabled: boolean) => {
    setSettings((prev) =>
      prev.alwaysOnTop === enabled ? prev : { ...prev, alwaysOnTop: enabled },
    );
  }, []);

  const windowInteraction = useWindowInteraction({
    clickThrough: settings.clickThrough,
    alwaysOnTop: settings.alwaysOnTop,
    characterScale: settings.characterScale,
    onClickThroughSync: handleClickThroughSync,
    onAlwaysOnTopSync: handleAlwaysOnTopSync,
    onGlobalCursorMove: live2d.setPointerNormalized,
    onCharacterClick: handleCharacterClick,
    isPointInsideCharacter: live2d.isPointInsideCharacter,
  });

  const handleSendMockMessage = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      const reply = pickRandom(MOCK_COMPANION_REPLIES);
      if (settings.showSpeechBubble) {
        speakMock(reply, "happy");
      }
      if (inTauri) {
        void emit(PET_EVENTS.MOCK_SPEAK, {
          userText: text,
          replyText: reply,
        }).catch(() => {});
      }
    },
    [inTauri, settings.showSpeechBubble, speakMock],
  );

  // Sync expressions list, motions & state to the separate Control Center window
  const publishState = useCallback(() => {
    if (!inTauri) return;
    void emit(PET_EVENTS.STATE_SYNC, {
      selectedModelId: activeModel.id,
      customModels,
      expressions: live2d.availableExpressions,
      motions: live2d.availableMotions,
      parametersCount: live2d.availableParameters.length,
      loadState: live2d.loadState,
      activeExpression,
      settings,
    }).catch(() => {});
  }, [
    inTauri,
    activeModel.id,
    customModels,
    live2d.availableExpressions,
    live2d.availableMotions,
    live2d.availableParameters.length,
    live2d.loadState,
    activeExpression,
    settings,
  ]);

  useEffect(() => {
    publishState();
  }, [publishState]);

  // Listen to Control Center (`dashboard`) commands via Tauri events
  useEffect(() => {
    if (!inTauri) return;
    const unlisteners: Array<() => void> = [];

    listen<Partial<PetOverlaySettings>>(PET_EVENTS.SETTINGS_PATCH, (e) => {
      setSettings((prev) => ({ ...prev, ...e.payload }));
    }).then((fn) => unlisteners.push(fn));

    listen<{ modelId: string; customModels?: CharacterModelProfile[] }>(
      PET_EVENTS.SWITCH_MODEL,
      (e) => {
        if (Array.isArray(e.payload?.customModels)) {
          setCustomModels(e.payload.customModels);
        }
        if (e.payload?.modelId) {
          setSelectedModelId((prev) => {
            if (prev !== e.payload.modelId) {
              setActiveExpression(null);
            }
            return e.payload.modelId;
          });
        }
      },
    ).then((fn) => unlisteners.push(fn));

    listen<{ name: string }>(PET_EVENTS.TRIGGER_EXPRESSION, (e) => {
      if (e.payload?.name) {
        setActiveExpression(e.payload.name);
        live2d.triggerExpression(e.payload.name);
      }
    }).then((fn) => unlisteners.push(fn));

    listen(PET_EVENTS.RESET_EXPRESSION, () => {
      setActiveExpression(null);
      live2d.resetExpression();
    }).then((fn) => unlisteners.push(fn));

    listen<{ group: string; index?: number }>(PET_EVENTS.TRIGGER_MOTION, (e) => {
      if (e.payload?.group) {
        live2d.triggerMotion(e.payload.group, e.payload.index ?? 0);
      }
    }).then((fn) => unlisteners.push(fn));

    listen<{ text: string; reply: string }>(PET_EVENTS.MOCK_USER_SEND, (e) => {
      if (e.payload?.reply) {
        speakMock(e.payload.reply, "happy");
      }
    }).then((fn) => unlisteners.push(fn));

    listen(PET_EVENTS.REQUEST_STATE, () => {
      publishState();
    }).then((fn) => unlisteners.push(fn));

    return () => {
      for (const fn of unlisteners) fn();
    };
  }, [inTauri, live2d, publishState, speakMock]);

  const submitOverlayInput = () => {
    if (!mockInput.trim()) return;
    handleSendMockMessage(mockInput);
    setMockInput("");
  };

  return (
    <main
      className="companion-root"
      onContextMenu={(e) => {
        e.preventDefault();
        void windowInteraction.openDashboard();
      }}
    >
      <Live2DCanvas
        containerRef={live2d.containerRef}
        loadState={live2d.loadState}
        errorCode={live2d.errorCode}
        errorMessage={live2d.errorMessage}
        clickThrough={settings.clickThrough}
        onPointerDown={windowInteraction.handleCanvasPointerDown}
        onPointerMove={windowInteraction.handleCanvasPointerMove}
        onPointerUp={windowInteraction.handleCanvasPointerUp}
        onPointerCancel={windowInteraction.handleCanvasPointerCancel}
        onRetry={live2d.reloadModel}
      />

      {/* Momoi-style compact speech bubble anchored near character upper shoulder */}
      {settings.showSpeechBubble && (
        <div
          className={`miri-speech-anchor ${bubbleVisible && bubbleText ? "is-visible" : "is-hidden"}`}
          aria-live="polite"
        >
          <div className="miri-speech-bubble">{bubbleText}</div>
        </div>
      )}

      {/* Momoi-style compact floating mock chat bar centered tightly at character's feet */}
      {settings.showChatBar && !settings.clickThrough && (
        <div
          className="miri-pet-bar-anchor"
          style={{ opacity: settings.uiOpacity }}
          data-interactive="true"
        >
          {chatCollapsed ? (
            <div className="miri-pet-bar is-collapsed">
              <button
                type="button"
                className="miri-bar-icon"
                onClick={() => setChatCollapsed(false)}
                title="Buka bar pesan"
              >
                ‹
              </button>
              <button
                type="button"
                className="miri-bar-icon"
                onClick={() => void windowInteraction.openDashboard()}
                title="Buka Control Center"
              >
                ⚙
              </button>
            </div>
          ) : (
            <div className="miri-pet-bar">
              <input
                type="text"
                className="miri-bar-input"
                value={mockInput}
                onChange={(e) => setMockInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submitOverlayInput();
                  }
                }}
                placeholder="Tulis pesan ke karakter..."
                aria-label="Tulis pesan mock ke karakter"
              />
              <button
                type="button"
                className="miri-bar-icon is-muted"
                disabled
                title="Voice input (Mock UI)"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0" />
                  <line x1="12" y1="18" x2="12" y2="21" />
                </svg>
              </button>
              <button
                type="button"
                className="miri-bar-icon"
                onClick={submitOverlayInput}
                disabled={!mockInput.trim()}
                title="Kirim (Mock)"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 2L11 13" />
                  <path d="M22 2L15 22L11 13L2 9L22 2Z" />
                </svg>
              </button>
              <button
                type="button"
                className="miri-bar-icon"
                onClick={() => void windowInteraction.openDashboard()}
                title="Buka Control Center (Pengaturan)"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              </button>
              <button
                type="button"
                className="miri-bar-icon"
                onClick={() => setChatCollapsed(true)}
                title="Lipat bar pesan"
              >
                ›
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
