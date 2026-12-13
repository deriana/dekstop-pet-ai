import { useCallback, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { DRAG_THRESHOLD_PX } from "../utils/constants";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export type DragDirection = "up" | "down" | "left" | "right";

export interface UseWindowInteractionOptions {
  clickThrough: boolean;
  alwaysOnTop: boolean;
  characterScale: number;
  onClickThroughSync: (enabled: boolean) => void;
  onAlwaysOnTopSync?: (enabled: boolean) => void;
  onGlobalCursorMove?: (nx: number, ny: number) => void;
  onCharacterClick?: (localX: number, localY: number) => void;
  onCharacterDragStart?: (direction: DragDirection) => void;
  onCharacterDragEnd?: () => void;
  onCharacterHold?: (localX: number, localY: number) => void;
  onCharacterPet?: () => void;
  isPointInsideCharacter?: (localX: number, localY: number) => boolean;
}

export function useWindowInteraction({
  clickThrough,
  alwaysOnTop,
  characterScale,
  onClickThroughSync,
  onAlwaysOnTopSync,
  onGlobalCursorMove,
  onCharacterClick,
  onCharacterDragStart,
  onCharacterDragEnd,
  onCharacterHold,
  onCharacterPet,
  isPointInsideCharacter,
}: UseWindowInteractionOptions) {
  const pointerDownPosRef = useRef<{ x: number; y: number; lx: number; ly: number } | null>(null);
  const draggingRef = useRef<boolean>(false);
  const rightPettingRef = useRef<boolean>(false);
  const rightStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressContextMenuRef = useRef<boolean>(false);
  const holdTriggeredRef = useRef<boolean>(false);
  const holdTimerRef = useRef<number | null>(null);
  const petGestureRef = useRef<{
    lastX: number;
    lastDir: -1 | 0 | 1;
    reversals: number;
    lastSwitchAt: number;
    cooldownUntil: number;
  }>({ lastX: 0, lastDir: 0, reversals: 0, lastSwitchAt: 0, cooldownUntil: 0 });
  const hasMountedScaleRef = useRef<boolean>(false);
  const initialScaleAppliedRef = useRef<boolean>(false);
  const initialClickThroughSyncedRef = useRef<boolean>(false);
  const lastPassthroughRef = useRef<boolean | null>(null);
  const clickThroughRef = useRef<boolean>(clickThrough);
  clickThroughRef.current = clickThrough;
  const onCharacterPetRef = useRef(onCharacterPet);
  onCharacterPetRef.current = onCharacterPet;
  const onCharacterDragEndRef = useRef(onCharacterDragEnd);
  onCharacterDragEndRef.current = onCharacterDragEnd;

  const detectHeadPet = useCallback(
    (localX: number, localY: number, areaHeight: number, forceAllow = false) => {
      if (clickThroughRef.current || draggingRef.current || !onCharacterPetRef.current) return;
      if (!forceAllow) {
        if (localY < 0 || localY > areaHeight * 0.5) return;
        if (isPointInsideCharacter && !isPointInsideCharacter(localX, localY)) return;
      }

      const now = Date.now();
      const g = petGestureRef.current;
      if (now < g.cooldownUntil) return;

      const dx = localX - g.lastX;
      if (Math.abs(dx) < 4) return;

      const dir: -1 | 1 = dx > 0 ? 1 : -1;
      if (now - g.lastSwitchAt > 1600) {
        g.reversals = 0;
      }
      if (g.lastDir !== 0 && dir !== g.lastDir) {
        g.reversals += 1;
        g.lastSwitchAt = now;
        if (g.reversals >= 2) {
          g.reversals = 0;
          g.cooldownUntil = now + 5000;
          onCharacterPetRef.current();
        }
      } else if (g.lastDir === 0) {
        g.lastSwitchAt = now;
      }
      g.lastDir = dir;
      g.lastX = localX;
    },
    [isPointInsideCharacter],
  );

  const setIgnoreCursor = useCallback(async (ignore: boolean) => {
    if (!isTauriRuntime()) return;
    try {
      await invoke("set_ignore_cursor", { ignore });
    } catch (err) {
      console.error("[WindowInteraction] set_ignore_cursor failed:", err);
    }
  }, []);

  const setAlwaysOnTopNative = useCallback(async (value: boolean) => {
    if (!isTauriRuntime()) return;
    try {
      await invoke("set_always_on_top", { alwaysOnTop: value });
    } catch (err) {
      console.error("[WindowInteraction] set_always_on_top failed:", err);
    }
  }, []);

  const openDashboard = useCallback(async () => {
    if (!isTauriRuntime()) return;
    try {
      await invoke("open_dashboard");
    } catch (err) {
      console.error("[WindowInteraction] open_dashboard failed:", err);
    }
  }, []);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    const stop = () => {
      void invoke("stop_window_drag").catch(() => {});
    };
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
    };
  }, []);

  const startWindowDrag = useCallback(async () => {
    if (!isTauriRuntime()) return;
    try {
      await invoke("start_window_drag");
    } catch (err) {
      console.error("[WindowInteraction] start_window_drag failed:", err);
    }
  }, []);

  const minimizeWindow = useCallback(async () => {
    if (!isTauriRuntime()) return;
    try {
      await invoke("minimize_companion");
    } catch (err) {
      console.error("[WindowInteraction] minimize_companion failed:", err);
    }
  }, []);

  const exitApplication = useCallback(async () => {
    if (!isTauriRuntime()) return;
    try {
      await invoke("exit_companion");
    } catch (err) {
      console.error("[WindowInteraction] exit_companion failed:", err);
    }
  }, []);

  const updateHoverPassthrough = useCallback(
    (lx: number, ly: number, inWindow: boolean) => {
      let overInteractiveDom = false;
      if (inWindow) {
        const nodes = document.querySelectorAll<HTMLElement>('[data-interactive="true"]');
        for (const el of nodes) {
          const rect = el.getBoundingClientRect();
          if (
            lx >= rect.left - 4 &&
            lx <= rect.right + 4 &&
            ly >= rect.top - 4 &&
            ly <= rect.bottom + 4
          ) {
            overInteractiveDom = true;
            break;
          }
        }
      }

      const hit =
        inWindow && (overInteractiveDom || (isPointInsideCharacter?.(lx, ly) ?? false));
      const passthrough = !hit;
      if (isTauriRuntime() && passthrough !== lastPassthroughRef.current) {
        lastPassthroughRef.current = passthrough;
        void invoke("set_hover_passthrough", { passthrough }).catch(() => {});
      }
    },
    [isPointInsideCharacter],
  );

  useEffect(() => {
    if (!isTauriRuntime()) return;
    if (!hasMountedScaleRef.current) {
      hasMountedScaleRef.current = true;
      // If a non-default scale was restored from storage, apply it once after window maps
      if (!initialScaleAppliedRef.current && Math.abs(characterScale - 1.0) > 0.001) {
        initialScaleAppliedRef.current = true;
        const bootTimer = window.setTimeout(() => {
          void invoke("set_window_scale", { scale: characterScale }).catch(() => {});
        }, 180);
        return () => window.clearTimeout(bootTimer);
      }
      return;
    }
    const timer = window.setTimeout(() => {
      void invoke("set_window_scale", { scale: characterScale }).catch(() => {});
    }, 35);
    return () => window.clearTimeout(timer);
  }, [characterScale]);

  // Apply restored click-through state on boot if user saved it enabled
  useEffect(() => {
    if (!isTauriRuntime() || initialClickThroughSyncedRef.current) return;
    initialClickThroughSyncedRef.current = true;
    if (clickThrough) {
      void setIgnoreCursor(true);
    }
  }, [clickThrough, setIgnoreCursor]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlistenCt: (() => void) | undefined;
    let unlistenTop: (() => void) | undefined;
    let unlistenCursor: (() => void) | undefined;

    listen<boolean>("click-through-changed", (event) => {
      onClickThroughSync(Boolean(event.payload));
    })
      .then((fn) => {
        unlistenCt = fn;
      })
      .catch(() => {});

    listen<boolean>("always-on-top-changed", (event) => {
      onAlwaysOnTopSync?.(Boolean(event.payload));
    })
      .then((fn) => {
        unlistenTop = fn;
      })
      .catch(() => {});

    listen<{
      nx: number;
      ny: number;
      lx?: number;
      ly?: number;
      inWindow?: boolean;
      lw?: number;
      lh?: number;
    }>(
      "global-cursor-move",
      (event) => {
        const { nx, ny, inWindow, lw, lh } = event.payload;
        // Compositor window size may differ from the CSS viewport (e.g. fractional monitor
        // scale under XWayland), so map native-window coordinates into CSS pixels.
        const sx = lw && lw > 0 ? window.innerWidth / lw : 1;
        const sy = lh && lh > 0 ? window.innerHeight / lh : 1;
        const lx = typeof event.payload.lx === "number" ? event.payload.lx * sx : undefined;
        const ly = typeof event.payload.ly === "number" ? event.payload.ly * sy : undefined;
        onGlobalCursorMove?.(nx, ny);

        if (
          clickThroughRef.current ||
          draggingRef.current ||
          pointerDownPosRef.current !== null ||
          typeof lx !== "number" ||
          typeof ly !== "number"
        ) {
          return;
        }

        updateHoverPassthrough(lx, ly, Boolean(inWindow));

        if (inWindow) {
          detectHeadPet(lx, ly, window.innerHeight || 485);
        }
      },
    )
      .then((fn) => {
        unlistenCursor = fn;
      })
      .catch(() => {});

    return () => {
      unlistenCt?.();
      unlistenTop?.();
      unlistenCursor?.();
    };
  }, [
    detectHeadPet,
    onClickThroughSync,
    onAlwaysOnTopSync,
    onGlobalCursorMove,
    updateHoverPassthrough,
  ]);

  // Keep native always-on-top aligned if changed locally
  useEffect(() => {
    void setAlwaysOnTopNative(alwaysOnTop);
  }, [alwaysOnTop, setAlwaysOnTopNative]);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearHoldTimer, [clearHoldTimer]);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (clickThrough) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;

      if (isPointInsideCharacter && !isPointInsideCharacter(localX, localY)) {
        return;
      }

      // Right-click drag: stroke/pet the character without moving the window
      if (e.button === 2) {
        rightPettingRef.current = true;
        rightStartPosRef.current = { x: e.clientX, y: e.clientY };
        suppressContextMenuRef.current = false;
        petGestureRef.current.lastX = localX;
        petGestureRef.current.lastDir = 0;
        petGestureRef.current.reversals = 0;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if capture is unsupported
        }
        return;
      }

      if (e.button !== 0) return;

      clearHoldTimer();
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY, lx: localX, ly: localY };
      draggingRef.current = false;
      holdTriggeredRef.current = false;

      holdTimerRef.current = window.setTimeout(() => {
        if (pointerDownPosRef.current && !draggingRef.current) {
          holdTriggeredRef.current = true;
          onCharacterHold?.(localX, localY);
        }
      }, 450);
    },
    [clearHoldTimer, clickThrough, isPointInsideCharacter, onCharacterHold],
  );

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;

      if (!clickThroughRef.current && !draggingRef.current && pointerDownPosRef.current === null) {
        updateHoverPassthrough(localX, localY, true);
      }

      if (rightPettingRef.current) {
        if (
          rightStartPosRef.current &&
          Math.hypot(
            e.clientX - rightStartPosRef.current.x,
            e.clientY - rightStartPosRef.current.y,
          ) > 4
        ) {
          suppressContextMenuRef.current = true;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        detectHeadPet(e.clientX - rect.left, e.clientY - rect.top, rect.height, true);
        return;
      }

      const start = pointerDownPosRef.current;
      if (start && !draggingRef.current) {
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (Math.hypot(dx, dy) >= Math.max(DRAG_THRESHOLD_PX, 8)) {
          clearHoldTimer();
          draggingRef.current = true;
          pointerDownPosRef.current = null;
          const startWinX = window.screenX;
          const startWinY = window.screenY;
          void startWindowDrag().finally(() => {
            draggingRef.current = false;
            pointerDownPosRef.current = null;
            holdTriggeredRef.current = false;
            onCharacterDragEndRef.current?.();
          });
          // Measure actual OS window displacement after drag starts so direction is accurate
          window.setTimeout(() => {
            const winDx = window.screenX - startWinX;
            const winDy = window.screenY - startWinY;
            const useWin = Math.hypot(winDx, winDy) >= 12;
            const effDx = useWin ? winDx : dx;
            const effDy = useWin ? winDy : dy;
            const direction: DragDirection =
              Math.abs(effDy) >= Math.abs(effDx)
                ? effDy < 0
                  ? "up"
                  : "down"
                : effDx < 0
                  ? "left"
                  : "right";
            onCharacterDragStart?.(direction);
          }, 180);
        }
        return;
      }

      // Browser fallback for head-petting when not running under Tauri global-cursor-move
      if (!isTauriRuntime()) {
        const rect = e.currentTarget.getBoundingClientRect();
        detectHeadPet(e.clientX - rect.left, e.clientY - rect.top, rect.height);
      }
    },
    [clearHoldTimer, detectHeadPet, onCharacterDragStart, startWindowDrag, updateHoverPassthrough],
  );

  const handleCanvasPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button === 2 || rightPettingRef.current) {
        rightPettingRef.current = false;
        rightStartPosRef.current = null;
        if (suppressContextMenuRef.current) {
          window.setTimeout(() => {
            suppressContextMenuRef.current = false;
          }, 120);
        }
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore
        }
        return;
      }

      clearHoldTimer();
      const wasDown = pointerDownPosRef.current !== null;
      const wasDragging = draggingRef.current;
      const wasHeld = holdTriggeredRef.current;

      pointerDownPosRef.current = null;
      draggingRef.current = false;
      holdTriggeredRef.current = false;

      if (wasDown && !wasDragging && !wasHeld && !clickThrough) {
        const rect = e.currentTarget.getBoundingClientRect();
        const localX = e.clientX - rect.left;
        const localY = e.clientY - rect.top;
        onCharacterClick?.(localX, localY);
      }
    },
    [clearHoldTimer, clickThrough, onCharacterClick],
  );

  const handleCanvasPointerCancel = useCallback(() => {
    clearHoldTimer();
    rightPettingRef.current = false;
    pointerDownPosRef.current = null;
    draggingRef.current = false;
    holdTriggeredRef.current = false;
  }, [clearHoldTimer]);

  const consumeSuppressContextMenu = useCallback((): boolean => {
    const shouldSuppress = suppressContextMenuRef.current;
    suppressContextMenuRef.current = false;
    return shouldSuppress;
  }, []);

  return {
    isTauri: isTauriRuntime(),
    setIgnoreCursor,
    setAlwaysOnTop: setAlwaysOnTopNative,
    openDashboard,
    startWindowDrag,
    minimizeWindow,
    exitApplication,
    consumeSuppressContextMenu,
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleCanvasPointerCancel,
  };
}
