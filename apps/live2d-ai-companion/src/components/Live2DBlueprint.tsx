import { useEffect, useRef, useState } from "react";
import { useLive2D } from "../hooks/useLive2D";
import { clamp } from "../utils/animation";

export interface Live2DBlueprintProps {
  modelName: string;
  modelUrl: string;
  expressions: string[];
  activeExpression: string | null;
  overrides: Record<string, number>;
  onSelectExpression: (name: string) => void;
  onResetExpression: () => void;
}

/**
 * Live2D Model Visual Preview inside the Live2D Editor tab.
 * Starts unloaded to avoid spawning a second WebGL/PIXI context until requested.
 */
export function Live2DBlueprint(props: Live2DBlueprintProps) {
  const [previewLoaded, setPreviewLoaded] = useState(false);

  useEffect(() => {
    setPreviewLoaded(false);
  }, [props.modelUrl]);

  if (!previewLoaded) {
    return (
      <div className="dash-card">
        <div className="dash-card-head-row">
          <div>
            <h3 style={{ margin: 0 }}>Visual Preview Live2D (Blueprint)</h3>
            <p className="dash-muted" style={{ margin: "4px 0 0" }}>
              Preview <strong>{props.modelName}</strong> tidak dimuat otomatis agar ringan.
              Klik tombol di samping bila ingin inspeksi visual &amp; Parameter Tester.
            </p>
          </div>
          <button
            type="button"
            className="dash-btn-primary"
            onClick={() => setPreviewLoaded(true)}
          >
            Muat Preview Live2D
          </button>
        </div>
      </div>
    );
  }

  return (
    <Live2DBlueprintCanvas
      {...props}
      onUnload={() => setPreviewLoaded(false)}
    />
  );
}

