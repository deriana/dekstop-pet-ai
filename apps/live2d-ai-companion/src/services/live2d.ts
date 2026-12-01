import * as PIXI from "pixi.js";
import { Live2DModel } from "pixi-live2d-display-lipsyncpatch/cubism4";
import { logText } from "../utils/devLog";
import type {
  CharacterTapEvent,
  CompanionMood,
  LipSyncDriver,
  Live2DErrorCode,
  Live2DParameterId,
} from "../types/character";
import {
  clamp,
  computeAdaptiveScale,
  damp,
  IdleMotionController,
  pickRandom,
  SpeechMouthSimulator,
} from "../utils/animation";
import { EXPRESSION_MAP, MODEL_URL, TAP_REACTIONS } from "../utils/constants";

declare global {
  interface Window {
    PIXI?: typeof PIXI;
    Live2DCubismCore?: {
      Model?: {
        fromMoc?: (moc: unknown) => {
          renderOrders?: Int32Array;
          drawables?: { renderOrders?: Int32Array };
        } | null;
        __cubism6Patched?: boolean;
      };
    };
  }
}

/**
 * Live2D Cubism SDK Core 6.x (shipped in CubismSdkForWeb-5-r.5+) moved `renderOrders`
 * from `model.drawables.renderOrders` to `model.renderOrders` to support offscreen surfaces.
 * This idempotent adapter aliases it back onto `model.drawables` so `pixi-live2d-display`
 * renders cleanly with Cubism Core 4, 5, and 6.
 */
function ensureCubismCoreCompatibility(): void {
  const coreModelClass = window.Live2DCubismCore?.Model;
  if (!coreModelClass?.fromMoc || coreModelClass.__cubism6Patched) return;

  const originalFromMoc = coreModelClass.fromMoc.bind(coreModelClass);
  coreModelClass.fromMoc = (moc: unknown) => {
    const model = originalFromMoc(moc);
    if (model?.drawables && !model.drawables.renderOrders && model.renderOrders) {
      model.drawables.renderOrders = model.renderOrders;
    }
    return model;
  };
  coreModelClass.__cubism6Patched = true;
}

export interface Live2DParameterInfo {
  id: string;
  value: number;
  min: number;
  max: number;
  defaultValue: number;
}

interface CubismCoreModelLike {
  _parameterIds?: string[];
  _parameterMinimumValues?: Float32Array;
  _parameterMaximumValues?: Float32Array;
  _parameterDefaultValues?: Float32Array;
  _parameterValues?: Float32Array;
  parameters?: {
    count?: number;
    ids?: string[];
    minimumValues?: Float32Array;
    maximumValues?: Float32Array;
    defaultValues?: Float32Array;
    values?: Float32Array;
  };
  getParameterCount?: () => number;
  getParameterIndex?: (id: string) => number;
  getParameterMinimumValue?: (index: number) => number;
  getParameterMaximumValue?: (index: number) => number;
  getParameterDefaultValue?: (index: number) => number;
  getParameterValueByIndex?: (index: number) => number;
  setParameterValueById?: (id: string, value: number, weight?: number) => void;
  addParameterValueById?: (id: string, value: number, weight?: number) => void;
}

/**
 * Safely manages Live2D Cubism 4 parameters by inspecting availability first.
 * Never assumes every model exposes identical parameters.
 */
export class Live2DParameterManager {
  private readonly coreModel: CubismCoreModelLike | null;
  private readonly supported = new Set<string>();

  constructor(model: Live2DModel) {
    const core = (model.internalModel?.coreModel ?? null) as CubismCoreModelLike | null;
    this.coreModel = core;

    if (core && Array.isArray(core._parameterIds)) {
      for (const id of core._parameterIds) {
        this.supported.add(id);
      }
    }
  }

  has(id: Live2DParameterId): boolean {
    if (!this.coreModel) return false;
    if (this.supported.has(id)) return true;
    if (typeof this.coreModel.getParameterIndex === "function") {
      try {
        const idx = this.coreModel.getParameterIndex(id);
        if (idx >= 0) {
          this.supported.add(id);
          return true;
        }
      } catch {
        return false;
      }
    }
    return false;
  }

