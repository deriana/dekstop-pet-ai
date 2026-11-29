import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

interface CatalogItem {
  id: string;
  category: string;
  name: string;
  relPath: string;
  url: string;
  absDir: string;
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

function safeDestroyModel(model: Live2DModel | null, stage?: PIXI.Container): void {
  if (!model) return;
  try {
    if (stage && model.parent === stage) {
      stage.removeChild(model);
    }
    // Guard against CubismRenderer_WebGL.release() throwing when a model has no clipping masks
    const renderer = (
      model.internalModel as
        | { renderer?: { _clippingManager?: { release?: () => void } } }
        | undefined
    )?.renderer;
    if (renderer && !renderer._clippingManager) {
      renderer._clippingManager = { release: () => {} };
    }
    if (!model.destroyed) {
      model.destroy({ children: true });
    }
  } catch {
    // Safely swallow cleanup errors from malformed third-party models
  }
}

export function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pixiAppRef = useRef<PIXI.Application | null>(null);
  const modelRef = useRef<Live2DModel | null>(null);
  const loadSeqRef = useRef<number>(0);

  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);

  const [renderStatus, setRenderStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scaleMultiplier, setScaleMultiplier] = useState<number>(1.0);
  const [checkerBg, setCheckerBg] = useState<boolean>(true);
  const [expressions, setExpressions] = useState<string[]>([]);
  const [motionGroups, setMotionGroups] = useState<string[]>([]);
  const [activeMotion, setActiveMotion] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<boolean>(false);

  // Fetch Cubism 3/4+ model list from Vite middleware
  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => r.json())
      .then((data: { items?: CatalogItem[] }) => {
        const items = data.items ?? [];
        setCatalog(items);
        if (items.length > 0) {
          setSelectedItem(items[0]);
        }
      })
      .catch((err: unknown) => {
        setErrorMsg(`Gagal memuat daftar katalog: ${err instanceof Error ? err.message : String(err)}`);
      })
      .finally(() => setCatalogLoading(false));
  }, []);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of catalog) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [catalog]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      if (selectedCategory !== "ALL" && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.relPath.toLowerCase().includes(q)
      );
    });
  }, [catalog, selectedCategory, searchQuery]);

  const selectedIndex = useMemo(() => {
    if (!selectedItem) return -1;
    return filteredItems.findIndex((i) => i.id === selectedItem.id);
  }, [filteredItems, selectedItem]);

  const fitCurrentModel = useCallback((factor: number) => {
    const app = pixiAppRef.current;
    const model = modelRef.current;
    if (!app || !model) return;

    const baseW = model.internalModel?.originalWidth || model.getLocalBounds().width || 1000;
    const baseH = model.internalModel?.originalHeight || model.getLocalBounds().height || 1000;
    const w = app.renderer.width / app.renderer.resolution;
    const h = app.renderer.height / app.renderer.resolution;
    const fit = Math.min((w * 0.85) / baseW, (h * 0.88) / baseH) * factor;

    model.scale.set(fit);
    model.anchor.set(0.5, 0.5);
    model.x = w * 0.5;
    model.y = h * 0.52;
  }, []);

  // Initialize persistent PIXI application once
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    if (typeof window.Live2DCubismCore === "undefined") {
      setRenderStatus("error");
      setErrorMsg(
        "live2dcubismcore.min.js belum ditemukan di apps/live2d-ai-companion/public/cubism/.",
      );
      return;
    }

    window.PIXI = PIXI;
    ensureCubismCoreCompatibility();

    const app = new PIXI.Application({
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      resizeTo: container,
    });

    pixiAppRef.current = app;
    container.replaceChildren(app.view as HTMLCanvasElement);

    const onPointerMove = (ev: PointerEvent) => {
      const model = modelRef.current;
      if (!model) return;
      const rect = container.getBoundingClientRect();
      model.focus(ev.clientX - rect.left, ev.clientY - rect.top);
    };

    const onResize = () => fitCurrentModel(scaleMultiplier);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      const current = modelRef.current;
      modelRef.current = null;
      safeDestroyModel(current, app.stage);
      try {
        app.destroy(true, { children: true });
      } catch {
        // Ignore teardown errors
      }
      pixiAppRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load selected model into PIXI stage
  useEffect(() => {
    const app = pixiAppRef.current;
    if (!selectedItem || !app) return;

    const seq = ++loadSeqRef.current;
    setRenderStatus("loading");
    setErrorMsg(null);
    setExpressions([]);
    setMotionGroups([]);
    setActiveMotion(null);
    setCopiedPath(false);

    const prevModel = modelRef.current;
    modelRef.current = null;
    safeDestroyModel(prevModel, app.stage);

    Live2DModel.from(selectedItem.url, {
      autoHitTest: false,
      autoFocus: false,
      ticker: app.ticker,
    })
      .then((model) => {
        if (seq !== loadSeqRef.current || !pixiAppRef.current) {
          safeDestroyModel(model);
          return;
        }
        modelRef.current = model;
        app.stage.addChild(model);
        fitCurrentModel(scaleMultiplier);

        const exprDefs = (
          model.internalModel?.motionManager?.expressionManager?.definitions ??
          (
            model.internalModel?.settings as
              | { expressions?: Array<{ Name?: string; name?: string }> }
              | undefined
          )?.expressions ??
          []
        ) as Array<{ Name?: string; name?: string }>;

        setExpressions(exprDefs.map((d) => d.Name ?? d.name ?? "").filter(Boolean));

        const defs = model.internalModel?.motionManager?.definitions;
        setMotionGroups(defs ? Object.keys(defs) : []);
        setRenderStatus("ready");
      })
      .catch((err: unknown) => {
        if (seq !== loadSeqRef.current) return;
        setRenderStatus("error");
        setErrorMsg(err instanceof Error ? err.message : String(err));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedItem]);

  useEffect(() => {
    fitCurrentModel(scaleMultiplier);
  }, [scaleMultiplier, fitCurrentModel]);

  const stepModel = (delta: number) => {
    if (filteredItems.length === 0) return;
    const nextIdx =
      selectedIndex < 0
        ? 0
        : (selectedIndex + delta + filteredItems.length) % filteredItems.length;
    setSelectedItem(filteredItems[nextIdx]);
  };

  const playMotionGroup = (group: string) => {
    const model = modelRef.current;
    if (!model) return;
    try {
      model.internalModel?.motionManager?.stopAllMotions();
      // Priority 3 = MotionPriority.FORCE so switching from Idle/looping motions always works immediately
      void model.motion(group, undefined, 3);
      setActiveMotion(group);
    } catch {
      // Safely ignore invalid motion definition
    }
  };

  const stopAllMotions = () => {
    const model = modelRef.current;
    if (!model) return;
    try {
      model.internalModel?.motionManager?.stopAllMotions();
      setActiveMotion(null);
    } catch {
      // Ignore
    }
  };

  const copySelectedPath = async () => {
    if (!selectedItem) return;
    try {
      await navigator.clipboard.writeText(selectedItem.absDir);
      setCopiedPath(true);
      window.setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="catalog-layout">
      {/* Left: Catalog Browser */}
      <aside className="catalog-left">
        <div className="catalog-head">
          <h1>Live2D Cubism Catalog</h1>
          <span className="catalog-count">
            {catalogLoading ? "Memindai..." : `${filteredItems.length} / ${catalog.length} model`}
          </span>
        </div>

        <div className="catalog-filters">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter kategori game"
          >
            <option value="ALL">Semua Kategori ({catalog.length})</option>
            {categories.map(([cat, count]) => (
              <option key={cat} value={cat}>
                {cat} ({count})
              </option>
            ))}
          </select>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama karakter / ID..."
          />

          <div className="catalog-step-row">
            <button
              type="button"
              className="proto-btn"
              onClick={() => stepModel(-1)}
              disabled={filteredItems.length === 0}
            >
              ◀ Prev
            </button>
            <span className="catalog-idx">
              {selectedIndex >= 0 ? `${selectedIndex + 1} / ${filteredItems.length}` : "-"}
            </span>
            <button
              type="button"
              className="proto-btn"
              onClick={() => stepModel(1)}
              disabled={filteredItems.length === 0}
            >
              Next ▶
            </button>
          </div>
        </div>

        <div className="catalog-list">
          {filteredItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`catalog-item ${selectedItem?.id === item.id ? "is-active" : ""}`}
              onClick={() => setSelectedItem(item)}
            >
              <strong className="catalog-item-name">{item.name}</strong>
              <span className="catalog-item-cat">{item.category}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Center: Live2D Cubism Stage */}
      <main
        ref={stageRef}
        className={`proto-stage ${checkerBg ? "checker" : ""}`}
        onWheel={(e) => {
          const delta = e.deltaY < 0 ? 0.08 : -0.08;
          setScaleMultiplier((s) => Math.max(0.35, Math.min(2.4, Number((s + delta).toFixed(2)))));
        }}
      >
        {renderStatus === "loading" && (
          <div className="proto-overlay">
            <div className="proto-alert" style={{ borderColor: "#38bdf8" }}>
              Memuat model <strong>{selectedItem?.name}</strong>...
            </div>
          </div>
        )}

        {renderStatus === "error" && (
          <div className="proto-overlay">
            <div className="proto-alert">
              <strong>Model Gagal Dirender (Tidak Kompatibel / File Kurang)</strong>
              <p>{errorMsg}</p>
              <code style={{ wordBreak: "break-all" }}>{selectedItem?.relPath}</code>
            </div>
          </div>
        )}
      </main>

      {/* Right: Simple Model Inspector */}
      <aside className="proto-sidebar">
        <div className="proto-card">
          <div className="info-status-row">
            <span>Status Render</span>
            <strong className={`status-pill is-${renderStatus}`}>
              {renderStatus === "ready"
                ? "BISA DIPAKAI ✓"
                : renderStatus === "error"
                  ? "ERROR ✗"
                  : renderStatus.toUpperCase()}
            </strong>
          </div>
          {selectedItem && (
            <>
              <div className="info-name">{selectedItem.name}</div>
              <div className="info-cat">{selectedItem.category}</div>
              <code className="info-path">{selectedItem.relPath}</code>
              <button type="button" className="proto-btn" onClick={copySelectedPath}>
                {copiedPath ? "Path Tersalin ✓" : "Copy Folder Path"}
              </button>
            </>
          )}
        </div>

        <div className="proto-card">
          <label>
            <span>Skala / Zoom (scroll wheel)</span>
            <span>{scaleMultiplier.toFixed(2)}x</span>
          </label>
          <input
            type="range"
            min="0.35"
            max="2.4"
            step="0.05"
            value={scaleMultiplier}
            onChange={(e) => setScaleMultiplier(Number(e.target.value))}
          />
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
            <span>Ekspresi ({expressions.length})</span>
          </label>
          <div className="proto-expr-grid">
            {expressions.length === 0 ? (
              <span style={{ fontSize: 12, color: "#94a3b8" }}>Tidak ada ekspresi terdaftar</span>
            ) : (
              expressions.map((exp) => (
                <button
                  key={exp}
                  type="button"
                  className="proto-btn"
                  onClick={() => void modelRef.current?.expression(exp)}
                >
                  {exp}
                </button>
              ))
            )}
          </div>
        </div>

        <div className="proto-card">
          <label>
            <span>Motion Groups ({motionGroups.length})</span>
            {motionGroups.length > 0 && (
              <button
                type="button"
                className="proto-btn"
                style={{ padding: "2px 7px", fontSize: 11 }}
                onClick={stopAllMotions}
              >
                Stop
              </button>
            )}
          </label>
          <div className="proto-expr-grid">
            {motionGroups.length === 0 ? (
              <span style={{ fontSize: 12, color: "#94a3b8" }}>Tidak ada motion group</span>
            ) : (
              motionGroups.map((group) => (
                <button
                  key={group}
                  type="button"
                  className="proto-btn"
                  style={
                    activeMotion === group
                      ? { borderColor: "#5b7cfa", background: "#273252" }
                      : undefined
                  }
                  onClick={() => playMotionGroup(group)}
                >
                  {group}
                </button>
              ))
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
