# Live2D AI Desktop Companion — Monorepo (`dekstop-pet-ai`)

Monorepo berbasis **pnpm workspace** yang memuat **dua source aplikasi** dalam satu repositori agar pengembangan dan pengujian berjalan cepat sekaligus terstruktur untuk produksi:

1. **`apps/live2d-prototype`** — *Quick Live2D Web Renderer Prototype* (Vite + React 18 + TypeScript + PIXI.js v7 + `pixi-live2d-display-lipsyncpatch`) untuk langsung memverifikasi rendering model Live2D, tracking mata, ekspresi, dan `ParamMouthOpenY` di browser dalam hitungan detik tanpa perlu menunggu kompilasi Rust/Tauri.
2. **`apps/live2d-ai-companion`** — *Production-Structured Live2D AI Desktop Companion* lengkap dengan **Tauri v2**, **Rust**, **React 18**, **TypeScript strict**, **PIXI.js v7**, **Live2D Cubism 4**, dan **Ollama local LLM (`qwen2.5:3b`)**.

Kedua source berbagi satu direktori aset publik (`apps/live2d-ai-companion/public/`), sehingga file `live2dcubismcore.min.js` dan model karakter cukup ditempatkan sekali saja.

---

## 1. Struktur Monorepo & Arsitektur

```text
D:\dekstop-pet-ai\
├── package.json                                  # Root monorepo scripts
├── pnpm-workspace.yaml                           # pnpm workspace config (apps/*)
├── pnpm-lock.yaml
├── .gitignore
├── README.md
└── apps/
    ├── live2d-prototype/                         # Source 1: Quick web renderer prototype
    │   ├── index.html
    │   ├── package.json
    │   ├── tsconfig.json
    │   ├── vite.config.ts                        # Shares publicDir with live2d-ai-companion
    │   └── src/
    │       ├── App.tsx
    │       ├── main.tsx
    │       └── index.css
    └── live2d-ai-companion/                      # Source 2: Full Tauri v2 Desktop Companion
        ├── public/
        │   ├── cubism/
        │   │   ├── README.md
        │   │   └── live2dcubismcore.min.js       # (Manual — Live2D Official SDK)
        │   ├── models/character/
        │   │   ├── character.model3.json         # Manifest model + 8 ekspresi terdaftar
        │   │   ├── 面饼0.moc3                     # (Lokal dari arsip Kamiyahakuko)
        │   │   ├── 面饼0.4096/texture_00..03.png
        │   │   ├── 面饼0.physics3.json
        │   │   └── *.exp3.json
        │   └── icons/
        ├── src/
        │   ├── components/
        │   │   ├── Live2DCanvas.tsx
        │   │   ├── SpeechBubble.tsx
        │   │   ├── ChatInput.tsx
        │   │   ├── FloatingToolbar.tsx
        │   │   └── SettingsPanel.tsx
        │   ├── hooks/
        │   │   ├── useLive2D.ts
        │   │   ├── useChat.ts
        │   │   └── useWindowInteraction.ts
        │   ├── services/
        │   │   ├── live2d.ts
        │   │   └── ollama.ts
        │   ├── types/
        │   │   ├── character.ts
        │   │   └── chat.ts
        │   ├── utils/
        │   │   ├── animation.ts
        │   │   └── constants.ts
        │   ├── App.tsx
        │   ├── main.tsx
        │   └── index.css
        └── src-tauri/
            ├── capabilities/default.json
            ├── icons/
            ├── src/
            │   ├── lib.rs
            │   └── main.rs
            ├── build.rs
            ├── Cargo.toml
            └── tauri.conf.json
```

### Matriks Dependency & Kompatibilitas

