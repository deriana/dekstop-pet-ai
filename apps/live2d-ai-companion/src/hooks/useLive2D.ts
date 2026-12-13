import { useCallback, useEffect, useRef, useState } from "react";
import {
  Live2DEngine,
  type Live2DMotionEntry,
  type Live2DParameterInfo,
} from "../services/live2d";
import type {
  CharacterTapEvent,
  Live2DErrorCode,
  Live2DLoadState,
} from "../types/character";
import { MODEL_URL } from "../utils/constants";
import { logText, pushDevLog } from "../utils/devLog";
import {
  resolveExpressionForEmotion,
  type EmotionTag,
} from "../utils/emotions";

export interface UseLive2DOptions {
  scale: number;
  sensitivity: number;
  isSpeaking: boolean;
  emotionTag?: EmotionTag;
  expressionMapping?: Partial<Record<EmotionTag, string>>;
  modelDefaults?: Partial<Record<EmotionTag, string>>;
  safeIdleExpressions?: readonly string[];
  lockedExpression?: string | null;
  autoExpression?: boolean;
  targetFps?: number;
  modelUrl?: string;
}

export function useLive2D({
  scale,
  sensitivity,
  isSpeaking,
  emotionTag = "NEUTRAL",
  expressionMapping,
  modelDefaults,
  safeIdleExpressions,
  lockedExpression,
  autoExpression = true,
  targetFps = 60,
  modelUrl = MODEL_URL,
}: UseLive2DOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Live2DEngine | null>(null);

  const [loadState, setLoadState] = useState<Live2DLoadState>("idle");
  const [errorCode, setErrorCode] = useState<Live2DErrorCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [availableExpressions, setAvailableExpressions] = useState<string[]>([]);
  const [availableMotions, setAvailableMotions] = useState<Live2DMotionEntry[]>([]);
  const [availableParameters, setAvailableParameters] = useState<Live2DParameterInfo[]>([]);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  // Initialize PIXI & Live2D engine once per modelUrl / explicit reload
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setLoadState("loading");
    setErrorCode(null);
    setErrorMessage(null);
    setAvailableExpressions([]);
    setAvailableMotions([]);
    setAvailableParameters([]);
    pushDevLog(
      "model",
      "info",
      logText("Memuat model Live2D", "Loading Live2D model", "Live2D モデルを読み込み中"),
      modelUrl,
    );

    const engine = new Live2DEngine(container, {
      onReady: (expressions, parameters, motions) => {
        setAvailableExpressions(expressions);
        setAvailableParameters(parameters);
        setAvailableMotions(motions);
        setLoadState("ready");
        pushDevLog(
          "model",
          "info",
          logText("Model Live2D siap", "Live2D model ready", "Live2D モデル準備完了"),
          logText(
            `${expressions.length} ekspresi, ${motions.length} motion, ${parameters.length} parameter`,
            `${expressions.length} expressions, ${motions.length} motions, ${parameters.length} parameters`,
            `表情 ${expressions.length} / モーション ${motions.length} / パラメータ ${parameters.length}`,
          ),
        );
      },
      onError: (code, message) => {
        setErrorCode(code);
        setErrorMessage(message);
        setLoadState("error");
        pushDevLog(
          "model",
          "error",
          logText(
            `Gagal memuat model (${code})`,
            `Failed to load model (${code})`,
            `モデルの読み込みに失敗しました (${code})`,
          ),
          message,
        );
      },
    });

    engineRef.current = engine;
    engine.setScale(scale);
    engine.setSensitivity(sensitivity);
    engine.setSpeaking(isSpeaking);
    engine.setAutoExpression(autoExpression);
    engine.setSafeIdleExpressions(safeIdleExpressions ?? []);
    engine.setTargetFps(targetFps);

    void engine.initialize(modelUrl);

    return () => {
      engine.destroy();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
    // Intentionally exclude scale/sensitivity/isSpeaking so PIXI never re-inits on UI changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelUrl, reloadNonce]);

  useEffect(() => {
    engineRef.current?.setScale(scale);
  }, [scale]);

  useEffect(() => {
    engineRef.current?.setSensitivity(sensitivity);
  }, [sensitivity]);

  useEffect(() => {
    engineRef.current?.setSpeaking(isSpeaking);
  }, [isSpeaking]);

  useEffect(() => {
    engineRef.current?.setAutoExpression(autoExpression);
  }, [autoExpression]);

  useEffect(() => {
    engineRef.current?.setSafeIdleExpressions(safeIdleExpressions ?? []);
  }, [safeIdleExpressions]);

  useEffect(() => {
    engineRef.current?.setTargetFps(targetFps);
  }, [targetFps]);

  useEffect(() => {
    if (loadState !== "ready" || !autoExpression) return;
    if (emotionTag === "NEUTRAL" && lockedExpression) {
      engineRef.current?.triggerExpressionByName(lockedExpression);
      return;
    }
    const resolved = resolveExpressionForEmotion(
      emotionTag,
      availableExpressions,
      expressionMapping,
      modelDefaults,
    );
    if (resolved === "__reset__") {
      engineRef.current?.resetExpression();
    } else if (resolved) {
      engineRef.current?.triggerExpressionByName(resolved);
    }
  }, [
    emotionTag,
    expressionMapping,
    modelDefaults,
    lockedExpression,
    availableExpressions,
    loadState,
    autoExpression,
  ]);

  // Window-wide smooth pointer tracking (zero React setState per frame)
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const container = containerRef.current;
      const engine = engineRef.current;
      if (!container || !engine) return;

      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      engine.setNormalizedPointer(nx, ny);
    };

    const onPointerLeave = () => {
      engineRef.current?.clearPointer();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", onPointerLeave);
    document.addEventListener("mouseleave", onPointerLeave);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onPointerLeave);
      document.removeEventListener("mouseleave", onPointerLeave);
    };
  }, []);

  const triggerTap = useCallback(
    (localX: number, localY: number): CharacterTapEvent | null => {
      return engineRef.current?.triggerTap(localX, localY) ?? null;
    },
    [],
  );

  const isPointInsideCharacter = useCallback((localX: number, localY: number): boolean => {
    return engineRef.current?.isPointInsideCharacter(localX, localY) ?? false;
  }, []);

  const triggerExpression = useCallback((name: string) => {
    engineRef.current?.triggerExpressionByName(name);
  }, []);

  const resetExpression = useCallback(() => {
    engineRef.current?.resetExpression();
  }, []);

  const triggerMotion = useCallback((group: string, index = 0) => {
    engineRef.current?.triggerMotion(group, index);
  }, []);

  const setParameter = useCallback((id: string, value: number) => {
    engineRef.current?.setManualParameter(id, value);
  }, []);

  const resetParameters = useCallback((id?: string) => {
    engineRef.current?.resetManualParameters(id);
  }, []);

  const setPointerNormalized = useCallback((nx: number, ny: number) => {
    engineRef.current?.setNormalizedPointer(nx, ny);
  }, []);

  const setPan = useCallback((x: number, y: number) => {
    engineRef.current?.setPan(x, y);
  }, []);

  const getCurrentFps = useCallback((): number => {
    return engineRef.current?.getCurrentFps() ?? 0;
  }, []);

  const getKeyRigTelemetry = useCallback((): Record<string, number> => {
    return engineRef.current?.getKeyRigTelemetry() ?? {};
  }, []);

  const reloadModel = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  return {
    containerRef,
    loadState,
    errorCode,
    errorMessage,
    availableExpressions,
    availableMotions,
    availableParameters,
    triggerTap,
    triggerExpression,
    resetExpression,
    triggerMotion,
    setParameter,
    resetParameters,
    setPointerNormalized,
    setPan,
    isPointInsideCharacter,
    getCurrentFps,
    getKeyRigTelemetry,
    reloadModel,
  };
}
