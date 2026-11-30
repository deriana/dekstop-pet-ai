import type { RefObject } from "react";
import type { Live2DErrorCode, Live2DLoadState } from "../types/character";

interface Live2DCanvasProps {
  containerRef: RefObject<HTMLDivElement>;
  loadState: Live2DLoadState;
  errorCode: Live2DErrorCode | null;
  errorMessage: string | null;
  clickThrough: boolean;
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: () => void;
  onRetry: () => void;
}

export function Live2DCanvas({
  containerRef,
  loadState,
  errorCode,
  errorMessage,
  clickThrough,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onRetry,
}: Live2DCanvasProps) {
  return (
    <div
      className={`live2d-stage ${clickThrough ? "is-click-through" : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={containerRef} className="live2d-canvas-host" />

      {loadState === "loading" && (
        <div className="live2d-fallback-layer">
          <div className="glass-card fallback-card" data-interactive="true">
            <div className="spinner-ring" aria-hidden="true" />
            <p className="fallback-title">Memuat karakter Live2D...</p>
          </div>
        </div>
      )}

      {loadState === "error" && (
        <div className="live2d-fallback-layer">
          <div className="glass-card fallback-card is-error" data-interactive="true">
            <p className="fallback-title">
              {errorCode === "CUBISM_CORE_MISSING"
                ? "Live2D Cubism Core Belum Tersedia"
                : "Model Live2D Gagal Dimuat"}
            </p>
            <p className="fallback-desc">{errorMessage}</p>
            {errorCode === "CUBISM_CORE_MISSING" && (
              <p className="fallback-hint">
                Letakkan file resmi di <code>public/cubism/live2dcubismcore.min.js</code>
              </p>
            )}
            <button
              type="button"
              className="btn-glass-primary"
              onClick={onRetry}
            >
              Coba Muat Ulang
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
