# Live2D AI Desktop Companion — Monorepo (`dekstop-pet-ai`)

Monorepo berbasis **pnpm workspace** yang memuat **dua source aplikasi** dalam satu repositori (`git@github.com:deriana/dekstop-pet-ai.git`):

1. **`apps/live2d-prototype`** — *Quick Live2D Web Renderer Prototype* (Vite + React 18 + TypeScript + PIXI.js v7 + `pixi-live2d-display-lipsyncpatch`) untuk langsung memverifikasi rendering model Live2D, tracking mata, ekspresi, dan `ParamMouthOpenY` di browser dalam hitungan detik.
2. **`apps/live2d-ai-companion`** — *Production-Structured Live2D AI Desktop Companion* menggunakan **Tauri v2**, **Rust**, **React 18**, **TypeScript strict**, **PIXI.js v7**, **Live2D Cubism 4/5/6 Core**, dan fondasi integrasi **Ollama (`qwen2.5:3b`)**.

> **Status saat ini**: Mode default di `apps/live2d-ai-companion/src/App.tsx` berjalan sebagai **Pure Live2D Desktop Pet** (fokus render karakter transparan di desktop tanpa AI chat aktif). Seluruh service dan komponen AI (`src/services/ollama.ts`, `src/hooks/useChat.ts`, `ChatInput.tsx`, `SpeechBubble.tsx`) sudah tersedia dan siap diaktifkan kapan saja.

Kedua source berbagi satu direktori aset publik (`apps/live2d-ai-companion/public/`), sehingga `live2dcubismcore.min.js` dan model karakter cukup ditempatkan sekali saja.

---

## 1. Struktur Monorepo & Arsitektur

```text
dekstop-pet-ai/
├── package.json                                  # Root workspace scripts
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
        │   │   └── live2dcubismcore.min.js       # (Manual — Live2D Official SDK, di-ignore Git)
        │   ├── models/character/
        │   │   ├── character.model3.json         # Manifest model aktif (12 ekspresi + Idle motion)
        │   │   ├── *.moc3                        # (Lokal, di-ignore Git)
        │   │   ├── *.8192/ atau *.4096/          # (Tekstur lokal, di-ignore Git)
        │   │   ├── *.physics3.json
        │   │   ├── *.exp3.json
        │   │   └── *.motion3.json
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
        │   │   ├── live2d.ts                     # PIXI v7 engine + Cubism Core 6.x adapter
        │   │   └── ollama.ts                     # Ollama NDJSON streaming service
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
            │   ├── lib.rs                        # Native commands + System Tray click-through unlock
            │   └── main.rs
            ├── build.rs
            ├── Cargo.toml
            ├── Cargo.lock
            └── tauri.conf.json
```

### Matriks Dependency & Kompatibilitas

| Package | Versi | Alasan Pemilihan |
| --- | --- | --- |
| `pixi.js` | `7.4.3` | Rilis akhir paling stabil di jalur PIXI v7 dengan transparansi WebGL alpha yang solid. |
| `pixi-live2d-display-lipsyncpatch` | `0.5.0-ls-8` | Build `pixi-live2d-display` dengan `peerDependencies: { "pixi.js": "^7.0.0" }`, ekspor ESM `./cubism4`, dan arsitektur siap lip-sync. (Paket asli `pixi-live2d-display@0.4.0` menargetkan PIXI v6). |
| **Cubism Core 6.x Adapter** | Built-in (`live2d.ts`) | Live2D Cubism SDK for Web `5-r.5+` membawa **Cubism Core 6.0.1** yang memindahkan `renderOrders` dari `model.drawables.renderOrders` ke `model.renderOrders`. `ensureCubismCoreCompatibility()` meng-alias properti ini secara otomatis sehingga model Cubism 4 & 5 langsung ter-render mulus. |
| `react` / `react-dom` | `18.3.1` | Stabil, kompatibel dengan Vite + TypeScript strict mode. |
| `typescript` | `5.7.2` | Strict mode (`strict: true`, `noUnusedLocals`, `noUnusedParameters`). |
| `vite` | `6.0.7` | Cepat, dukungan ESM penuh, konfigurasi Tauri v2 native. |
| `@tauri-apps/api` & `@tauri-apps/cli` | `2.13.0` | Tauri v2 murni (tanpa campuran API Tauri v1). |
| `tauri` (Rust crate) | `2` (`macos-private-api`, `tray-icon`) | Transparansi lintas OS dan System Tray untuk membuka kunci click-through kapan saja. |

---

## 2. Fitur Utama

