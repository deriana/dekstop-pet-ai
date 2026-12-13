import type { EmotionTag } from "../utils/emotions";

export type Live2DLoadState = "idle" | "loading" | "ready" | "error";

export type Live2DErrorCode =
  | "CUBISM_CORE_MISSING"
  | "MODEL_LOAD_FAILED"
  | "RENDERER_INIT_FAILED";

export type Live2DParameterId =
  | "ParamAngleX"
  | "ParamAngleY"
  | "ParamAngleZ"
  | "ParamBodyAngleX"
  | "ParamBodyAngleY"
  | "ParamBodyAngleZ"
  | "ParamEyeBallX"
  | "ParamEyeBallY"
  | "ParamEyeLOpen"
  | "ParamEyeROpen"
  | "ParamEyeLSmile"
  | "ParamEyeRSmile"
  | "ParamMouthOpenY"
  | "ParamMouthForm"
  | "ParamBreath"
  | (string & {});

export interface CompanionSettings {
  ollamaEndpoint: string;
  model: string;
  characterScale: number;
  uiOpacity: number;
  clickThrough: boolean;
  alwaysOnTop: boolean;
  interactionSensitivity: number;
  systemPrompt: string;
}

export interface CharacterTapEvent {
  hitArea: string;
  expression: string | null;
  reactionText: string;
}

export interface CharacterModelProfile {
  id: string;
  name: string;
  subtitle: string;
  modelUrl: string;
  format: string;
  source: "bundled" | "custom";
  expressionLabels?: Record<string, string>;
  motionLabels?: Record<string, string>;
  emotionDefaults?: Partial<Record<EmotionTag, string>>;
  safeIdleExpressions?: readonly string[];
}

/**
 * Extensible lip-sync driver contract.
 * Prototype uses synthetic syllable modulation; future audio TTS can swap in
 * an AnalyserNode-backed implementation without modifying Live2DEngine.
 */
export interface LipSyncDriver {
  setSpeaking(speaking: boolean): void;
  update(deltaSeconds: number): number;
  reset(): void;
}
