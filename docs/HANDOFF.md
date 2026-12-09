# Ruriru Companion — Handoff & TODO

Dokumen untuk agent/kontributor berikutnya. **Baca ini dan `AGENTS.md` sebelum mengubah apa pun.**
Update dokumen ini setiap kali sebuah item selesai (centang) atau ada keputusan baru.

Terakhir diperbarui: 2026-11-30 (setelah commit FPS cap `d3f5296`).

---

## 1. Ringkasan Proyek

Desktop pet Live2D (Tauri v2 + Rust + React 18 + TypeScript strict + PIXI.js v7 + `pixi-live2d-display-lipsyncpatch`).
Monorepo pnpm, dua app:

| App | Fungsi |
| --- | --- |
| `apps/live2d-ai-companion` | Aplikasi utama (pet overlay + Control Center) |
| `apps/live2d-prototype` | Web catalog sederhana untuk melihat model di `D:\Live2d-model` (path Windows di-hardcode di `vite.config.ts`, hanya dev tool) |

- Pet overlay: window `main`, URL `/?window=pet`, transparan penuh.
- Control Center: window `dashboard`, URL `/?window=dashboard`, gaya UI terinspirasi **Miri (Momoi)**.
- Dikembangkan di Windows dan Linux/Wayland (Hyprland). Kode Linux wajib di bawah `cfg(target_os = "linux")`.

---

## 2. Sudah Selesai & Aman

Centang = sudah diimplementasi, lolos `pnpm typecheck` + `pnpm build:web` (+ `cargo check` bila Rust berubah).

- [x] Dual-window Tauri v2, system tray, click-through, drag vs klik, scale window.
- [x] Live2D engine: tracking mata/kepala global, blink, breathing, mode/properti (ekspresi), motion player.
- [x] Adapter **Cubism Core 6.x** (`ensureCubismCoreCompatibility`), guard destroy model, motion `FORCE` priority.
- [x] Registry model dinamis (`src/utils/models.ts`) + switcher live (Witch, Huohuo, custom).
- [x] **Upload model lewat file/folder picker** (`.zip` / folder) → `src-tauri/src/models.rs`, protokol `ruriru-model://`. *(Diimplementasi; user belum konfirmasi tes upload secara eksplisit.)*
- [x] **SQLite** (`rusqlite` bundled, `<AppData>/ruriru.db`) untuk semua setting, config AI, persona, custom model, riwayat chat sementara → `src-tauri/src/db.rs`, `src/utils/storage.ts`. *(User konfirmasi jalan.)*
- [x] **Backup/Import** `.db` dan `.json` di tab Settings.
- [x] Auto-save/restore setting (SQLite + cache localStorage). *(User konfirmasi aman.)*
- [x] Opasitas floating bar & speech bubble (15%–100%). *(Sudah diperbaiki: listener Tauri didaftarkan sekali.)*
- [x] **Target FPS cap 30/60/120** + FPS counter live di footer sidebar (`d3f5296`). *(User konfirmasi aman.)*
- [x] Rebrand "Ruriru Companion", LICENSE (MIT), NOTICE, `AGENTS.md`.

---

## 3. TODO — Fitur Minor (kerjakan saat weekdays)

Urutan kira-kira dari paling ringan. Satu fitur = satu commit `feat(...)`.

