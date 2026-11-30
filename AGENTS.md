# Ruriru Companion — Workspace Engineering Rules

> Before starting any task, read `docs/HANDOFF.md` (current status, TODO checklist, user decisions). Keep it updated when items are finished.

## 1. Git Commit & Traceability Workflow (Mandatory)
- Make an atomic commit for every completed and verified feature: `feat(<scope>): <summary>`.
- Make a separate atomic commit for every user-reported bug or issue fix: `fix(<scope>): <summary>` so the full development trail stays traceable.
- Keep documentation, refactors, and chores in separate commits (`docs:`, `refactor:`, `chore:`).
- Before committing, run `pnpm typecheck` and `pnpm build:web` (plus `cargo check` inside `apps/live2d-ai-companion/src-tauri` whenever Rust files change).
- Never commit proprietary SDK runtimes (`live2dcubismcore.min.js`), heavy Live2D binaries (`*.zip`, `*.moc3`, `*.4096/`, `*.8192/`), or external cloned model libraries (e.g., `D:\Live2d-model`).

## 2. Architecture & UX Conventions
- **Dual-Window Tauri v2 Design**: Keep `main` (`/?window=pet`) as a 100% pure transparent desktop pet overlay with no settings modals or full-window dark backdrops; put all configuration, libraries, and editors in the separate `dashboard` (`/?window=dashboard`) Control Center window.
- **SQLite Single Source of Truth**: Persist all app settings, AI configuration (provider, endpoint, model, API key, persona, system prompt), custom model metadata, and temporary chat history in bundled SQLite (`src-tauri/src/db.rs`, `<AppData>/ruriru.db`) with `.db` and `.json` backup/import support. Use `localStorage` only as a boot cache / browser fallback. Reserve Vector DB for the future Long-Term Memory major phase.
- **Custom Model Uploads**: Always import custom Live2D models via native OS file/folder pickers (`rfd` + `zip` + `ruriru-model://` protocol in `src-tauri/src/models.rs`), never manual text path inputs.
- **Cross-Platform Windows & Linux/Wayland**: Gate GTK/GDK/Cairo/WebKitGTK/Hyprland code strictly under `#[cfg(target_os = "linux")]` and `[target.'cfg(target_os = "linux")'.dependencies]` so Windows MSVC and Linux Wayland builds both succeed cleanly.

## 3. Live2D (PIXI v7 + Cubism) & Tauri Stability Guardrails
- Keep `pixi.js@^7` paired with `pixi-live2d-display-lipsyncpatch/cubism4` (do not mix PIXI v6/v8 adapters).
- Preserve `ensureCubismCoreCompatibility()` aliasing `model.renderOrders` onto `model.drawables.renderOrders` so Live2D Cubism SDK Core 6.x (`CubismSdkForWeb-5-r.5+`) renders Cubism 4/5 models without `doDrawModel` crashes.
- Always pass `ticker: app.ticker` explicitly to `Live2DModel.from(...)` and guard `model.destroy()` against undefined `_clippingManager` on models without clipping masks.
- When switching Live2D motions manually, call `stopAllMotions()` and use `MotionPriority.FORCE` (`3`) so looping `Idle` motions never block subsequent triggers.
- Never call React `setState` per animation frame; keep per-frame updates inside the PIXI ticker and throttle telemetry (e.g., FPS) to 1Hz.
- Register Tauri `listen(...)` effects once on mount using refs for mutable callbacks so rapid UI slider changes (scale, opacity, tracking sensitivity) never tear down listeners or drop events.