| Package | Versi | Alasan Pemilihan |
| --- | --- | --- |
| `pixi.js` | `7.4.3` | Rilis akhir paling stabil di jalur PIXI v7 dengan WebGL alpha transparency solid. |
| `pixi-live2d-display-lipsyncpatch` | `0.5.0-ls-8` | Build `pixi-live2d-display` yang secara eksplisit memiliki `peerDependencies: { "pixi.js": "^7.0.0" }`, ekspor ESM `./cubism4` resmi, dan dukungan masa depan untuk audio lip-sync. (Paket asli `pixi-live2d-display@0.4.0` menargetkan PIXI v6). |
| `react` / `react-dom` | `18.3.1` | Stabil, kompatibel dengan ekosistem Vite + TypeScript strict. |
| `typescript` | `5.7.2` | Strict mode (`strict: true`, `noUnusedLocals`, `noUnusedParameters`). |
| `vite` | `6.0.7` | Cepat, dukungan ESM penuh, konfigurasi Tauri v2 native. |
| `@tauri-apps/api` & `@tauri-apps/cli` | `2.13.0` | Tauri v2 murni (tidak mencampur API v1). |
| `tauri` (Rust crate) | `2` (`macos-private-api`, `tray-icon`) | Mendukung transparansi lintas OS dan System Tray untuk safety unlock click-through. |

---

## 2. Perbedaan Platform (Transparansi, Click-Through & Taskbar)

| Fitur | Windows 10/11 | macOS | Linux (X11 / Wayland) |
| --- | --- | --- | --- |
| **Window Transparan** | Didukung penuh (`transparent: true`, `shadow: false`, WebView2 alpha). | Wajib `macOSPrivateApi: true` di `tauri.conf.json` & feature `macos-private-api` di `Cargo.toml` (sudah diaktifkan). | Membutuhkan compositor (Picom/KWin/Mutter). |
| **Click-Through (`set_ignore_cursor_events`)** | Menggunakan Win32 `WS_EX_TRANSPARENT`. Saat aktif, seluruh klik tembus ke aplikasi belakang; gunakan **ikon System Tray -> Toggle Click-Through (Unlock)** agar window tidak pernah terkunci permanen. | Menggunakan `NSWindow.ignoresMouseEvents`; dapat dibuka kembali lewat Tray Menu. | Berjalan baik di X11; beberapa compositor Wayland membatasi input pass-through. |
| **Taskbar Behavior** | `skipTaskbar: false` secara default agar companion mudah dipulihkan dari taskbar maupun System Tray. Dapat diubah ke `true` di `tauri.conf.json` jika ingin murni hidup di System Tray. | Mengikuti kebijakan app window + menu bar tray. | Tergantung desktop environment (GNOME/KDE). |

---

## 3. Keamanan Tauri v2 & Komunikasi Ollama

- **Capabilities Minimal** (`src-tauri/capabilities/default.json`): hanya mengizinkan `core:default`, `start-dragging`, `set-always-on-top`, `is-always-on-top`, `set-ignore-cursor-events`, `minimize`, dan `close` pada window `main`.
- **Content Security Policy (CSP)** di `tauri.conf.json`:
  - `script-src 'self' 'unsafe-eval'` dibutuhkan oleh runtime WebAssembly/Emscripten milik Live2D Cubism 4 Core.
  - `connect-src` dibatasi hanya ke `'self'`, `http://localhost:11434`, `http://127.0.0.1:11434`, serta Vite dev HMR websocket.
- **Development vs Production**:
  - **Development**: Frontend memanggil `http://localhost:11434/api/chat` langsung melalui `fetch` streaming NDJSON. Pastikan Ollama mengizinkan origin dev jika menjalankan dari browser (`OLLAMA_ORIGINS=*` hanya untuk dev lokal, hindari wildcard di jaringan publik).
  - **Production**: Window Tauri berjalan di origin `tauri://localhost` / `http://tauri.localhost`. Jika Ollama menolak CORS dari origin Tauri, set environment `OLLAMA_ORIGINS=http://tauri.localhost,tauri://localhost` atau gunakan `@tauri-apps/plugin-http` dengan scope eksplisit hanya ke `http://localhost:11434/**` dan `http://127.0.0.1:11434/**`.
  - **Catatan keamanan localhost**: Jangan pernah mengekspos Ollama ke `0.0.0.0` tanpa firewall/autentikasi karena proses lokal atau situs jahat (DNS rebinding) dapat memanggil API localhost.

---

## 4. Panduan Instalasi & Menjalankan Aplikasi

### Prerequisites