- **Transparent Floating Desktop Pet** (`450x550`, tanpa border, tanpa shadow, always-on-top, background transparan penuh).
- **Dynamic Click-Through Aman**: Command Rust `set_ignore_cursor(window, ignore)` + menu **System Tray → Toggle Click-Through (Unlock)** sehingga window tidak pernah terkunci permanen.
- **Drag & Tap Tanpa Bentrok**: Pointer threshold memisahkan klik ekspresi dari drag window native Tauri v2.
- **Live2D Natural Motion**:
  - Smooth cursor tracking (mata & kepala) berbasis exponential damping di PIXI ticker (tanpa React `setState` per frame).
  - Natural blinking, breathing, idle sway ringan, serta `Live2DParameterManager` yang mengecek ketersediaan parameter sebelum mengubah nilai.
  - Auto-pause PIXI ticker saat window tersembunyi (`visibilitychange`).
- **Model Aktif (`魔女 / Witch`, Cubism 5)**: Terdaftar di `character.model3.json` dengan 12 ekspresi (`StarEyes`, `HeartEyes`, `Angry`, `Cry`, `DarkFace`, `HatToggle`, `GlassesToggle`, `RibbonToggle`, `GhostToggle`, `StaffSummon`, `GamingPose`, `MicPose`) + motion `Scene1.motion3.json`.
- **AI Chat Service Ready (Ollama)**: Streaming NDJSON ke `http://localhost:11434/api/chat` (`qwen2.5:3b`), pembatalan request (`AbortController`), offline fallback ramah, dan `SpeechMouthSimulator` (`ParamMouthOpenY`) siap diaktifkan saat dibutuhkan.

---

## 3. Perbedaan Platform (Transparansi, Click-Through & Taskbar)

| Fitur | Windows 10/11 | macOS | Linux (X11 / Wayland) |
| --- | --- | --- | --- |
| **Window Transparan** | Didukung penuh (`transparent: true`, `shadow: false`, WebView2 alpha). | Membutuhkan `macOSPrivateApi: true` di `tauri.conf.json` & feature `macos-private-api` di `Cargo.toml` (sudah aktif). | Membutuhkan compositor (Picom/KWin/Mutter). |
| **Click-Through** | Win32 `WS_EX_TRANSPARENT`. Buka kembali melalui **ikon System Tray → Toggle Click-Through (Unlock)**. | `NSWindow.ignoresMouseEvents`; buka kembali lewat menu tray. | Didukung di X11; bervariasi pada compositor Wayland. |
| **Taskbar** | `skipTaskbar: false` secara default agar mudah dipulihkan dari taskbar & tray. | Mengikuti kebijakan window + menu bar tray. | Tergantung desktop environment. |

---

## 4. Panduan Instalasi & Menjalankan

### Prerequisites

- **Node.js** v20/v22+
- **pnpm** (`npm install -g pnpm`)
- **Rust** stable toolchain (`rustup`, `cargo`, `rustc`)
- **Tauri v2 OS Prerequisites**:
  - Windows: Microsoft Visual Studio C++ Build Tools (*Desktop development with C++*) & WebView2 Runtime.
  - macOS: Xcode Command Line Tools.
  - Linux: `libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf`.
