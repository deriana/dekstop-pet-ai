import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { Live2DCanvas } from "./components/Live2DCanvas";
import { useLive2D } from "./hooks/useLive2D";
import {
  isTauriRuntime,
  useWindowInteraction,
  type DragDirection,
} from "./hooks/useWindowInteraction";
import {
  generateDynamicStartupGreeting,
  generateInteractionReaction,
  sendCompanionChat,
  type InteractionReactionKind,
} from "./services/chat";
import { createStreamingTtsSession, speakWithTtsBridge } from "./services/tts";
import type { CharacterModelProfile } from "./types/character";
import { pickRandom } from "./utils/animation";
import {
  getLocalizedPetReactions,
  PET_EVENTS,
  resolvePetBubbleLanguage,
} from "./utils/constants";
import { logText, pushDevLog, setDevLogLanguage } from "./utils/devLog";
import type { EmotionTag } from "./utils/emotions";
import { getTranslations } from "./utils/i18n";
import { getAllModels, resolveActiveModel } from "./utils/models";
import {
  hydrateAppStore,
  patchAppState,
  useAppStore,
} from "./store";
import type { PetOverlaySettings } from "./utils/storage";

export type { PetOverlaySettings };

/**
 * Pure Transparent Desktop Pet Overlay (`main` window).
 * Inspired by Miri: zero dark backdrop box, zero corner-drifting modals.
 * All settings live in the separate `dashboard` Control Center window.
 */