- **Node.js** v20/v22+
- **pnpm** (`npm install -g pnpm`)
- **Rust** stable toolchain (`rustup`, `cargo`, `rustc`)
- **Tauri v2 OS Prerequisites**:
  - Windows: Microsoft Visual Studio C++ Build Tools (*Desktop development with C++*) & WebView2 Runtime.
  - macOS: Xcode Command Line Tools.
  - Linux: `libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf`.
- **Ollama** (https://ollama.com)

### Langkah 1 — Install Dependency Monorepo

```bash
pnpm install
```

### Langkah 2 — Pasang Live2D Cubism Core (Manual sesuai Lisensi Live2D)

Aplikasi **tidak mengunduh atau mendistribusikan** Cubism Core secara otomatis demi mematuhi lisensi Live2D.

1. Unduh **Live2D Cubism SDK for Web** resmi dari: https://www.live2d.com/en/sdk/download/web/
2. Salin file `Core/live2dcubismcore.min.js` ke:
   ```text
   apps/live2d-ai-companion/public/cubism/live2dcubismcore.min.js
   ```
3. Model karakter Kamiyahakuko sudah diekstrak ke:
   ```text
   apps/live2d-ai-companion/public/models/character/character.model3.json
   ```
   Jika ingin mengganti model, pastikan `character.model3.json` merujuk dengan path relatif yang benar ke file `.moc3`, folder tekstur `.4096/`, `.physics3.json`, `.exp3.json`, dan `.motion3.json`.

### Langkah 3 — Jalankan Ollama Lokal

```bash
ollama pull qwen2.5:3b
ollama serve
```

Verifikasi API Ollama aktif:

```bash
curl http://localhost:11434/api/tags
```

### Langkah 4 — Jalankan Aplikasi

**Opsi A — Prototype Cepat di Browser (Source 1, cek render Live2D dulu):**

```bash
pnpm dev:proto
```

Buka `http://localhost:5173`.

**Opsi B — Full Live2D AI Desktop Companion (Source 2, Tauri v2 Desktop App):**

```bash
pnpm dev:tauri
```

### Langkah 5 — Production Build

```bash
pnpm build:tauri
```

Lokasi hasil build:
- **Windows**: `apps/live2d-ai-companion/src-tauri/target/release/bundle/msi/` dan `.../nsis/` (serta binary langsung di `target/release/live2d-ai-companion.exe`).
- **macOS**: `apps/live2d-ai-companion/src-tauri/target/release/bundle/dmg/` & `.../macos/`.
- **Linux**: `apps/live2d-ai-companion/src-tauri/target/release/bundle/appimage/` & `.../deb/`.

---

## 5. Error Handling & Troubleshooting

| Masalah | Penyebab Umum | Solusi |
| --- | --- | --- |
| **Live2D Cubism Core not found** | File `live2dcubismcore.min.js` belum ditempatkan di `public/cubism/` atau gagal dimuat di `index.html`. | Unduh dari Live2D SDK for Web resmi dan salin ke `apps/live2d-ai-companion/public/cubism/live2dcubismcore.min.js`, lalu klik *Coba Muat Ulang*. |
| **Model3 JSON failed to load** | Path `/models/character/character.model3.json` tidak ada, JSON tidak valid, atau tekstur/MOC3 di dalam `FileReferences` hilang. | Pastikan `character.model3.json`, `.moc3`, dan folder tekstur berada di `public/models/character/` dengan nama file yang cocok persis. |
| **PIXI renderer initialization failed** | WebGL tidak tersedia di GPU/driver atau context WebGL habis. | Perbarui driver GPU, pastikan akselerasi hardware aktif, dan tutup aplikasi WebGL lain yang berlebihan. |
| **Model appears too large or too small** | Kanvas model `.moc3` memiliki bounding box berbeda dari standar. | Sesuaikan slider **Skala Karakter** di Settings Panel (`0.5x – 1.6x`) atau atur faktor `fitX/fitY` di `src/utils/animation.ts`. |
| **Transparent window displays black background** | `transparent: true` belum aktif di Tauri, `backgroundAlpha` PIXI tidak `0`, atau CSS `html/body/#root` memiliki background solid. | Pastikan `index.css` menggunakan `background: transparent !important;`, `tauri.conf.json` mengaktifkan `transparent: true`, dan di macOS `macOSPrivateApi: true`. |
| **Click-through does not work / window terkunci** | Capability `core:window:allow-set-ignore-cursor-events` hilang, atau Wayland compositor tidak mendukung; atau mode aktif lalu tidak bisa klik tombol UI. | Verifikasi `src-tauri/capabilities/default.json`. Untuk membuka kunci di Windows/macOS, klik **ikon System Tray → Toggle Click-Through (Unlock)**. |
| **Tauri command not found** | Command Rust belum didaftarkan di `tauri::generate_handler![...]` atau aplikasi dijalankan di browser biasa (bukan `pnpm dev:tauri`). | Jalankan dengan `pnpm dev:tauri` dan pastikan nama command di `invoke(...)` sama persis dengan fungsi `#[tauri::command]` di `src-tauri/src/lib.rs`. |
| **Ollama connection refused** | Service Ollama belum berjalan di port `11434`. | Jalankan `ollama serve` lalu klik **Cek Ulang** di Settings Panel. Aplikasi tetap berjalan dengan respons fallback ramah saat offline. |
| **CORS atau permission error** | Origin Tauri (`http://tauri.localhost` / `tauri://localhost`) diblokir Ollama atau CSP memblokir endpoint custom. | Set `OLLAMA_ORIGINS=http://tauri.localhost,tauri://localhost,http://localhost:1420` sebelum `ollama serve`, dan perbarui `connect-src` di `tauri.conf.json` jika memakai port selain `11434`. |
| **Model does not have expected parameters** | Tidak semua model Live2D memiliki `ParamBodyAngleX`, `ParamBreath`, dll. | `Live2DParameterManager` otomatis memeriksa eksistensi parameter sebelum menulis nilai sehingga tidak menyebabkan crash. |
| **Motion atau expression tidak ditemukan** | Nama file `.exp3.json` belum didaftarkan di `FileReferences.Expressions` pada `character.model3.json` atau model tidak memiliki `.motion3.json`. | Daftarkan file `.exp3.json` di `character.model3.json`. Jika tidak ada, engine otomatis melewati secara aman tanpa error. |
| **Character animation stutters** | Frame rate tinggi pada GPU lemah, atau `setState` React dipanggil setiap frame. | Semua animasi berjalan murni di PIXI ticker (`maxFPS = 60`, `powerPreference: "low-power"`), berhenti otomatis saat window tersembunyi (`visibilitychange`), dan tidak memicu React re-render per frame. |

---

## 6. Manual Testing Checklist

- [ ] Jalankan `pnpm dev:proto`, buka `http://localhost:5173`, verifikasi model Kamiyahakuko tampil, mengikuti kursor, dan tombol ekspresi berfungsi.
- [ ] Jalankan `pnpm dev:tauri`, verifikasi window mengambang transparan (`450x550`, tanpa border, tanpa background kotak).
- [ ] Gerakkan mouse di sekitar window — mata dan kepala karakter mengikuti secara halus.
- [ ] Klik karakter — ekspresi berubah dan speech bubble menampilkan respons pendek tanpa memicu drag.
- [ ] Drag karakter di desktop — jendela berpindah mulus tanpa memicu klik/ekspresi.
- [ ] Kirim pesan di Chat Input dengan `Enter` (dan uji `Shift + Enter` untuk baris baru) saat Ollama aktif — teks mengalir (streaming) di speech bubble dan mulut bergerak (`ParamMouthOpenY`) lalu menutup halus saat selesai.
- [ ] Matikan Ollama lalu kirim pesan — aplikasi tidak crash, indikator berubah offline, dan fallback message ramah muncul.
- [ ] Aktifkan Click-Through dari toolbar — klik tembus ke desktop; lalu matikan kembali dari ikon System Tray → interaksi normal kembali.
- [ ] Buka Settings Panel — uji slider skala karakter, opasitas UI, sensitivitas tracking, dan toggle Always on Top.