- [x] **Auto Reaksi & Pengingat Istirahat** — sub-tab Chat → Reaksi: ekspresi kaget & dialog sesuai arah drag (atas/bawah/kiri/kanan), elus kepala & pegang tahan, sapaan saat app dibuka, serta timer istirahat/minum/custom (on/off + interval, tersimpan di SQLite) dengan bubble khusus pengingat.
- [x] **Simpan posisi terakhir pet + Snap ke taskbar** — posisi X/Y di SQLite (`petPosition`, `snapToTaskbar`), tombol Snap Sekarang di tab Environment (`get_pet_position`, `set_pet_position`, `snap_pet_to_taskbar` dengan guard `cfg(target_os = "linux")` untuk Wayland/Hyprland).
- [x] **Live2D Parameter Tester** — tab Live2D Editor: daftar parameter Cubism asli model aktif + slider manual dengan override real-time & tombol reset + Visual Preview Live2D (scroll zoom & drag pan).
- [x] **Tombol "Tes Koneksi Ollama & Provider AI"** di Chat → API Key — mendukung Ollama lokal (`checkOllamaConnection()`), Google Gemini, OpenRouter, dan OpenAI-compatible (`src/services/aiConnection.ts`), plus enkripsi `apiKey` AES-256-GCM di SQLite (`src-tauri/src/crypto.rs`).
- [x] **Developer Terminal Log** — tab Developer di Control Center untuk memantau log real-time aktivitas Model, API Key/LLM, TTS, SQLite, dan sistem (dengan filter kategori/level, pencarian, salin, bersihkan).
- [x] **Multi-bahasa UI (ID/EN/JP)** — `src/utils/i18n.ts` menerjemahkan navigasi, topbar, pet overlay, dan halaman Home secara live saat dropdown bahasa diubah.
- [x] **Tab Home / Beranda** — `src/components/HomeTab.tsx` berisi sambutan, akses cepat, panduan kontrol karakter, dan kredit pembuat (`Deryana`).

## 4. TODO — Fitur Major (jadwalkan hari libur, JANGAN dikerjakan di sesi minor)

- [ ] AI chat penuh: Ollama lokal + cloud (OpenAI-compatible/Gemini/OpenRouter), streaming, auto-emosi. (`ollama.ts` dan `useChat.ts` sudah ada tapi **tidak terhubung** ke UI saat ini.)
- [ ] **Vector database** untuk long-term memory chat (sementara pakai tabel `chat_messages` SQLite).
- [ ] Voice TTS (VOICEVOX/AivisSpeech/Edge TTS) + lip-sync audio (`LipSyncDriver` interface sudah disiapkan di `types/character.ts`).
- [ ] Auto-hide saat fullscreen game/video.
- [x] **Autostart OS** (`get_autostart_enabled`, `set_autostart_enabled` di `lib.rs`: Windows `HKCU\...\Run` & Linux `~/.config/autostart/ruriru-companion.desktop`).
- [ ] Multi-slot karakter bersamaan.
- [ ] **First-Run Character Template Wizard (Opsional/Skippable)**: saat pertama kali buka aplikasi, tampilkan wizard singkat untuk membuat / memilih / import **Character Template** (atau langsung pilih `Default Model`), lengkap dengan model LLM, prompt, dan bahasa/TTS.
- [ ] **Migrasi `tools/media-bridge` & `tools/app-bridge` (`.mjs`) ke Rust (`src-tauri/src/`)** sebelum build rilis — lihat catatan lengkap di `tools/MIGRATION-TO-RUST.md` (`scan_installed_apps` sudah di `src-tauri/src/apps.rs`, dan UI izin sudah ada di `SettingsTab.tsx`).

## 5. Masih Mock (jangan dianggap fungsional)

UI ada tapi belum terhubung ke apa pun: tab **Voice & Lip Sync** (engine/speed/pitch), tab **Environment** (auto-hide fullscreen, snap taskbar, wind strength), toggle "Jalankan saat startup", tombol mic, balasan chat (`MOCK_COMPANION_REPLIES` acak), tab Memori (toggle vector), tab Reaksi (tabel statis), tab "Live2D Editor" (hanya metadata).

---

## 6. Keputusan & Preferensi User (jangan dilanggar)

