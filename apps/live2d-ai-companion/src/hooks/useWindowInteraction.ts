import { useCallback, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { DRAG_THRESHOLD_PX } from "../utils/constants";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export interface UseWindowInteractionOptions {
  clickThrough: boolean;
  alwaysOnTop: boolean;
  characterScale: number;
  onClickThroughSync: (enabled: boolean) => void;
  onAlwaysOnTopSync?: (enabled: boolean) => void;
  onGlobalCursorMove?: (nx: number, ny: number) => void;
  onCharacterClick?: (localX: number, localY: number) => void;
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
  isPointInsideCharacter,
}: UseWindowInteractionOptions) {
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const draggingRef = useRef<boolean>(false);
  const hasMountedScaleRef = useRef<boolean>(false);
  const initialScaleAppliedRef = useRef<boolean>(false);
  const initialClickThroughSyncedRef = useRef<boolean>(false);
  const lastPassthroughRef = useRef<boolean | null>(null);
  const clickThroughRef = useRef<boolean>(clickThrough);
  clickThroughRef.current = clickThrough;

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

    listen<{ nx: number; ny: number; lx?: number; ly?: number; inWindow?: boolean }>(
      "global-cursor-move",
      (event) => {
        const { nx, ny, lx, ly, inWindow } = event.payload;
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
          Boolean(inWindow) &&
          (overInteractiveDom || (isPointInsideCharacter?.(lx, ly) ?? false));
        const passthrough = !hit;

        if (passthrough !== lastPassthroughRef.current) {
          lastPassthroughRef.current = passthrough;
          void invoke("set_hover_passthrough", { passthrough }).catch(() => {});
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
  }, [onClickThroughSync, onAlwaysOnTopSync, onGlobalCursorMove, isPointInsideCharacter]);

  // Keep native always-on-top aligned if changed locally
  useEffect(() => {
    void setAlwaysOnTopNative(alwaysOnTop);
  }, [alwaysOnTop, setAlwaysOnTopNative]);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || clickThrough) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;

      if (isPointInsideCharacter && !isPointInsideCharacter(localX, localY)) {
        return;
      }

      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
      draggingRef.current = false;
    },
    [clickThrough, isPointInsideCharacter],
  );

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const start = pointerDownPosRef.current;
      if (!start || draggingRef.current) return;

      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
        draggingRef.current = true;
        pointerDownPosRef.current = null;
        void startWindowDrag();
      }
    },
    [startWindowDrag],
  );

  const handleCanvasPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const wasDown = pointerDownPosRef.current !== null;
      const wasDragging = draggingRef.current;

      pointerDownPosRef.current = null;
      draggingRef.current = false;

      if (wasDown && !wasDragging && !clickThrough) {
        const rect = e.currentTarget.getBoundingClientRect();
        const localX = e.clientX - rect.left;
        const localY = e.clientY - rect.top;
        onCharacterClick?.(localX, localY);
      }
    },
    [clickThrough, onCharacterClick],
  );

  const handleCanvasPointerCancel = useCallback(() => {
    pointerDownPosRef.current = null;
    draggingRef.current = false;
  }, []);

  return {
    isTauri: isTauriRuntime(),
    setIgnoreCursor,
    setAlwaysOnTop: setAlwaysOnTopNative,
    openDashboard,
    startWindowDrag,
    minimizeWindow,
    exitApplication,
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleCanvasPointerCancel,
  };
}