  set(id: Live2DParameterId, value: number, weight = 1): void {
    if (!this.coreModel?.setParameterValueById || !this.has(id)) return;
    this.coreModel.setParameterValueById(id, value, weight);
  }

  add(id: Live2DParameterId, delta: number, weight = 1): void {
    if (!this.coreModel?.addParameterValueById || !this.has(id)) return;
    this.coreModel.addParameterValueById(id, delta, weight);
  }

  getValue(id: Live2DParameterId): number | undefined {
    const core = this.coreModel;
    if (!core || !this.has(id)) return undefined;
    const vals = core.parameters?.values ?? core._parameterValues;
    if (typeof core.getParameterIndex === "function") {
      const idx = core.getParameterIndex(id);
      if (idx >= 0) {
        if (vals && idx < vals.length) return vals[idx];
        if (typeof core.getParameterValueByIndex === "function") {
          return core.getParameterValueByIndex(idx);
        }
      }
    }
    const ids = core.parameters?.ids ?? core._parameterIds;
    if (ids && vals) {
      const idx = ids.indexOf(id);
      if (idx >= 0 && idx < vals.length) return vals[idx];
    }
    return undefined;
  }

  getAvailableParameters(): string[] {
    return Array.from(this.supported);
  }

  getParameterInfos(): Live2DParameterInfo[] {
    const core = this.coreModel;
    if (!core) return [];

    const ids =
      (Array.isArray(core.parameters?.ids) ? core.parameters?.ids : null) ??
      (Array.isArray(core._parameterIds) ? core._parameterIds : null) ??
      Array.from(this.supported);

    const mins = core.parameters?.minimumValues ?? core._parameterMinimumValues;
    const maxs = core.parameters?.maximumValues ?? core._parameterMaximumValues;
    const defs = core.parameters?.defaultValues ?? core._parameterDefaultValues;
    const vals = core.parameters?.values ?? core._parameterValues;

    return ids.map((id, i) => {
      const rawMin =
        mins?.[i] ??
        (typeof core.getParameterMinimumValue === "function"
          ? core.getParameterMinimumValue(i)
          : -1);
      const rawMax =
        maxs?.[i] ??
        (typeof core.getParameterMaximumValue === "function"
          ? core.getParameterMaximumValue(i)
          : 1);
      const rawDef =
        defs?.[i] ??
        (typeof core.getParameterDefaultValue === "function"
          ? core.getParameterDefaultValue(i)
          : 0);
      const rawVal =
        vals?.[i] ??
        (typeof core.getParameterValueByIndex === "function"
          ? core.getParameterValueByIndex(i)
          : rawDef);

      const min = Number.isFinite(rawMin) ? rawMin : -1;
      const max = Number.isFinite(rawMax) && rawMax > min ? rawMax : min + 1;
      const defaultValue = Number.isFinite(rawDef) ? rawDef : 0;
      const value = Number.isFinite(rawVal) ? rawVal : defaultValue;

      return { id, value, min, max, defaultValue };
    });
  }
}

export interface Live2DMotionEntry {
  group: string;
  index: number;
  file: string;
}

export interface Live2DEngineCallbacks {
  onReady?: (
    expressions: string[],
    parameters: Live2DParameterInfo[],
    motions: Live2DMotionEntry[],
  ) => void;
  onError?: (code: Live2DErrorCode, message: string) => void;
}

export class Live2DEngine {
  private app: PIXI.Application | null = null;
  private model: Live2DModel | null = null;
  private paramManager: Live2DParameterManager | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly container: HTMLElement;
  private readonly idleController = new IdleMotionController();
  private readonly lipSyncDriver: LipSyncDriver;
  private readonly callbacks: Live2DEngineCallbacks;

