import { useCallback, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { DRAG_THRESHOLD_PX } from "../utils/constants";

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export interface UseWindowInteractionOptions {
  clickThrough: boolean;
  alwaysOnTop: boolean;
  onClickThroughSync: (enabled: boolean) => void;
  onCharacterClick?: (localX: number, localY: number) => void;
  isPointInsideCharacter?: (localX: number, localY: number) => boolean;
}

export function useWindowInteraction({
  clickThrough,
  alwaysOnTop,
  onClickThroughSync,
  onCharacterClick,
  isPointInsideCharacter,
}: UseWindowInteractionOptions) {
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const draggingRef = useRef<boolean>(false);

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

  // Sync manual click-through toggle to native Tauri command
  useEffect(() => {
    void setIgnoreCursor(clickThrough);
  }, [clickThrough, setIgnoreCursor]);

  // Sync always-on-top toggle to native Tauri command
  useEffect(() => {
    void setAlwaysOnTopNative(alwaysOnTop);
  }, [alwaysOnTop, setAlwaysOnTopNative]);

  // Listen to System Tray unlock/toggle events emitted from Rust so UI never gets desynced
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;

    listen<boolean>("click-through-changed", (event) => {
      onClickThroughSync(Boolean(event.payload));
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {
        // Ignore in non-Tauri preview
      });

    return () => {
      unlisten?.();
    };
  }, [onClickThroughSync]);

  // Ensure window is unlocked on unmount as an additional safety guard
  useEffect(() => {
    return () => {
      void setIgnoreCursor(false);
    };
  }, [setIgnoreCursor]);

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
    startWindowDrag,
    minimizeWindow,
    exitApplication,
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleCanvasPointerCancel,
  };
}
