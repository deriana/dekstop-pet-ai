import { useCallback, useEffect, useRef, useState } from "react";
import {
  Live2DEngine,
  type Live2DMotionEntry,
  type Live2DParameterInfo,
} from "../services/live2d";
import type {
  CharacterTapEvent,
  CompanionMood,
  Live2DErrorCode,
  Live2DLoadState,
} from "../types/character";
import { MODEL_URL } from "../utils/constants";
import { pushDevLog } from "../utils/devLog";

export interface UseLive2DOptions {
  scale: number;
  sensitivity: number;
  isSpeaking: boolean;
  mood: CompanionMood;
  autoExpression?: boolean;
  targetFps?: number;
  modelUrl?: string;
}

export function useLive2D({
  scale,
  sensitivity,
  isSpeaking,
  mood,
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
    pushDevLog("model", "info", "Memuat model Live2D", modelUrl);

    const engine = new Live2DEngine(container, {
      onReady: (expressions, parameters, motions) => {
        setAvailableExpressions(expressions);
        setAvailableParameters(parameters);
        setAvailableMotions(motions);
        setLoadState("ready");
        pushDevLog(
          "model",
          "info",
          "Model Live2D siap",
          `${expressions.length} ekspresi, ${motions.length} motion, ${parameters.length} parameter`,
        );
      },
      onError: (code, message) => {
        setErrorCode(code);
        setErrorMessage(message);
        setLoadState("error");
        pushDevLog("model", "error", `Gagal memuat model (${code})`, message);
      },
    });

    engineRef.current = engine;
    engine.setScale(scale);
    engine.setSensitivity(sensitivity);
    engine.setSpeaking(isSpeaking);
    engine.setAutoExpression(autoExpression);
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
    engineRef.current?.setTargetFps(targetFps);
  }, [targetFps]);

  useEffect(() => {
    if (loadState === "ready" && autoExpression) {
      engineRef.current?.triggerMood(mood);
    }
  }, [mood, loadState, autoExpression]);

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