  private destroyed = false;
  private lastTickAt = 0;
  private watchdogTimer: number | null = null;
  private userScale = 1.0;
  private panX = 0;
  private panY = 0;
  private sensitivity = 0.75;
  private targetFps = 60;
  private hitPixelBuffer = new Uint8Array(36);
  private targetPointerX = 0;
  private targetPointerY = 0;
  private smoothPointerX = 0;
  private smoothPointerY = 0;
  private pointerActive = false;
  private pointerIdleSeconds = 0;
  private availableExpressions: string[] = [];
  private availableMotions: Live2DMotionEntry[] = [];
  private isSpeaking = false;
  private autoExpression = true;
  private manualParameterOverrides = new Map<string, number>();

  private readonly handleResizeBound: () => void;
  private readonly handleVisibilityBound: () => void;
  private readonly handleTickBound: (deltaFrames: number) => void;
  private readonly handleBeforeModelUpdateBound: () => void;
  private latestDeltaSeconds = 1 / 60;

  constructor(
    container: HTMLElement,
    callbacks: Live2DEngineCallbacks = {},
    lipSyncDriver: LipSyncDriver = new SpeechMouthSimulator(),
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.lipSyncDriver = lipSyncDriver;

    this.handleResizeBound = this.layoutModel.bind(this);
    this.handleVisibilityBound = this.handleVisibilityChange.bind(this);
    this.handleTickBound = this.onTick.bind(this);
    this.handleBeforeModelUpdateBound = this.applyFrameParameters.bind(this);
  }

  async initialize(modelUrl: string = MODEL_URL): Promise<void> {
    if (this.destroyed) return;

    if (typeof window.Live2DCubismCore === "undefined") {
      this.callbacks.onError?.(
        "CUBISM_CORE_MISSING",
        logText(
          "File Live2D Cubism Core (live2dcubismcore.min.js) belum tersedia di public/cubism/. Unduh dari Live2D Cubism SDK for Web resmi sesuai lisensinya.",
          "Live2D Cubism Core (live2dcubismcore.min.js) is missing from public/cubism/. Download it from the official Live2D Cubism SDK for Web.",
          "Live2D Cubism Core (live2dcubismcore.min.js) が public/cubism/ に見つかりません。公式の Live2D Cubism SDK for Web から入手してください。",
        ),
      );
      return;
    }

    try {
      // Required by pixi-live2d-display to attach ticker updates in PIXI v7
      window.PIXI = PIXI;
      ensureCubismCoreCompatibility();

      this.app = new PIXI.Application({
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        preserveDrawingBuffer: true,
        powerPreference: "low-power",
        resolution: Math.min(window.devicePixelRatio || 1, 1.5),
        resizeTo: this.container,
      });

      const canvas = this.app.view as HTMLCanvasElement;
      canvas.style.display = "block";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.background = "transparent";

      this.container.replaceChildren(canvas);
      this.app.ticker.maxFPS = this.targetFps;
      this.app.ticker.add(this.handleTickBound);

      window.addEventListener("resize", this.handleResizeBound);
      document.addEventListener("visibilitychange", this.handleVisibilityBound);

      if (typeof ResizeObserver !== "undefined") {
        this.resizeObserver = new ResizeObserver(() => {
          this.app?.resize();
          this.layoutModel();
        });
        this.resizeObserver.observe(this.container);
      }
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : String(err);
      this.callbacks.onError?.(
        "RENDERER_INIT_FAILED",
        `Gagal menginisialisasi PIXI WebGL renderer: ${reason}`,
      );
      return;
    }

    try {
      const loadedModel = await Live2DModel.from(modelUrl, {
        autoHitTest: false,
        autoFocus: false,
        ticker: this.app.ticker,
      });

      if (this.destroyed || !this.app) {
        loadedModel.destroy({ children: true });
        return;
      }

      this.model = loadedModel;
      this.paramManager = new Live2DParameterManager(loadedModel);

      // Register available expression names cleanly
      const rawExpressions = (
        loadedModel.internalModel?.motionManager?.expressionManager?.definitions ??
        (loadedModel.internalModel?.settings as { expressions?: Array<{ Name?: string; name?: string }> } | undefined)?.expressions ??
        []
      ) as Array<{ Name?: string; name?: string }>;
      this.availableExpressions = rawExpressions
        .map((exp) => exp.Name ?? exp.name ?? "")
        .filter((name: string): name is string => Boolean(name));

      // Register available motion groups cleanly
      const motionDefs = (loadedModel.internalModel?.motionManager?.definitions ??
        {}) as Record<string, Array<{ File?: string; file?: string }> | undefined>;
      const parsedMotions: Live2DMotionEntry[] = [];
      for (const [group, list] of Object.entries(motionDefs)) {
        if (!Array.isArray(list)) continue;
        list.forEach((entry, index) => {
          const file = entry?.File ?? entry?.file ?? `${group}_${index}`;
          parsedMotions.push({ group, index, file });
        });
      }
      this.availableMotions = parsedMotions;

      this.app.stage.addChild(loadedModel);
      this.layoutModel();

      // Apply procedural parameters AFTER Cubism loadParameters/motion/physics and BEFORE coreModel.update()
      (loadedModel.internalModel as unknown as PIXI.utils.EventEmitter | undefined)?.on(
        "beforeModelUpdate",
        this.handleBeforeModelUpdateBound,
      );

      // Start Idle motion loop if declared by the model manifest
      try {
        const defs = loadedModel.internalModel?.motionManager?.definitions;
        if (defs && "Idle" in defs) {
          void loadedModel.motion("Idle", 0, 1);
        }
      } catch {
        // Ignore if Idle motion is absent
      }

      this.startAnimationWatchdog();

      this.callbacks.onReady?.(
        this.availableExpressions,
        this.paramManager.getParameterInfos(),
        this.availableMotions,
      );
    } catch (err: unknown) {
      if (this.destroyed) return;
      const reason = err instanceof Error ? err.message : String(err);
      this.callbacks.onError?.(
        "MODEL_LOAD_FAILED",
        logText(
          `Gagal memuat model Live2D (${modelUrl}): ${reason}`,
          `Failed to load Live2D model (${modelUrl}): ${reason}`,
          `Live2D モデルの読み込みに失敗しました (${modelUrl}): ${reason}`,
        ),
      );
    }
  }