function Live2DBlueprintCanvas({
  modelName,
  modelUrl,
  expressions,
  activeExpression,
  overrides,
  onSelectExpression,
  onResetExpression,
  onUnload,
}: Live2DBlueprintProps & { onUnload: () => void }) {
  const [showGrid, setShowGrid] = useState(true);
  const [zoomScale, setZoomScale] = useState(1.0);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, originX: 0, originY: 0 });
  const prevOverridesRef = useRef<Record<string, number>>({});

  const live2d = useLive2D({
    modelUrl,
    scale: zoomScale,
    sensitivity: 0.75,
    isSpeaking: false,
    emotionTag: "NEUTRAL",
    autoExpression: false,
    targetFps: 30,
  });

  // Sync active expression / attribute onto the editor preview model
  useEffect(() => {
    if (live2d.loadState !== "ready") return;
    if (activeExpression) {
      live2d.triggerExpression(activeExpression);
    } else {
      live2d.resetExpression();
    }
  }, [activeExpression, live2d.loadState, live2d.resetExpression, live2d.triggerExpression]);

  // Sync manual Parameter Tester slider overrides onto the editor preview model
  useEffect(() => {
    if (live2d.loadState !== "ready") return;
    const prev = prevOverridesRef.current;

    for (const key of Object.keys(prev)) {
      if (!(key in overrides)) {
        live2d.resetParameters(key);
      }
    }
    for (const [id, value] of Object.entries(overrides)) {
      live2d.setParameter(id, value);
    }

    prevOverridesRef.current = overrides;
  }, [live2d.loadState, live2d.resetParameters, live2d.setParameter, overrides]);

  // Sync pan offset directly into PIXI model position so zooming never clips the character
  useEffect(() => {
    if (live2d.loadState !== "ready") return;
    live2d.setPan(panOffset.x, panOffset.y);
  }, [live2d.loadState, live2d.setPan, panOffset.x, panOffset.y]);

  // Attach non-passive wheel listener so mouse-wheel zoom doesn't scroll the dashboard
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      setZoomScale((prev) => Number(clamp(prev + delta, 0.4, 3.0).toFixed(2)));
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  const overrideCount = Object.keys(overrides).length;

  return (
    <div className="dash-card">
      <div className="dash-card-head-row">
        <div>
          <h3 style={{ margin: 0 }}>Visual Preview Live2D (Blueprint)</h3>
          <p className="dash-muted" style={{ margin: "4px 0 0" }}>
            Preview karakter <strong>{modelName}</strong> langsung di editor untuk cek
            atribut/ekspresi dan hasil slider Parameter Tester.
          </p>
        </div>
        <div className="dash-row-actions">
          <button
            type="button"
            className={`dash-chip-btn ${showGrid ? "is-active" : ""}`}
            onClick={() => setShowGrid((v) => !v)}
          >
            Grid Blueprint
          </button>
          <span className="dash-muted" style={{ fontSize: 12 }}>
            {Math.round(zoomScale * 100)}%
          </span>
          <button
            type="button"
            className="dash-btn-secondary"
            style={{ padding: "4px 10px", fontSize: 12 }}
            onClick={() => {
              setZoomScale(1.0);
              setPanOffset({ x: 0, y: 0 });
            }}
          >
            Reset View
          </button>
          <button
            type="button"
            className="dash-btn-danger"
            style={{ padding: "4px 10px", fontSize: 12 }}
            onClick={onUnload}
          >
            Tutup Preview
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        style={{
          position: "relative",
          height: 380,
          borderRadius: 12,
          overflow: "hidden",
          border: "1px solid rgba(56, 189, 248, 0.28)",
          backgroundColor: "#071426",
          backgroundImage: showGrid
            ? "linear-gradient(rgba(56, 189, 248, 0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(56, 189, 248, 0.12) 1px, transparent 1px), linear-gradient(rgba(56, 189, 248, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(56, 189, 248, 0.05) 1px, transparent 1px)"
            : undefined,
          backgroundSize: showGrid ? "64px 64px, 64px 64px, 16px 16px, 16px 16px" : undefined,
          backgroundPosition: showGrid
            ? `${panOffset.x}px ${panOffset.y}px`
            : undefined,
          cursor: isPanning ? "grabbing" : "grab",
          userSelect: "none",
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragStateRef.current = {
            active: true,
            moved: false,
            startX: e.clientX,
            startY: e.clientY,
            originX: panOffset.x,
            originY: panOffset.y,
          };
          setIsPanning(true);
        }}
        onPointerMove={(e) => {
          const drag = dragStateRef.current;
          if (drag.active) {
            const dx = e.clientX - drag.startX;
            const dy = e.clientY - drag.startY;
            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
              drag.moved = true;
            }
            setPanOffset({
              x: clamp(drag.originX + dx, -260, 260),
              y: clamp(drag.originY + dy, -220, 220),
            });
            return;
          }
          const rect = e.currentTarget.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
          const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
          live2d.setPointerNormalized(nx, ny);
        }}
        onPointerUp={(e) => {
          const drag = dragStateRef.current;
          if (!drag.active) return;
          drag.active = false;
          setIsPanning(false);
          if (!drag.moved) {
            const rect = e.currentTarget.getBoundingClientRect();
            live2d.triggerTap(
              e.clientX - rect.left - panOffset.x,
              e.clientY - rect.top - panOffset.y,
            );
          }
        }}
        onPointerCancel={() => {
          dragStateRef.current.active = false;
          setIsPanning(false);
        }}
        onPointerLeave={() => {
          if (!dragStateRef.current.active) {
            live2d.setPointerNormalized(0, 0);
          }
        }}
      >
        <div
          ref={live2d.containerRef}
          style={{
            width: "100%",
            height: "100%",
          }}
        />

        {live2d.loadState === "loading" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(11, 15, 23, 0.72)",
            }}
          >
            <div className="pet-loader-pill">
              <span className="pet-loader-spinner" aria-hidden="true" />
              <div className="pet-loader-copy">
                <span className="pet-loader-text">{modelName}</span>
                <span className="pet-loader-bar" aria-hidden="true" />
              </div>
            </div>
          </div>
        )}

        {live2d.loadState === "error" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: 16,
              background: "rgba(7, 20, 38, 0.85)",
              textAlign: "center",
            }}
          >
            <strong style={{ color: "#f87171", fontSize: 13 }}>
              Gagal memuat preview Live2D
            </strong>
            <span className="dash-muted">{live2d.errorMessage}</span>
            <button
              type="button"
              className="dash-btn-secondary"
              onClick={(e) => {
                e.stopPropagation();
                live2d.reloadModel();
              }}
            >
              Muat Ulang
            </button>
          </div>
        )}

        <div
          style={{
            position: "absolute",
            left: 10,
            bottom: 8,
            fontFamily: "monospace",
            fontSize: 11,
            color: "rgba(186, 230, 253, 0.85)",
            background: "rgba(7, 20, 38, 0.65)",
            padding: "3px 8px",
            borderRadius: 6,
            pointerEvents: "none",
          }}
        >
          MODEL: {modelName} | EXPR: {activeExpression ?? "Default"} | OVERRIDES: {overrideCount}
        </div>
      </div>

      {expressions.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div className="dash-muted" style={{ marginBottom: 6, fontSize: 12 }}>
            Cek Atribut / Ekspresi Model:
          </div>
          <div className="dash-chip-grid">
            <button
              type="button"
              className={`dash-chip-btn ${activeExpression === null ? "is-active" : ""}`}
              onClick={onResetExpression}
            >
              Default
            </button>
            {expressions.map((expr) => (
              <button
                key={expr}
                type="button"
                className={`dash-chip-btn ${activeExpression === expr ? "is-active" : ""}`}
                onClick={() => onSelectExpression(expr)}
              >
                {expr}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