1. **Commit**: 1 fitur terverifikasi = 1 commit `feat(scope)`; 1 bug yang user temukan = 1 commit `fix(scope)`. Tujuannya agar alur pembuatan terlacak. Detail di `AGENTS.md`.
2. **Fokus saat ini**: render model & UI. **Jangan aktifkan AI chat** dulu; cukup UI/mock. Fitur besar menunggu hari libur.
3. **Referensi UI**: Miri (Momoi) — pet overlay minimalis tanpa kotak/backdrop, bar chat kecil di kaki karakter, speech bubble di atas topi, pengaturan di window terpisah.
4. **Upload model harus lewat file/folder picker**, bukan input path manual.
5. **Semua setting & data aplikasi di SQLite**, wajib bisa backup/import. Vector DB nanti (major).
6. **Hanya Cubism terbaru (3/4/5)**. Cubism 2 (`live2d.min.js`) sengaja **tidak** didukung — file resminya sudah tidak tersedia.
7. Bahasa percakapan dengan user: Indonesia, santai dan ringkas.
8. Jangan `git push` tanpa diminta user.

## 7. Catatan Teknis / Gotcha

- `live2dcubismcore.min.js` **tidak di-commit** (lisensi). Letakkan manual di `apps/live2d-ai-companion/public/cubism/`. Versi yang dipakai: Core 6.0.1 dari `CubismSdkForWeb-5-r.5`.
- Binary model (`*.moc3`, tekstur `*.4096/` `*.8192/`, `*.zip`) di-gitignore. Di mesin Windows, model Huohuo (`public/models/huohuo/`) mungkin belum punya `.moc3`/tekstur — default model aktif adalah **Witch** (`public/models/character/`). `MODEL_URL` di `constants.ts` hanya fallback lama; model aktif ditentukan registry di `models.ts`.
- Jangan masukkan state yang sering berubah (mis. `settings`, `publishState`) ke dependency `useEffect` yang memanggil `listen(...)` — pakai ref (penyebab bug opasitas dulu).
- `DashboardApp.tsx` sudah sangat besar (~1400 baris). Refactor per-tab boleh, tapi sebagai commit `refactor:` terpisah.
- `D:\Live2d-model` (clone Eikanya/Live2d-model, ~3.600 model, 1.410 Cubism 3/4+) ada di luar repo dan **tidak boleh** dimasukkan ke Git.
- **Hyprland (Wayland) — pet overlay berjalan di Wayland native** (paksaan `GDK_BACKEND=x11` dihapus). Karena `tao` memanggil `gtk_window_set_titlebar()` pada window yang sudah realized (mode CSD), GTK me-reset `wl_surface.set_input_region` setiap frame 60 FPS; `apply_cursor_ignore` memasang ulang region 1×1 pada `GdkWindow` via `GdkFrameClock::after-paint`, `size-allocate`, dan timer 100 ms.
- **Keterbatasan Hyprland:** Meski `WAYLAND_DEBUG=1` membuktikan `wl_surface.set_input_region(0, 0, 1, 1)` terkirim tiap frame, Hyprland tetap tidak meneruskan klik dari floating `xdg_toplevel` ke jendela Wayland native di bawahnya (`foot`, Firefox). Gunakan tray **Tampilkan / Sembunyikan Pet** saat perlu klik di belakang pet (di Windows `WS_EX_TRANSPARENT` tembus penuh).
- **Window rule Hyprland** (di `~/.config/hypr/custom/rules.lua`, di luar repo): pertahankan `class = "^([Ll]ive2d-ai-companion)$"` agar cocok baik di Wayland (`live2d-ai-companion`) maupun XWayland (`Live2d-ai-companion`), dan pencocokan class di IPC Rust sudah case-insensitive.
- **Drag & skala pet di Hyprland:** Drag kiri langsung (tanpa Super) menggunakan IPC (`hl.dsp.window.move`, fallback `movewindowpixel`), koordinat kursor diskalakan ke piksel CSS (`lw`/`lh`), dan `pet_scale_bits` di-reapply setelah hide/show agar rule `size` Hyprland tidak me-reset skala.

## 8. Status Git

- Branch `main`, remote `git@github.com:deriana/dekstop-pet-ai.git`.
- Semua commit sudah di-push ke `main` (branch `master` lama sudah dihapus). Tanya user sebelum push.