  setScale(scale: number): void {
    this.userScale = clamp(scale, 0.35, 3.0);
    this.layoutModel();
  }

  setPan(x: number, y: number): void {
    this.panX = x;
    this.panY = y;
    this.layoutModel();
  }

  setSensitivity(sensitivity: number): void {
    this.sensitivity = clamp(sensitivity, 0.1, 1.5);
  }

  setTargetFps(fps: number): void {
    const safeFps = clamp(Math.round(fps), 15, 240);
    this.targetFps = safeFps;
    if (this.app) {
      this.app.ticker.maxFPS = safeFps;
    }
  }

  getCurrentFps(): number {
    if (!this.app || !this.app.ticker.started) return 0;
    return Math.round(this.app.ticker.FPS);
  }

  setSpeaking(speaking: boolean): void {
    this.isSpeaking = speaking;
    this.lipSyncDriver.setSpeaking(speaking);
  }

  setAutoExpression(enabled: boolean): void {
    this.autoExpression = enabled;
  }

  setNormalizedPointer(nx: number, ny: number): void {
    this.targetPointerX = clamp(nx, -1, 1);
    this.targetPointerY = clamp(ny, -1, 1);
    this.pointerActive = true;
    this.pointerIdleSeconds = 0;
  }

  clearPointer(): void {
    this.pointerActive = false;
  }