- *(Opsional untuk mode AI)* **Ollama** (https://ollama.com)

### 1. Clone & Install Dependency

```bash
git clone git@github.com:deriana/dekstop-pet-ai.git
cd dekstop-pet-ai
pnpm install
```

### 2. Pasang Live2D Cubism Core (Manual sesuai Lisensi Live2D)

File `live2dcubismcore.min.js` tidak disertakan di repositori demi mematuhi lisensi Live2D SDK.

1. Unduh **Live2D Cubism SDK for Web** resmi (mendukung Cubism 4 / 5 / `5-r.5` Core 6.x) dari: https://www.live2d.com/en/sdk/download/web/
2. Salin `Core/live2dcubismcore.min.js` ke:
   ```text
   apps/live2d-ai-companion/public/cubism/live2dcubismcore.min.js
   ```

### 3. Pasang Aset Binary Model Live2D

Karena file `.moc3` dan tekstur `4096`/`8192` berukuran besar dan di-ignore oleh Git, pastikan file `.moc3` serta folder tekstur model kamu berada di:

```text
apps/live2d-ai-companion/public/models/character/
```

dan path di `character.model3.json` cocok dengan nama file `.moc3` dan tekstur tersebut.

### 4. Jalankan Aplikasi

**Mode Desktop Pet (Tauri v2 — Transparan di Desktop):**

```bash
pnpm dev:tauri
```

**Mode Prototype Cepat di Browser (Source 1):**

```bash
pnpm dev:proto
```
Lalu buka `http://localhost:5173`.

**Production Build (`.exe` / Installer):**

```bash
pnpm build:tauri
```
Hasil build Windows tersedia di `apps/live2d-ai-companion/src-tauri/target/release/` serta installer di `.../bundle/msi/` dan `.../bundle/nsis/`.

### 5. Setup Ollama (Opsional — Saat Mengaktifkan Mode AI)

```bash
ollama pull qwen2.5:3b
ollama serve
```

> Untuk production Tauri jika Ollama memblokir CORS origin, jalankan dengan:
> `OLLAMA_ORIGINS=http://tauri.localhost,tauri://localhost,http://localhost:1420 ollama serve`

---

## 5. Keamanan Tauri v2

- **Capabilities Minimal** (`src-tauri/capabilities/default.json`): hanya membuka permission window yang benar-benar diperlukan pada window `main`.
- **CSP Ketat** (`tauri.conf.json`): `script-src 'self' 'unsafe-eval'` (wajib untuk runtime WASM Cubism Core) dan `connect-src` dibatasi ke `localhost:11434` / `127.0.0.1:11434`.
- Jangan ekspos Ollama ke `0.0.0.0` tanpa firewall/autentikasi.

---

## 6. Error Handling & Troubleshooting

| Masalah | Penyebab Umum | Solusi |
| --- | --- | --- |
| **Live2D Cubism Core not found** | `live2dcubismcore.min.js` belum ditempatkan di `public/cubism/`. | Salin dari Live2D SDK for Web resmi ke `apps/live2d-ai-companion/public/cubism/live2dcubismcore.min.js`. |
| **Window tampil tapi model kosong (Cubism Core 6.x)** | `CubismSdkForWeb-5-r.5+` memindahkan `renderOrders` ke `model.renderOrders`. | Sudah ditangani otomatis oleh `ensureCubismCoreCompatibility()` di `live2d.ts`. |
| **Model3 JSON failed to load** | File `.moc3` atau folder tekstur hilang/salah nama. | Pastikan path di `character.model3.json` sama persis dengan file di `public/models/character/`. |
| **PIXI renderer initialization failed** | WebGL tidak tersedia di GPU/driver. | Perbarui driver GPU dan pastikan hardware acceleration aktif. |
| **Model terlalu besar / kecil** | Bounding box model berbeda antar kreator. | Sesuaikan slider **Skala Karakter** di Settings Panel (`0.5x – 1.8x`). |
| **Window transparan tampil hitam** | `transparent: true` atau CSS `background: transparent !important;` tertimpa. | Pastikan `index.css` menjaga root transparan dan `tauri.conf.json` mengaktifkan `transparent: true`. |
| **Window terkunci saat Click-Through** | `WS_EX_TRANSPARENT` meneruskan semua klik ke aplikasi belakang. | Klik kanan **ikon System Tray → Toggle Click-Through (Unlock)**. |
| **Tauri command not found** | Aplikasi dibuka di browser biasa atau command belum terdaftar. | Jalankan dengan `pnpm dev:tauri` (bukan `pnpm dev:web`). |
| **Ollama connection refused** | Service Ollama belum aktif. | Jalankan `ollama serve`; aplikasi tetap aman dengan fallback offline. |
| **CORS / permission error** | Origin Tauri ditolak oleh Ollama atau CSP. | Atur `OLLAMA_ORIGINS` dan periksa `connect-src` di `tauri.conf.json`. |
| **Parameter / Motion / Expression hilang** | Tidak semua model memiliki parameter atau motion yang sama. | `Live2DParameterManager` mengecek ketersediaan sebelum menulis nilai agar tidak crash. |
| **Animasi patah-patah (stutters)** | Re-render React tiap frame atau beban GPU tinggi. | Seluruh animasi berjalan di PIXI ticker (`maxFPS = 60`), pause saat hidden, tanpa `setState` per frame. |

---

## 7. Manual Testing Checklist

- [ ] Jalankan `pnpm dev:proto` → model tampil di browser, kursor diikuti, ekspresi & mouth slider berfungsi.
- [ ] Jalankan `pnpm dev:tauri` → window mengambang transparan tanpa border dan model tampil penuh.
- [ ] Gerakkan kursor → mata & kepala mengikuti secara halus.
- [ ] Klik model → memicu ekspresi tanpa memicu drag.
- [ ] Drag model → jendela berpindah mulus tanpa memicu klik ekspresi.
- [ ] Aktifkan Click-Through dari toolbar → klik tembus ke desktop → buka kunci dari System Tray.
- [ ] Buka Settings Panel → uji skala karakter, opasitas toolbar, sensitivitas tracking, tombol 12 ekspresi, dan Always on Top.
