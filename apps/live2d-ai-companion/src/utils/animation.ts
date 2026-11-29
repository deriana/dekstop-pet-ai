import type { LipSyncDriver } from "../types/character";

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(current: number, target: number, alpha: number): number {
  return current + (target - current) * alpha;
}

/**
 * Framerate-independent exponential damping.
 */
export function damp(
  current: number,
  target: number,
  lambda: number,
  deltaSeconds: number,
): number {
  const factor = 1 - Math.exp(-lambda * Math.max(0, deltaSeconds));
  return lerp(current, target, clamp(factor, 0, 1));
}

/**
 * Computes an adaptive uniform scale that fits the Live2D model inside the canvas
 * while preserving aspect ratio and leaving breathing room for speech bubble & input.
 */
export function computeAdaptiveScale(
  modelWidth: number,
  modelHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  userScaleMultiplier = 1.0,
): number {
  const safeModelW = modelWidth > 1 ? modelWidth : 1000;
  const safeModelH = modelHeight > 1 ? modelHeight : 1000;
  const safeCanvasW = Math.max(canvasWidth, 100);
  const safeCanvasH = Math.max(canvasHeight, 100);

  const fitX = (safeCanvasW * 0.92) / safeModelW;
  const fitY = (safeCanvasH * 0.86) / safeModelH;
  const baseFit = Math.min(fitX, fitY);

  return baseFit * clamp(userScaleMultiplier, 0.5, 1.8);
}

/**
 * Synthetic syllable-like mouth simulator for speech animation without audio.
 * Implements LipSyncDriver so audio-based lip-sync can be plugged in later.
 */
export class SpeechMouthSimulator implements LipSyncDriver {
  private speaking = false;
  private elapsed = 0;
  private currentOpen = 0;
  private syllablePhase = 0;

  setSpeaking(speaking: boolean): void {
    this.speaking = speaking;
  }

  update(deltaSeconds: number): number {
    this.elapsed += deltaSeconds;

    if (!this.speaking) {
      this.currentOpen = damp(this.currentOpen, 0, 14, deltaSeconds);
      if (this.currentOpen < 0.004) {
        this.currentOpen = 0;
      }
      return this.currentOpen;
    }

    // Layered harmonic frequencies approximate natural speech cadence & pauses
    this.syllablePhase += deltaSeconds * 11.5;
    const primary = Math.abs(Math.sin(this.syllablePhase));
    const secondary = 0.5 + 0.5 * Math.sin(this.elapsed * 5.2 + 1.1);
    const pauseEnvelope = Math.sin(this.elapsed * 2.1) > -0.65 ? 1 : 0.15;

    const targetOpen = clamp(
      (0.18 + primary * 0.62 * (0.55 + secondary * 0.45)) * pauseEnvelope,
      0,
      0.95,
    );

    this.currentOpen = damp(this.currentOpen, targetOpen, 22, deltaSeconds);
    return this.currentOpen;
  }

  reset(): void {
    this.speaking = false;
    this.elapsed = 0;
    this.currentOpen = 0;
    this.syllablePhase = 0;
  }
}

export interface IdleFrameOutput {
  blinkOpen: number;
  breath: number;
  headAngleX: number;
  headAngleY: number;
  headAngleZ: number;
  bodyAngleX: number;
  shouldCycleExpression: boolean;
}

/**
 * Generates calm, non-aggressive idle life signals:
 * natural blinking, breathing, gentle head/body sway, and sparse expression cues.
 */
export class IdleMotionController {
  private elapsed = 0;
  private blinkTimer = 0;
  private nextBlinkAt = 3.2;
  private expressionTimer = 0;
  private nextExpressionAt = 24.0;

  update(deltaSeconds: number): IdleFrameOutput {
    this.elapsed += deltaSeconds;
    this.blinkTimer += deltaSeconds;
    this.expressionTimer += deltaSeconds;

    // Natural eye blink curve (~180ms total duration)
    let blinkOpen = 1;
    if (this.blinkTimer >= this.nextBlinkAt) {
      const blinkProgress = (this.blinkTimer - this.nextBlinkAt) / 0.18;
      if (blinkProgress < 0.5) {
        blinkOpen = 1 - blinkProgress * 2;
      } else if (blinkProgress < 1) {
        blinkOpen = (blinkProgress - 0.5) * 2;
      } else {
        blinkOpen = 1;
        this.blinkTimer = 0;
        this.nextBlinkAt = 2.6 + Math.random() * 3.8;
      }
    }

    // Slow calm breathing (0..1)
    const breath = 0.5 + 0.5 * Math.sin(this.elapsed * 1.45);

    // Subtle organic sway
    const headAngleX = Math.sin(this.elapsed * 0.55) * 3.5;
    const headAngleY = Math.sin(this.elapsed * 0.42 + 0.8) * 2.4;
    const headAngleZ = Math.sin(this.elapsed * 0.35 + 1.6) * 2.2;
    const bodyAngleX = Math.sin(this.elapsed * 0.38 + 0.4) * 2.0;

    let shouldCycleExpression = false;
    if (this.expressionTimer >= this.nextExpressionAt) {
      shouldCycleExpression = true;
      this.expressionTimer = 0;
      this.nextExpressionAt = 22 + Math.random() * 20;
    }

    return {
      blinkOpen: clamp(blinkOpen, 0, 1),
      breath,
      headAngleX,
      headAngleY,
      headAngleZ,
      bodyAngleX,
      shouldCycleExpression,
    };
  }
}

export function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}