  /**
   * Returns true if a point (canvas-relative CSS pixels) hits the character silhouette
   * using pure-CPU anatomical bounds (never touches WebGL state).
   */
  isPointInsideCharacter(localX: number, localY: number): boolean {
    if (!this.model || !this.app) return false;
    const canvas = this.app.view as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    if (
      rect.width <= 0 ||
      rect.height <= 0 ||
      localX < rect.left ||
      localX > rect.right ||
      localY < rect.top ||
      localY > rect.bottom
    ) {
      return false;
    }

    const renderer = this.app.renderer as PIXI.Renderer;
    const gl = renderer.gl;
    if (gl && canvas.width >= 3 && canvas.height >= 3) {
      const px = Math.floor(((localX - rect.left) / rect.width) * canvas.width);
      const py = Math.floor((1 - (localY - rect.top) / rect.height) * canvas.height);
      const sx = Math.max(0, Math.min(canvas.width - 3, px - 1));
      const sy = Math.max(0, Math.min(canvas.height - 3, py - 1));
      gl.readPixels(sx, sy, 3, 3, gl.RGBA, gl.UNSIGNED_BYTE, this.hitPixelBuffer);
      for (let i = 0; i < 9; i++) {
        if (this.hitPixelBuffer[i * 4 + 3] > 16) {
          return true;
        }
      }
      return false;
    }

    const bounds = this.model.getBounds();
    return (
      localX >= bounds.x &&
      localX <= bounds.x + bounds.width &&
      localY >= bounds.y &&
      localY <= bounds.y + bounds.height
    );
  }

  triggerExpressionByName(name: string): void {
    if (!this.model) return;
    void this.model.expression(name);
  }

  resetExpression(): void {
    if (!this.model) return;
    try {
      const expMgr = this.model.internalModel?.motionManager?.expressionManager as
        | { resetExpression?: () => void }
        | undefined;
      expMgr?.resetExpression?.();
    } catch {
      // Safely ignore if expression manager is unavailable
    }
  }

  triggerMotion(group: string, index = 0): void {
    if (!this.model) return;
    try {
      this.model.internalModel?.motionManager?.stopAllMotions();
      void this.model.motion(group, index, 3);
    } catch {
      // Ignore missing motion
    }
  }

  triggerMood(mood: CompanionMood): string | null {
    if (!this.model || this.availableExpressions.length === 0) return null;

    const candidates = EXPRESSION_MAP[mood] ?? [];
    for (const candidate of candidates) {
      const matched = this.availableExpressions.find(
        (name) => name.toLowerCase() === candidate.toLowerCase(),
      );
      if (matched) {
        void this.model.expression(matched);
        return matched;
      }
    }

    return null;
  }

  triggerTap(localX: number, localY: number): CharacterTapEvent | null {
    if (!this.model) return null;

    // Prefer native Live2D hit areas if defined in model3.json
    let hitArea = "default";
    try {
      const hitAreas = this.model.hitTest(localX, localY);
      if (hitAreas.length > 0) {
        const first = hitAreas[0].toLowerCase();
        hitArea = first.includes("head") ? "head" : first.includes("body") ? "body" : first;
      } else {
        const bounds = this.model.getBounds();
        const relY = (localY - bounds.y) / Math.max(bounds.height, 1);
        hitArea = relY < 0.36 ? "head" : "body";
      }
    } catch {
      hitArea = "default";
    }

    let triggeredExpression: string | null = null;
    if (this.autoExpression && this.availableExpressions.length > 0) {
      triggeredExpression = pickRandom(this.availableExpressions);
      void this.model.expression(triggeredExpression);
    }

    // Trigger tap motion group if available in the model
    try {
      const motionGroups = this.model.internalModel?.motionManager?.definitions;
      if (motionGroups) {
        const preferredGroup =
          Object.keys(motionGroups).find((g) => g.toLowerCase().includes("tap")) ??
          Object.keys(motionGroups)[0];
        if (preferredGroup) {
          this.model.internalModel?.motionManager?.stopAllMotions();
          void this.model.motion(preferredGroup, undefined, 3);
        }
      }
    } catch {
      // Model does not define motions — safely ignored
    }

    const reactions = TAP_REACTIONS[hitArea] ?? TAP_REACTIONS.default;
    return {
      hitArea,
      expression: triggeredExpression,
      reactionText: pickRandom(reactions),
    };
  }

