# Catatan Migrasi Pipeline `tools/*.mjs` ke Rust (Sebelum Build Rilis)

Saat ini `tools/media-bridge/media-bridge.mjs` dan `tools/app-bridge/app-bridge.mjs` masih memakai Node.js (`.mjs`) untuk prototyping CLI lintas-platform.

**Sebelum menjalankan `pnpm build:tauri` untuk rilis end-user**, pindahkan logika eksekusinya ke Rust (`apps/live2d-ai-companion/src-tauri/src/`) agar pengguna tidak perlu menginstall Node.js:

## Checklist Migrasi

1. **Media Bridge (`tools/media-bridge/media-bridge.mjs` → `src-tauri/src/media.rs`)**
   - `media_status`:
     - Linux: `playerctl` (MPRIS)
     - Windows: WinRT `GlobalSystemMediaTransportControlsSessionManager` (atau crate `windows` / PowerShell fallback)
     - macOS: `nowplaying-cli` / `osascript`
   - `media_control(action)` (`play`, `pause`, `toggle`, `next`, `prev`)
   - Wajib cek gate `mediaDetectEnabled` & `mediaControlEnabled` dari SQLite / settings sebelum eksekusi.

2. **App Bridge (`tools/app-bridge/app-bridge.mjs` → `src-tauri/src/apps.rs`)**
   - `scan_installed_apps` **sudah ada di Rust** (`src-tauri/src/apps.rs`).
   - Tinggal tambahkan `open_allowed_app(app_id)` & `close_allowed_app(app_id, force)` di `apps.rs` dengan membaca allowlist `allowedApps` dari SQLite (`db.rs`) dan mengecek `appBridgeEnabled` / `appBridgeAllowClose`.

3. **File Bridge (`tools/fs-bridge/fs-bridge.mjs` → `src-tauri/src/fs_bridge.rs`)**
   - `pick_allowed_folder` **sudah ada di Rust** (`src-tauri/src/fs_bridge.rs`).
   - Tinggal tambahkan eksekutor `fs_list`, `fs_read`, `fs_mkdir`, `fs_write`, `fs_rename`, `fs_open`, `fs_trash` di `fs_bridge.rs` dengan path canonicalization + `trash` crate (Recycle Bin / OS Trash) + pengecekan `allowedFolders`, `fsBridgeEnabled`, `fsWriteEnabled`, `fsDeleteEnabled` dari `db.rs`.

4. **Lookup Bridge (`tools/lookup-bridge/lookup-bridge.mjs` → `src-tauri/src/lookup.rs`)**
   - Pindahkan offline keyword normalizer + `reqwest` (sudah ada di `Cargo.toml`) + cache SQLite (`ruriru.db`) dengan pengecekan `lookupEnabled`, `lookupCacheOnly`, dan `lookupSources`.

5. **Activity Bridge (`tools/activity-bridge/activity-bridge.mjs` → `src-tauri/src/activity.rs`)**
   - Pindahkan pembacaan Active Window + idle time + built-in privacy/hidden redaction + `activityPrivacyBlacklist` dengan guard `#[cfg(target_os = ...)]`.

6. **Clipboard Bridge (`tools/clipboard-bridge/clipboard-bridge.mjs` → `src-tauri/src/clipboard.rs`)**
   - Pindahkan pembacaan clipboard on-demand (`arboard` crate / native OS API) + secret redaction dengan pengecekan `clipboardBridgeEnabled` & `clipboardRedactSecrets`.

7. **System Stats Bridge (`tools/system-stats-bridge/system-stats-bridge.mjs` → `src-tauri/src/system_stats.rs`)**
   - Pindahkan pembacaan CPU, RAM, & baterai (crate `sysinfo` + `battery` / `/sys/class/power_supply`) dengan pengecekan `systemStatsBridgeEnabled`.

8. **Screen Bridge (`tools/screen-bridge/screen-bridge.mjs` → `src-tauri/src/screen.rs`)**
   - Pindahkan screenshot on-demand (crate `xcap` untuk Windows/Linux/macOS) + pengecekan `screenBridgeEnabled` & `screenBridgeRespectBlacklist` sebelum capture.

4. **Guardrail Wajib Tetap Dipertahankan**
   - Semua kode spesifik Linux wajib di bawah `#[cfg(target_os = "linux")]` (lihat `AGENTS.md`).
   - Jalankan `cargo check` di `apps/live2d-ai-companion/src-tauri`, `pnpm typecheck`, dan `pnpm build:web` setelah migrasi.
