import { useEffect, useRef, useState } from "react";
import * as PIXI from "pixi.js";
import { Live2DModel } from "pixi-live2d-display-lipsyncpatch/cubism4";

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

const MODEL_URL = "/models/character/character.model3.json";

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const modelRef = useRef<Live2DModel | null>(null);
  const mouthOpenRef = useRef<number>(0);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scaleMultiplier, setScaleMultiplier] = useState<number>(1.0);
  const [mouthOpen, setMouthOpen] = useState<number>(0);
  const [checkerBg, setCheckerBg] = useState<boolean>(true);
  const [expressions, setExpressions] = useState<string[]>([]);

  useEffect(() => {
    mouthOpenRef.current = mouthOpen;
  }, [mouthOpen]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (typeof window.Live2DCubismCore === "undefined") {
      setStatus("error");
      setErrorMsg(
        "Live2D Cubism Core (live2dcubismcore.min.js) belum ditemukan. Unduh Live2D Cubism SDK for Web resmi dari live2d.com lalu salin file live2dcubismcore.min.js ke apps/live2d-ai-companion/public/cubism/live2dcubismcore.min.js.",
      );
      return;
    }

    let disposed = false;
    window.PIXI = PIXI;
    ensureCubismCoreCompatibility();

    const app = new PIXI.Application({
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      resizeTo: container,
    });

    container.appendChild(app.view as HTMLCanvasElement);

    const fitModel = (model: Live2DModel, factor: number) => {
      const baseW = model.internalModel?.originalWidth || model.getLocalBounds().width || 1000;
      const baseH = model.internalModel?.originalHeight || model.getLocalBounds().height || 1000;
      const w = app.renderer.width / app.renderer.resolution;
      const h = app.renderer.height / app.renderer.resolution;
      const fit = Math.min((w * 0.85) / baseW, (h * 0.92) / baseH) * factor;
      model.scale.set(fit);
      model.anchor.set(0.5, 0.5);
      model.x = w * 0.5;
      model.y = h * 0.54;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const model = modelRef.current;
      if (!model) return;
      const rect = container.getBoundingClientRect();
      model.focus(ev.clientX - rect.left, ev.clientY - rect.top);
    };

    const onResize = () => {
      if (modelRef.current) {
        fitModel(modelRef.current, scaleMultiplier);
      }
    };

    const onTick = () => {
      const model = modelRef.current;
      if (!model) return;
      const coreModel = model.internalModel?.coreModel as
        | { setParameterValueById?: (id: string, val: number) => void }
        | undefined;
      if (coreModel?.setParameterValueById && mouthOpenRef.current > 0) {
        coreModel.setParameterValueById("ParamMouthOpenY", mouthOpenRef.current);
      }
    };

    app.ticker.add(onTick);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("resize", onResize);

    Live2DModel.from(MODEL_URL, {
      autoHitTest: false,
      autoFocus: false,
      ticker: app.ticker,
    })
      .then((model) => {
        if (disposed) {
          model.destroy();
          return;
        }
        modelRef.current = model;
        app.stage.addChild(model);
        fitModel(model, 1.0);

        const exprDefs = (
          model.internalModel?.motionManager?.expressionManager?.definitions ??
          (model.internalModel?.settings as { expressions?: Array<{ Name?: string; name?: string }> } | undefined)?.expressions ??
          []
        ) as Array<{ Name?: string; name?: string }>;
        setExpressions(exprDefs.map((d) => d.Name ?? d.name ?? "").filter(Boolean));
        setStatus("ready");
      })
      .catch((err: unknown) => {
        if (disposed) return;
        const msg = err instanceof Error ? err.message : String(err);
        setStatus("error");
        setErrorMsg(`Gagal memuat model dari ${MODEL_URL}: ${msg}`);
      });

    return () => {
      disposed = true;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      app.ticker.remove(onTick);
      if (modelRef.current) {
        modelRef.current.destroy({ children: true });
        modelRef.current = null;
      }
      app.destroy(true, { children: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const model = modelRef.current;
    const container = containerRef.current;
    if (!model || !container) return;
    const bounds = model.getLocalBounds();
    const baseW = bounds.width > 0 ? bounds.width : 1000;
    const baseH = bounds.height > 0 ? bounds.height : 1000;
    const fit = Math.min((container.clientWidth * 0.85) / baseW, (container.clientHeight * 0.92) / baseH) * scaleMultiplier;
    model.scale.set(fit);
    model.x = container.clientWidth * 0.5;
    model.y = container.clientHeight * 0.54;
  }, [scaleMultiplier]);

  const triggerExpression = (name?: string) => {
    const model = modelRef.current;
    if (!model) return;
    if (name) {
      void model.expression(name);
    } else {
      void model.expression();
    }
  };

  return (
    <div className="proto-layout">
      <div ref={containerRef} className={`proto-stage ${checkerBg ? "checker" : ""}`}>
        {status === "loading" && (
          <div className="proto-overlay">
            <div className="proto-alert" style={{ borderColor: "rgba(56,189,248,0.45)" }}>
              Memuat model Live2D dari <code>{MODEL_URL}</code>...
            </div>
          </div>
        )}

        {status === "error" && errorMsg && (
          <div className="proto-overlay">
            <div className="proto-alert">
              <strong>Live2D Render Prototype — Belum Siap</strong>
              <p>{errorMsg}</p>
              <p style={{ opacity: 0.8, marginBottom: 0 }}>
                File model karakter sudah diekstrak ke{" "}
                <code>apps/live2d-ai-companion/public/models/character/</code>.
              </p>
            </div>
          </div>
        )}
      </div>

      <aside className="proto-sidebar">
        <div>
          <span className="proto-badge">Source 1 • Quick Live2D Prototype</span>
          <h1 style={{ marginTop: 8 }}>Live2D Renderer Test</h1>
        </div>

        <div className="proto-card">
          <label>
            <span>Status</span>
            <strong>{status.toUpperCase()}</strong>
          </label>
          <label>
            <span>Background Checker</span>
            <input
              type="checkbox"
              checked={checkerBg}
              onChange={(e) => setCheckerBg(e.target.checked)}
            />
          </label>
        </div>

        <div className="proto-card">
          <label>
            <span>Scale</span>
            <span>{scaleMultiplier.toFixed(2)}x</span>
          </label>
          <input
            type="range"
            min="0.5"
            max="1.8"
            step="0.05"
            value={scaleMultiplier}
            onChange={(e) => setScaleMultiplier(Number(e.target.value))}
          />

          <label>
            <span>Test Mouth (ParamMouthOpenY)</span>
            <span>{mouthOpen.toFixed(2)}</span>
          </label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={mouthOpen}
            onChange={(e) => setMouthOpen(Number(e.target.value))}
          />
        </div>

        <div className="proto-card">
          <label>
            <span>Expressions ({expressions.length})</span>
          </label>
          <div className="proto-expr-grid">
            <button className="proto-btn" onClick={() => triggerExpression()}>
              Random
            </button>
            {expressions.map((exp) => (
              <button key={exp} className="proto-btn" onClick={() => triggerExpression(exp)}>
                {exp}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
