import type { RefObject } from "react";
import type { Live2DErrorCode, Live2DLoadState } from "../types/character";

interface Live2DCanvasProps {
  containerRef: RefObject<HTMLDivElement>;
  loadState: Live2DLoadState;
  modelName?: string;
  language?: string;
  errorCode: Live2DErrorCode | null;
  errorMessage: string | null;
  clickThrough: boolean;
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: () => void;
  onRetry: () => void;
}

function getLoadingLabel(modelName: string | undefined, language: string | undefined): string {
  const target = modelName || "Model";
  if (language === "English") return `Preparing ${target}...`;
  if (language === "日本語") return `${target} を読み込み中...`;
  return `Menyiapkan ${target}...`;
}

function getErrorCopy(language: string | undefined) {
  if (language === "English") {
    return {
      coreMissing: "Live2D Cubism Core Missing",
      loadFailed: "Failed to Load Live2D Model",
      coreHintPrefix: "Place the official file in",
      retry: "Retry",
    };
  }
  if (language === "日本語") {
    return {
      coreMissing: "Live2D Cubism Core が見つかりません",
      loadFailed: "Live2D モデルの読み込みに失敗",
      coreHintPrefix: "公式ファイルを配置してください:",
      retry: "再試行",
    };
  }
  return {
    coreMissing: "Live2D Cubism Core Belum Tersedia",
    loadFailed: "Model Live2D Gagal Dimuat",
    coreHintPrefix: "Letakkan file resmi di",
    retry: "Coba Muat Ulang",
  };
}

export function Live2DCanvas({
  containerRef,
  loadState,
  modelName,
  language,
  errorCode,
  errorMessage,
  clickThrough,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onRetry,
}: Live2DCanvasProps) {
  const errCopy = getErrorCopy(language);
  return (
    <div
      className={`live2d-stage ${clickThrough ? "is-click-through" : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        ref={containerRef}
        className={`live2d-canvas-host ${loadState === "ready" ? "is-ready" : "is-loading"}`}
      />

      {loadState === "loading" && (
        <div className="pet-loader-anchor" role="status" aria-live="polite">
          <div className="pet-loader-pill" data-interactive="true">
            <span className="pet-loader-spinner" aria-hidden="true" />
            <div className="pet-loader-copy">
              <span className="pet-loader-text">{getLoadingLabel(modelName, language)}</span>
              <span className="pet-loader-bar" aria-hidden="true" />
            </div>
          </div>
        </div>
      )}

      {loadState === "error" && (
        <div className="live2d-fallback-layer">
          <div className="glass-card fallback-card is-error" data-interactive="true">
            <p className="fallback-title">
              {errorCode === "CUBISM_CORE_MISSING"
                ? errCopy.coreMissing
                : errCopy.loadFailed}
            </p>
            <p className="fallback-desc">{errorMessage}</p>
            {errorCode === "CUBISM_CORE_MISSING" && (
              <p className="fallback-hint">
                {errCopy.coreHintPrefix} <code>public/cubism/live2dcubismcore.min.js</code>
              </p>
            )}
            <button
              type="button"
              className="btn-glass-primary"
              onClick={onRetry}
            >
              {errCopy.retry}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