  private layoutModel(): void {
    if (!this.app || !this.model) return;
    const width = this.container.clientWidth || this.app.renderer.width / this.app.renderer.resolution;
    const height =
      this.container.clientHeight || this.app.renderer.height / this.app.renderer.resolution;

    const internal = this.model.internalModel;
    const baseW = internal?.originalWidth || this.model.getLocalBounds().width || 1000;
    const baseH = internal?.originalHeight || this.model.getLocalBounds().height || 1000;
    const scale = computeAdaptiveScale(baseW, baseH, width, height, this.userScale);

    this.model.scale.set(scale);
    this.model.anchor.set(0.5, 0.5);
    this.model.x = width * 0.5 + this.panX;
    this.model.y = height * 0.53 + this.panY;
  }

  /**
   * Keeps the render loop and Idle motion alive. Right after launch (or when WebKit throttles
   * requestAnimationFrame on an unfocused overlay) the ticker can silently stall and the Idle
   * motion may fail to start, leaving the character frozen.
   */
  private startAnimationWatchdog(): void {
    this.lastTickAt = performance.now();
    this.stopAnimationWatchdog();
    this.watchdogTimer = window.setInterval(() => {
      if (this.destroyed || !this.app || !this.model) return;
      const ticker = this.app.ticker;
      if (!ticker.started || performance.now() - this.lastTickAt > 1500) {
        ticker.stop();
        ticker.start();
      }
      try {
        const mm = this.model.internalModel?.motionManager;
        const defs = mm?.definitions;
        if (mm && defs && "Idle" in defs && mm.isFinished()) {
          void this.model.motion("Idle", undefined, 1);
        }
      } catch {
        // Ignore: model without Idle motion group
      }
    }, 1000);
  }

