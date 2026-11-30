# Ruriru Companion — Code Map

> Peta ringkas lokasi file, tanggung jawab modul, dan alur event utama agar kontributor atau AI tidak perlu membaca ulang seluruh codebase.

## 1. Struktur Monorepo
- `apps/live2d-ai-companion/` — Aplikasi desktop utama (Tauri v2 + Rust + React 18 + TypeScript + PIXI v7).
- `apps/live2d-prototype/` — Dev tool katalog lokal untuk preview model.
- `docs/HANDOFF.md` — Status fitur, TODO minor/major, preferensi user, dan catatan teknis.

---

## 2. Frontend (`apps/live2d-ai-companion/src/`)

| Path | Peran |
| --- | --- |
| `main.tsx` | Entry point; memilih `<App />` (`/?window=pet`) atau `<DashboardApp />` (`/?window=dashboard`) dan mengunci zoom WebView. |
| `App.tsx` | **Window `main` (Pet Overlay)**: transparan penuh, speech bubble, chat bar mini, timer pengingat, reaksi drag/hold/elus, dan sinkronisasi state SQLite + Tauri events. |
| `components/DashboardApp.tsx` | **Window `dashboard` (Control Center)**: shell sidebar/topbar, manajemen state antar-tab, sinkronisasi ke window `main`. |
| `components/HomeTab.tsx` | Tab Beranda (panduan kontrol & kredit). |
| `components/PersonaTab.tsx` | Tab Persona & Traits (preset persona, identitas, speech style). |
| `components/SettingsTab.tsx` | Tab Settings (tema, bahasa, perilaku window pet, FPS cap, autostart OS, backup SQLite, reset/keluar). |
| `components/DeveloperTab.tsx` | Tab Developer Terminal Log (filter level/kategori/sumber, pencarian, auto-scroll, export `.log`). |
| `components/StartupSplash.tsx` | Layar pembuka Control Center saat hydrate SQLite & sinkronisasi awal model. |
| `components/Live2DCanvas.tsx` | Stage kanvas Live2D di overlay, pill loader model, dan fallback error terlokalisasi. |
| `components/Live2DBlueprint.tsx` | Visual preview Live2D interaktif (zoom/pan) di tab Live2D Editor. |
| `components/ChatInput.tsx`, `FloatingToolbar.tsx`, `SpeechBubble.tsx` | Komponen UI ringan di overlay pet (`data-interactive="true"` untuk hit-test). |
| `hooks/useLive2D.ts` | Lifecycle `Live2DEngine` (load model, FPS cap, ekspresi, motion, parameter override, `isPointInsideCharacter`). |
| `hooks/useWindowInteraction.ts` | Interaksi mouse/drag/elus/klik-tahan, `updateHoverPassthrough` (`global-cursor-move` + `pointermove`), reset `draggingRef` di `.finally()`, dan supresi `contextmenu` setelah right-drag. |
| `services/live2d.ts` | `Live2DEngine` (PIXI v7 + `pixi-live2d-display-lipsyncpatch/cubism4`), `ensureCubismCoreCompatibility()` (Cubism 6.x), `gl.readPixels` alpha 3×3 untuk `isPointInsideCharacter()`. |
| `services/aiConnection.ts` | Tes koneksi provider AI (Ollama lokal, Gemini, OpenRouter, OpenAI-compatible). |
| `utils/storage.ts` | Single source of truth wrapper ke SQLite (`hydrateFromSQLite`, `savePersistedState`, backup/import) + fallback `localStorage`. |
| `utils/models.ts` | Registry model bawaan (Witch, Huohuo) + custom model (`ruriru-model://`). |
| `utils/i18n.ts` | Kamus multi-bahasa (`Indonesia`, `English`, `日本語`) untuk seluruh UI Control Center & overlay. |
| `utils/devLog.ts` | Buffer log diagnostik lintas window (`DEV_LOG`), deduplikasi 1.5s, dan `logText()` mengikuti bahasa aktif. |
| `utils/constants.ts` | Nama event Tauri (`PET_EVENTS`) dan dialog reaksi bawaan. |
| `index.css` | Stylesheet tunggal overlay transparan + Control Center (Dark & Light theme). |

---

## 3. Backend Rust (`apps/live2d-ai-companion/src-tauri/src/`)

| Path | Peran |
| --- | --- |
| `lib.rs` | Setup Tauri v2, System Tray, monitor kursor `16ms` (`global-cursor-move` via `emit_to("main", ...)` + Hyprland IPC socket di Linux), `set_hover_passthrough`, `set_ignore_cursor`, `set_always_on_top`, posisi pet & `snap_pet_to_taskbar`, autostart Windows Registry / `.desktop`. |
| `db.rs` | SQLite (`ruriru.db`): migrasi tabel, simpan/muat state, `chat_messages`, custom models, export/import `.db` & `.json`. |
| `crypto.rs` | Enkripsi AES-256-GCM untuk `apiKey` sebelum disimpan ke SQLite. |
| `models.rs` | Upload model via native OS picker (`rfd` + `zip`) dan custom URI scheme `ruriru-model://`. |
| `main.rs` | Entry binary desktop memanggil `live2d_ai_companion_lib::run()`. |

---

## 4. Alur Kritis (Jangan Dilanggar)
- **Click-Through Overlay**: `lib.rs` kirim `global-cursor-move` -> `useWindowInteraction.ts` cek `[data-interactive="true"]` + `live2d.ts` `gl.readPixels` 3×3 -> panggil `set_hover_passthrough(!hit)` -> Windows `set_ignore_cursor_events` / Linux `cairo::Region`.
- **Window Drag Windows**: `startWindowDrag().finally()` wajib mereset `draggingRef` karena modal move-loop Windows menelan `pointerup`.
- **Cross-Platform**: Kode GTK/GDK/Cairo/Hyprland wajib di bawah `#[cfg(target_os = "linux")]`.