export function App() {
  const { state: storeState, hydrated } = useAppStore();
  const {
    settings,
    selectedModelId,
    customModels,
    activeExpression,
    chatCollapsed,
    language,
  } = storeState;
  const restoredExpressionAppliedRef = useRef<boolean>(false);

  // Sync devLog language with active UI language
  useEffect(() => {
    setDevLogLanguage(language);
  }, [language]);

  // Hydrate authoritative settings & custom models from Rust store on startup
  useEffect(() => {
    void hydrateAppStore();
  }, []);

  const allModels = getAllModels(customModels);
  const activeModel = resolveActiveModel(allModels, selectedModelId);
  const [mockInput, setMockInput] = useState<string>("");
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);
  const [bubbleText, setBubbleText] = useState<string>("");
  const [bubbleVisible, setBubbleVisible] = useState<boolean>(false);
  const [bubbleKind, setBubbleKind] = useState<"chat" | "reminder">("chat");
  const [bubbleReminderLabel, setBubbleReminderLabel] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [activeEmotion, setActiveEmotion] = useState<EmotionTag>("NEUTRAL");

  const bubbleLang = resolvePetBubbleLanguage(settings.aiResponseLanguage, language);
  const localizedReactions = getLocalizedPetReactions(bubbleLang);

  const hideTimerRef = useRef<number | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const startupGreetedRef = useRef<boolean>(false);
  const initialPosAppliedRef = useRef<boolean>(false);
  const lastDragReactionAtRef = useRef<number>(0);
  const lastAiInteractionAtRef = useRef<number>(0);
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
    (
      text: string,
      emotionTag: EmotionTag = "HAPPY",
      options?: {
        kind?: "chat" | "reminder";
        reminderLabel?: string;
        durationMs?: number;
      },
    ) => {
      clearTimers();
      setBubbleText(text);
      setBubbleKind(options?.kind ?? "chat");
      setBubbleReminderLabel(options?.reminderLabel ?? null);
      setBubbleVisible(true);
      setActiveEmotion(emotionTag);
      const activeTpl =
        settings.personaMode === "template" && settings.activeTemplateId
          ? settings.characterTemplates.find(
              (tpl) => tpl.id === settings.activeTemplateId && tpl.enabled,
            )
          : undefined;
      const useTts = settings.tts.enabled && settings.tts.autoSpeakReplies;
      setIsSpeaking(!useTts || settings.tts.syncLipSync);

      const speakDuration = Math.min(Math.max(text.length * 40, 1100), 3200);
      if (useTts) {
        void speakWithTtsBridge({
          text,
          tts: settings.tts,
          characterVoice: activeTpl?.ttsVoice,
          responseLanguage:
            activeTpl && activeTpl.responseLanguage !== "auto"
              ? activeTpl.responseLanguage
              : settings.aiResponseLanguage,
          onStart: () => {
            if (settings.tts.syncLipSync) setIsSpeaking(true);
          },
          onEnd: () => {
            setIsSpeaking(false);
          },
        }).then((played) => {
          if (!played) {
            speakTimerRef.current = window.setTimeout(() => {
              setIsSpeaking(false);
            }, speakDuration);
          }
        });
      } else {
        speakTimerRef.current = window.setTimeout(() => {
          setIsSpeaking(false);
        }, speakDuration);
      }

      hideTimerRef.current = window.setTimeout(() => {
        setBubbleVisible(false);
        setActiveEmotion("NEUTRAL");
      }, options?.durationMs ?? 7500);
    },
    [
      clearTimers,
      settings.activeTemplateId,
      settings.aiResponseLanguage,
      settings.characterTemplates,
      settings.personaMode,
      settings.tts,
    ],
  );

  useEffect(() => clearTimers, [clearTimers]);

  const live2d = useLive2D({
    // In Tauri mode, the transparent window itself resizes with characterScale
    scale: inTauri ? 1.0 : settings.characterScale,
    sensitivity: settings.interactionSensitivity,
    isSpeaking,
    emotionTag: activeEmotion,
    expressionMapping: settings.modelExpressionMappings[activeModel.id],
    modelDefaults: activeModel.emotionDefaults,
    safeIdleExpressions: activeModel.safeIdleExpressions,
    lockedExpression: activeExpression,
    autoExpression: settings.autoExpression,
    targetFps: settings.targetFps,
    modelUrl: activeModel.modelUrl,
  });

  // Report live PIXI ticker FPS to the Dashboard footer once per second (zero per-frame React renders)
  useEffect(() => {
    if (!inTauri || live2d.loadState !== "ready") return;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      void emit(PET_EVENTS.FPS_UPDATE, {
        fps: live2d.getCurrentFps(),
        targetFps: settings.targetFps,
      }).catch(() => {});
    }, 1000);
    return () => window.clearInterval(interval);
  }, [inTauri, live2d, live2d.loadState, settings.targetFps]);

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

  const triggerInteractionReaction = useCallback(
    (
      kind: InteractionReactionKind,
      fallbackText: string,
      emotion: EmotionTag,
      direction?: string,
    ) => {
      if (!settings.showSpeechBubble) {
        setActiveEmotion(emotion);
        return;
      }
      if (!settings.reactions.aiInteractionEnabled) {
        speakMock(fallbackText, emotion);
        return;
      }
      const now = Date.now();
      if (now - lastAiInteractionAtRef.current < 4500) {
        setActiveEmotion(emotion);
        return;
      }
      lastAiInteractionAtRef.current = now;
      setActiveEmotion(emotion);
      void generateInteractionReaction(settings, kind, direction).then((aiReply) => {
        speakMock(aiReply || fallbackText, emotion);
      });
    },
    [settings, speakMock],
  );

  const handleCharacterClick = useCallback(
    (localX: number, localY: number) => {
      const ev = live2d.triggerTap(localX, localY);
      if (!ev) return;
      const area = ev.hitArea === "head" ? "head" : ev.hitArea === "body" ? "body" : "default";
      const tapEmotion: EmotionTag = area === "head" ? "SHY" : "HAPPY";
      const kind: InteractionReactionKind =
        area === "head" ? "tap_head" : area === "body" ? "tap_body" : "tap_default";
      triggerInteractionReaction(kind, pickRandom(localizedReactions.tap[area]), tapEmotion);
    },
    [live2d, localizedReactions, triggerInteractionReaction],
  );

  const handleClickThroughSync = useCallback((enabled: boolean) => {
    patchAppState({ settings: { ...settings, clickThrough: enabled } });
  }, [settings]);

  const handleAlwaysOnTopSync = useCallback((enabled: boolean) => {
    patchAppState({ settings: { ...settings, alwaysOnTop: enabled } });
  }, [settings]);

  const handleCharacterDragEnd = useCallback(async () => {
    if (!inTauri) return;
    try {
      const pos = settings.snapToTaskbar
        ? await invoke<[number, number] | null>("snap_pet_to_taskbar")
        : await invoke<[number, number] | null>("get_pet_position");
      if (pos) {
        const nextPos = { x: pos[0], y: pos[1] };
        patchAppState({ settings: { ...settings, petPosition: nextPos } });
      }
    } catch {
      // Ignore on Wayland/Linux
    }
  }, [inTauri, settings]);

  const handleCharacterDragStart = useCallback(
    (direction: DragDirection) => {
      if (!settings.reactions.dragReactionEnabled) return;
      const now = Date.now();
      if (now - lastDragReactionAtRef.current < 3200) return;
      lastDragReactionAtRef.current = now;
      triggerInteractionReaction(
        "drag",
        pickRandom(localizedReactions.drag[direction]),
        "SURPRISED",
        direction,
      );
      pushDevLog(
        "system",
        "info",
        logText(
          `Reaksi drag pet (${direction})`,
          `Pet drag reaction (${direction})`,
          `ドラッグ反応 (${direction})`,
        ),
      );
    },
    [
      inTauri,
      localizedReactions,
      settings.reactions.dragReactionEnabled,
      settings.snapToTaskbar,
      triggerInteractionReaction,
    ],
  );

  const handleCharacterHold = useCallback(() => {
    if (!settings.reactions.petHoldReactionEnabled) return;
    triggerInteractionReaction("hold", pickRandom(localizedReactions.hold), "CURIOUS");
    pushDevLog(
      "system",
      "info",
      logText("Reaksi pegang tahan", "Pet hold reaction", "長押し反応"),
    );
  }, [
    localizedReactions,
    settings.reactions.petHoldReactionEnabled,
    triggerInteractionReaction,
  ]);

  const handleCharacterPet = useCallback(() => {
    if (!settings.reactions.petHoldReactionEnabled) return;
    triggerInteractionReaction("headpat", pickRandom(localizedReactions.petHead), "SHY");
    pushDevLog(
      "system",
      "info",
      logText("Reaksi elus kepala", "Headpat reaction", "なでなで反応"),
    );
  }, [
    localizedReactions,
    settings.reactions.petHoldReactionEnabled,
    triggerInteractionReaction,
  ]);

  const windowInteraction = useWindowInteraction({
    clickThrough: settings.clickThrough,
    alwaysOnTop: settings.alwaysOnTop,
    characterScale: settings.characterScale,
    onClickThroughSync: handleClickThroughSync,
    onAlwaysOnTopSync: handleAlwaysOnTopSync,
    onGlobalCursorMove: live2d.setPointerNormalized,
    onCharacterClick: handleCharacterClick,
    onCharacterDragStart: handleCharacterDragStart,
    onCharacterDragEnd: handleCharacterDragEnd,
    onCharacterHold: handleCharacterHold,
    onCharacterPet: handleCharacterPet,
    isPointInsideCharacter: live2d.isPointInsideCharacter,
  });

  // Restore saved pet position or snap to taskbar on boot (Windows/macOS)
  useEffect(() => {
    if (!hydrated || !inTauri || initialPosAppliedRef.current) return;
    initialPosAppliedRef.current = true;
    const timer = window.setTimeout(async () => {
      try {
        if (settings.snapToTaskbar) {
          await invoke("snap_pet_to_taskbar");
        } else if (settings.petPosition) {
          await invoke("set_pet_position", {
            x: settings.petPosition.x,
            y: settings.petPosition.y,
          });
        }
      } catch {
        // Ignore on Wayland/Hyprland
      }
    }, 240);
    return () => window.clearTimeout(timer);
  }, [hydrated, inTauri, settings.petPosition, settings.snapToTaskbar]);

  // Startup greeting once after SQLite hydration & model load (generated dynamically by AI agent)
  useEffect(() => {
    if (!hydrated || live2d.loadState !== "ready" || startupGreetedRef.current) return;
    startupGreetedRef.current = true;
    if (!settings.reactions.startupGreetingEnabled || !settings.showSpeechBubble) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const dynamicGreeting = await generateDynamicStartupGreeting(settings);
      if (cancelled) return;
      speakMock(dynamicGreeting || localizedReactions.greeting, "HAPPY");
    }, 650);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    hydrated,
    live2d.loadState,
    localizedReactions.greeting,
    settings,
    speakMock,
  ]);

  // Scheduled reminder timers (Rest, Water, and Custom user reminders)
  useEffect(() => {
    if (!hydrated) return;
    const timers: number[] = [];
    const { reactions } = settings;

    const scheduleReminder = (label: string, message: string, minutes: number) => {
      const ms = Math.max(1, minutes) * 60_000;
      const id = window.setInterval(() => {
        speakMock(message, "HAPPY", {
          kind: "reminder",
          reminderLabel: label,
          durationMs: 14_000,
        });
        pushDevLog(
          "system",
          "info",
          logText(
            `Pengingat aktif: ${label}`,
            `Reminder triggered: ${label}`,
            `リマインダー通知: ${label}`,
          ),
          message,
        );
      }, ms);
      timers.push(id);
    };

    if (reactions.restReminderEnabled) {
      scheduleReminder(
        localizedReactions.restReminderLabel,
        localizedReactions.restReminderMessage(reactions.restIntervalMinutes),
        reactions.restIntervalMinutes,
      );
    }
    if (reactions.waterReminderEnabled) {
      scheduleReminder(
        localizedReactions.waterReminderLabel,
        localizedReactions.waterReminderMessage,
        reactions.waterIntervalMinutes,
      );
    }
    for (const custom of reactions.customReminders) {
      if (custom.enabled) {
        scheduleReminder(custom.label, custom.message, custom.intervalMinutes);
      }
    }

    return () => {
      for (const id of timers) window.clearInterval(id);
    };
  }, [hydrated, settings.reactions, speakMock]);

  const handleSendMockMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isSendingChat) return;

      setIsSendingChat(true);
      if (settings.showSpeechBubble) {
        clearTimers();
        setBubbleText("...");
        setBubbleKind("chat");
        setBubbleReminderLabel(null);
        setBubbleVisible(true);
        setActiveEmotion("CURIOUS");
      }

      const activeTpl =
        settings.personaMode === "template" && settings.activeTemplateId
          ? settings.characterTemplates.find(
              (tpl) => tpl.id === settings.activeTemplateId && tpl.enabled,
            )
          : undefined;
      const streamingTts =
        settings.tts.enabled && settings.tts.autoSpeakReplies
          ? createStreamingTtsSession({
              tts: settings.tts,
              characterVoice: activeTpl?.ttsVoice,
              responseLanguage:
                activeTpl && activeTpl.responseLanguage !== "auto"
                  ? activeTpl.responseLanguage
                  : settings.aiResponseLanguage,
              onStart: () => {
                if (settings.tts.syncLipSync) setIsSpeaking(true);
              },
              onEnd: () => {
                setIsSpeaking(false);
              },
            })
          : null;

      try {
        const result = await sendCompanionChat({
          settings,
          modelId: activeModel.id,
          userText: text,
          onEmotion: (tag) => {
            setActiveEmotion(tag);
          },
          onToken: (accumulated) => {
            if (settings.showSpeechBubble) {
              setBubbleText(accumulated);
            }
            streamingTts?.pushAccumulated(accumulated);
          },
        });

        const reply = result.content;
        if (streamingTts && !result.isFallback && result.errorReason !== "aborted") {
          if (settings.showSpeechBubble) {
            clearTimers();
            setBubbleText(reply);
            setBubbleKind("chat");
            setBubbleReminderLabel(null);
            setBubbleVisible(true);
          }
          setActiveEmotion(result.emotionTag);
          void streamingTts.finish(reply).then(() => {
            if (settings.showSpeechBubble) {
              hideTimerRef.current = window.setTimeout(() => {
                setBubbleVisible(false);
                setActiveEmotion("NEUTRAL");
              }, 7500);
            }
          });
        } else {
          streamingTts?.cancel();
          if (settings.showSpeechBubble) {
            speakMock(reply, result.emotionTag);
          } else {
            setActiveEmotion(result.emotionTag);
          }
        }

        if (inTauri && !result.isFallback && result.errorReason !== "aborted") {
          void emit(PET_EVENTS.MOCK_SPEAK, {
            userText: text,
            replyText: reply,
          }).catch(() => {});
        }
      } finally {
        setIsSendingChat(false);
      }
    },
    [
      activeModel.id,
      clearTimers,
      inTauri,
      isSendingChat,
      settings,
      speakMock,
    ],
  );

  // Sync expressions list, motions & state to the separate Control Center window
  const publishState = useCallback(() => {
    if (!inTauri) return;
    void emit(PET_EVENTS.STATE_SYNC, {
      selectedModelId: activeModel.id,
      customModels,
      expressions: live2d.availableExpressions,
      motions: live2d.availableMotions,
      parameters: live2d.availableParameters,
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
    live2d.availableParameters,
    live2d.loadState,
    activeExpression,
    settings,
  ]);

  useEffect(() => {
    publishState();
  }, [publishState]);

  const publishStateRef = useRef(publishState);
  publishStateRef.current = publishState;
  const live2dRef = useRef(live2d);
  live2dRef.current = live2d;
  const speakMockRef = useRef(speakMock);
  speakMockRef.current = speakMock;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Register Control Center (`dashboard`) Tauri event listeners ONCE so rapid slider updates never drop events
  useEffect(() => {
    if (!inTauri) return;
    let disposed = false;
    const unlisteners: Array<() => void> = [];

    const register = <T,>(
      eventName: string,
      handler: (payload: T) => void,
    ) => {
      listen<T>(eventName, (e) => handler(e.payload)).then((fn) => {
        if (disposed) {
          fn();
        } else {
          unlisteners.push(fn);
        }
      });
    };

    register<Partial<PetOverlaySettings>>(PET_EVENTS.SETTINGS_PATCH, (payload) => {
      if (payload) {
        patchAppState({ settings: { ...settingsRef.current, ...payload } });
      }
    });

    register<{ modelId: string; customModels?: CharacterModelProfile[] }>(
      PET_EVENTS.SWITCH_MODEL,
      (payload) => {
        if (payload?.modelId || Array.isArray(payload?.customModels)) {
          patchAppState({
            ...(Array.isArray(payload.customModels) ? { customModels: payload.customModels } : {}),
            ...(payload.modelId ? { selectedModelId: payload.modelId, activeExpression: null } : {}),
          });
        }
      },
    );

    register<{ name: string }>(PET_EVENTS.TRIGGER_EXPRESSION, (payload) => {
      if (payload?.name) {
        patchAppState({ activeExpression: payload.name });
        live2dRef.current.triggerExpression(payload.name);
      }
    });

    register<unknown>(PET_EVENTS.RESET_EXPRESSION, () => {
      patchAppState({ activeExpression: null });
      live2dRef.current.resetExpression();
    });

    register<{ group: string; index?: number }>(PET_EVENTS.TRIGGER_MOTION, (payload) => {
      if (payload?.group) {
        live2dRef.current.triggerMotion(payload.group, payload.index ?? 0);
      }
    });

    register<{ id: string; value: number }>(PET_EVENTS.SET_PARAMETER, (payload) => {
      if (payload?.id && typeof payload.value === "number") {
        live2dRef.current.setParameter(payload.id, payload.value);
      }
    });

    register<{ id?: string }>(PET_EVENTS.RESET_PARAMETERS, (payload) => {
      live2dRef.current.resetParameters(payload?.id);
    });

    register<unknown>(PET_EVENTS.RELOAD_MODEL, () => {
      live2dRef.current.reloadModel();
    });

    register<{ text: string; reply: string; emotion?: EmotionTag }>(
      PET_EVENTS.MOCK_USER_SEND,
      (payload) => {
        if (payload?.reply) {
          speakMockRef.current(payload.reply, payload.emotion ?? "HAPPY");
        }
      },
    );

    register<{ label: string; message: string }>(PET_EVENTS.TEST_REMINDER, (payload) => {
      if (payload?.message) {
        speakMockRef.current(payload.message, "HAPPY", {
          kind: "reminder",
          reminderLabel: payload.label || "Pengingat",
          durationMs: 14_000,
        });
      }
    });

    register<unknown>(PET_EVENTS.REQUEST_STATE, () => {
      publishStateRef.current();
    });

    register<unknown>("db-state-restored", () => {
      restoredExpressionAppliedRef.current = false;
    });

    return () => {
      disposed = true;
      for (const fn of unlisteners) fn();
    };
  }, [inTauri]);

  const submitOverlayInput = () => {
    if (!mockInput.trim() || isSendingChat) return;
    const text = mockInput;
    setMockInput("");
    void handleSendMockMessage(text);
  };

  const t = getTranslations(language);

  return (
    <main
      className="companion-root"
      onContextMenu={(e) => {
        e.preventDefault();
        if (windowInteraction.consumeSuppressContextMenu()) return;
        void windowInteraction.openDashboard();
      }}
    >
      <Live2DCanvas
        containerRef={live2d.containerRef}
        loadState={live2d.loadState}
        modelName={activeModel.name}
        language={language}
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
      {(settings.showSpeechBubble || bubbleKind === "reminder") && (
        <div
          className={`miri-speech-anchor ${bubbleVisible && bubbleText ? "is-visible" : "is-hidden"}`}
          aria-live="polite"
        >
          <div
            className={`miri-speech-bubble ${bubbleKind === "reminder" ? "is-reminder" : ""}`}
            style={{ opacity: settings.uiOpacity }}
          >
            {bubbleKind === "reminder" && (
              <div className="miri-reminder-head">
                <span>⏰ {bubbleReminderLabel ?? "Pengingat"}</span>
                {!settings.clickThrough && (
                  <button
                    type="button"
                    className="miri-reminder-ok"
                    onClick={() => {
                      clearTimers();
                      setBubbleVisible(false);
                      setActiveEmotion("NEUTRAL");
                    }}
                  >
                    {t.petOverlay.reminderOk}
                  </button>
                )}
              </div>
            )}
            <div>{bubbleText}</div>
          </div>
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
                onClick={() => patchAppState({ chatCollapsed: false })}
                title="Buka bar pesan"
              >
                ‹
              </button>
              <button
                type="button"
                className="miri-bar-icon"
                onClick={live2d.reloadModel}
                disabled={live2d.loadState === "loading"}
                title={t.labels.reloadModel}
                aria-label={t.labels.reloadModel}
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <polyline points="21 3 21 9 15 9" />
                </svg>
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
                placeholder={t.petOverlay.inputPlaceholder}
                aria-label="Tulis pesan ke karakter"
              />
              <button
                type="button"
                className="miri-bar-icon"
                onClick={submitOverlayInput}
                disabled={!mockInput.trim() || isSendingChat}
                title="Kirim pesan"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 2L11 13" />
                  <path d="M22 2L15 22L11 13L2 9L22 2Z" />
                </svg>
              </button>
              <button
                type="button"
                className="miri-bar-icon"
                onClick={live2d.reloadModel}
                disabled={live2d.loadState === "loading"}
                title={t.labels.reloadModel}
                aria-label={t.labels.reloadModel}
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <polyline points="21 3 21 9 15 9" />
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
                onClick={() => patchAppState({ chatCollapsed: true })}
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