  private stopAnimationWatchdog(): void {
    if (this.watchdogTimer !== null) {
      window.clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private handleVisibilityChange(): void {
    if (!this.app) return;
    // Never pause on `document.hidden`: XWayland/Hyprland can report the overlay as hidden
    // while it is still visible, which froze the animation. Only resume if it was stopped.
    if (!document.hidden && !this.app.ticker.started) {
      this.app.ticker.start();
    }
  }

  private onTick(deltaFrames: number): void {
    // Store clamped frame delta for applyFrameParameters() invoked during beforeModelUpdate
    this.latestDeltaSeconds = clamp(deltaFrames / 60, 0.001, 0.1);
    this.lastTickAt = performance.now();
  }

  private applyFrameParameters(): void {
    if (!this.model || !this.paramManager) return;

    const deltaSeconds = this.latestDeltaSeconds;

    // Return gaze smoothly toward center when pointer is inactive for > 3 seconds
    this.pointerIdleSeconds += deltaSeconds;
    const targetX = this.pointerActive && this.pointerIdleSeconds < 3.5 ? this.targetPointerX : 0;
    const targetY = this.pointerActive && this.pointerIdleSeconds < 3.5 ? this.targetPointerY : 0;

    this.smoothPointerX = damp(this.smoothPointerX, targetX, 6.5, deltaSeconds);
    this.smoothPointerY = damp(this.smoothPointerY, targetY, 6.5, deltaSeconds);

    const idle = this.idleController.update(deltaSeconds);
    const sens = this.sensitivity;

    // Eye & head tracking blended gently with idle sway
    const eyeX = clamp(this.smoothPointerX * sens, -1, 1);
    const eyeY = clamp(-this.smoothPointerY * sens, -1, 1);
    const headX = clamp(this.smoothPointerX * 26 * sens + idle.headAngleX, -30, 30);
    const headY = clamp(-this.smoothPointerY * 22 * sens + idle.headAngleY, -30, 30);
    const headZ = clamp(this.smoothPointerX * -8 * sens + idle.headAngleZ, -20, 20);
    const bodyX = clamp(this.smoothPointerX * 8 * sens + idle.bodyAngleX, -10, 10);

    this.paramManager.set("ParamEyeBallX", eyeX);
    this.paramManager.set("ParamEyeBallY", eyeY);
    this.paramManager.set("ParamAngleX", headX);
    this.paramManager.set("ParamAngleY", headY);
    this.paramManager.set("ParamAngleZ", headZ);
    this.paramManager.set("ParamBodyAngleX", bodyX);
    this.paramManager.set("ParamBreath", idle.breath);

    // Gentle blinking (applied only when eyes are closing)
    if (idle.blinkOpen < 0.99) {
      this.paramManager.set("ParamEyeLOpen", idle.blinkOpen);
      this.paramManager.set("ParamEyeROpen", idle.blinkOpen);
    }

    // Speech mouth movement
    const mouthOpen = this.lipSyncDriver.update(deltaSeconds);
    if (this.isSpeaking || mouthOpen > 0) {
      this.paramManager.set("ParamMouthOpenY", mouthOpen);
      this.paramManager.set("ParamMouthForm", 0.35);
    }

    // Sparse, calm idle expression variation when autoExpression is enabled
    if (
      this.autoExpression &&
      idle.shouldCycleExpression &&
      !this.isSpeaking &&
      this.availableExpressions.length > 0
    ) {
      const calmCandidates = this.availableExpressions.filter(
        (name) => !name.toLowerCase().includes("shake"),
      );
      if (calmCandidates.length > 0) {
        void this.model.expression(pickRandom(calmCandidates));
      }
    }

    // Apply manual parameter overrides from Live2D Parameter Tester
    if (this.manualParameterOverrides.size > 0) {
      for (const [paramId, paramVal] of this.manualParameterOverrides) {
        this.paramManager.set(paramId, paramVal);
      }
    }
  }

  setManualParameter(id: string, value: number): void {
    if (!this.paramManager?.has(id)) return;
    this.manualParameterOverrides.set(id, value);
    this.paramManager.set(id, value);
  }

  resetManualParameters(id?: string): void {
    if (id) {
      this.manualParameterOverrides.delete(id);
    } else {
      this.manualParameterOverrides.clear();
    }
  }

  getKeyRigTelemetry(): Record<string, number> {
    if (!this.paramManager) return {};
    const keys: Live2DParameterId[] = [
      "ParamAngleX",
      "ParamAngleY",
      "ParamAngleZ",
      "ParamBodyAngleX",
      "ParamEyeBallX",
      "ParamEyeBallY",
      "ParamEyeLOpen",
      "ParamEyeROpen",
      "ParamMouthOpenY",
      "ParamMouthForm",
      "ParamBreath",
    ];
    const out: Record<string, number> = {};
    for (const key of keys) {
      const override = this.manualParameterOverrides.get(key);
      if (typeof override === "number") {
        out[key] = override;
        continue;
      }
      const val = this.paramManager.getValue(key);
      if (typeof val === "number" && Number.isFinite(val)) {
        out[key] = val;
      }
    }
    return out;
  }

  destroy(): void {
    this.destroyed = true;
    this.stopAnimationWatchdog();
    window.removeEventListener("resize", this.handleResizeBound);
    document.removeEventListener("visibilitychange", this.handleVisibilityBound);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    if (this.app) {
      this.app.ticker.remove(this.handleTickBound);
    }

    if (this.model) {
      (this.model.internalModel as unknown as PIXI.utils.EventEmitter | undefined)?.off(
        "beforeModelUpdate",
        this.handleBeforeModelUpdateBound,
      );
      const m = this.model;
      this.model = null;
      try {
        const renderer = (
          m.internalModel as
            | { renderer?: { _clippingManager?: { release?: () => void } } }
            | undefined
        )?.renderer;
        if (renderer && !renderer._clippingManager) {
          renderer._clippingManager = { release: () => {} };
        }
        if (!m.destroyed) {
          m.destroy({ children: true });
        }
      } catch {
        // Safely ignore teardown errors on models without clipping masks
      }
    }

    if (this.app) {
      const app = this.app;
      this.app = null;
      try {
        app.destroy(true, { children: true });
      } catch {
        // Ignore teardown errors
      }
    }

    this.paramManager = null;
    this.manualParameterOverrides.clear();
    this.lipSyncDriver.reset();
  }
}
