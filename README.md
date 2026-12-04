<div align="center">

<img src="assets/ruriru-icon.png" alt="Ruriru Companion Icon" width="140" height="140" style="border-radius: 28px;" />

# Ruriru Companion

**Open-Source Live2D AI Desktop Companion** berbasis **Tauri v2**, **Rust**, **React 18**, **TypeScript**, **PIXI.js v7**, **Live2D Cubism 4/5/6 Core**, dan fondasi integrasi **Ollama**.

[![License: MIT](https://img.shields.io/badge/License-MIT-f472b6.svg)](LICENSE)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24c8db.svg)](https://v2.tauri.app/)
[![React 18](https://img.shields.io/badge/React-18-61dafb.svg)](https://react.dev/)
[![PIXI.js v7](https://img.shields.io/badge/PIXI.js-v7.4.3-e91e63.svg)](https://pixijs.com/)
[![Platform](https://img.shields.io/badge/Platform-Linux%20(Wayland%2FX11)%20%7C%20Windows%20%7C%20macOS-6366f1.svg)](#3-dukungan-platform--panduan-linux-wayland--hyprland)

*Created by **[Deryana](https://github.com/deriana)** ([Hugging Face](https://huggingface.co/deryana) • [Model LoRA: `deryana/ruriru-qwen2.5-3b-lora`](https://huggingface.co/deryana/ruriru-qwen2.5-3b-lora)) — Free to use, modify, fork, and contribute under the MIT License.*

</div>

---

## Tentang Proyek

**Ruriru Companion** adalah aplikasi *desktop companion* open-source ringan yang menampilkan karakter **Live2D Cubism** secara transparan mengambang di atas desktop kamu, dilengkapi dengan **Control Center (Dashboard)** terpisah, pelacakan mata & kepala (*eye/head tracking*), animasi idle & ekspresi, System Tray, serta arsitektur siap pakai untuk obrolan AI lokal via **Ollama**.

Repositori ini menggunakan struktur **pnpm monorepo** dengan dua aplikasi yang berbagi satu direktori aset publik (`apps/live2d-ai-companion/public/`):

1. **`apps/live2d-ai-companion`** — Aplikasi desktop utama **Ruriru Companion** (Tauri v2 + Rust + React 18 + PIXI.js v7 + Dual-Window Pet Overlay & Control Center).
2. **`apps/live2d-prototype`** — *Quick Live2D Web Renderer Prototype* (Vite + React 18 + PIXI.js v7) untuk memverifikasi rendering model Live2D, tracking mata, ekspresi, dan parameter langsung di browser.

---

## 1. Fitur Utama

- **Dual-Window Architecture**:
  - **Ruriru Companion — Pet Overlay** (`260×450`, transparan penuh, tanpa border/shadow, always-on-top, *resizable* mengikuti skala karakter).
  - **Ruriru Companion — Control Center** (`960×640`, panel manajemen karakter, skala, sensitivitas tracking, ekspresi, pengaturan, dan mock UI AI/Voice).
- **Safe Close & Reopen Protection**:
  - Menutup Pet Overlay atau Control Center tidak akan mematikan aplikasi; window cukup disembunyikan dan dapat dimunculkan kembali kapan saja lewat checkbox **Tampilkan karakter** / tombol **Munculkan Pet** di Dashboard, maupun lewat **System Tray**.
  - Jika window pet terhapus secara tak terduga, backend Rust (`ensure_pet_window`) otomatis membuat ulang window dari konfigurasi Tauri.
- **Natural Live2D Motion (`beforeModelUpdate` Pipeline)**:
  - Smooth global eye & head tracking berbasis exponential damping (termasuk fallback **Hyprland IPC Unix Socket** untuk Linux Wayland).
  - Idle motion (`Scene1.motion3.json`), natural blinking (`EyeBlink`), breathing (`ParamBreath`), physics, dan tap reactions (`TapBody` + ekspresi).
  - Built-in **Cubism Core 6.x Compatibility Adapter** (`ensureCubismCoreCompatibility()`) agar model Cubism 4/5 tetap ter-render mulus pada `CubismSdkForWeb-5-r.5+`.
- **Click-Through Aman & Anti-Zoom**:
  - Mode Click-Through penuh dapat diaktifkan dan dibuka kembali kapan saja lewat **System Tray → Toggle Click-Through**.
  - WebView zoom (`Ctrl + Scroll`, `Ctrl + +/-/0`) dinonaktifkan agar layout karakter tidak terganggu.
- **AI Chat Service Ready (Ollama)**:
  - Service streaming NDJSON ke `http://localhost:11434/api/chat` (`qwen2.5:3b`) dengan `AbortController`, fallback offline, dan `SpeechMouthSimulator` (`ParamMouthOpenY`) siap diaktifkan.

---

## 2. Struktur Monorepo & Tech Stack

```text
dekstop-pet-ai/
├── LICENSE                                       # Lisensi MIT — Copyright (c) 2026 Deryana
├── NOTICE                                        # Catatan hak cipta, atribusi, dan aset pihak ketiga
├── README.md
├── assets/
│   └── ruriru-icon.png                           # Ikon resmi Ruriru Companion (512x512 RGBA)
├── package.json                                  # Root workspace scripts
├── pnpm-workspace.yaml                           # pnpm workspace config (apps/*)
└── apps/
    ├── live2d-prototype/                         # Quick web renderer prototype
    └── live2d-ai-companion/                      # Aplikasi utama Ruriru Companion (Tauri v2)
        ├── public/
        │   ├── cubism/
        │   │   ├── README.md
        │   │   └── live2dcubismcore.min.js       # (Manual — Live2D Official SDK, di-ignore Git)
        │   ├── icons/
        │   │   └── ruriru-icon.png
        │   └── models/
        │       ├── huohuo/                       # Manifest model aktif (binari .moc3/.8192 di-ignore Git)
        │       └── character/                    # Manifest model cadangan
        ├── src/
        │   ├── components/                       # Live2DCanvas, DashboardApp, SpeechBubble, dll.
        │   ├── hooks/                            # useLive2D, useWindowInteraction, useChat
        │   ├── services/                         # live2d.ts (PIXI v7 + Cubism adapter), ollama.ts
        │   ├── types/
        │   ├── utils/
        │   ├── App.tsx
        │   ├── main.tsx
        │   └── index.css
        └── src-tauri/
            ├── capabilities/default.json
            ├── icons/                            # Ruriru Companion icons (32x32, 128x128, .ico)
            ├── src/
            │   ├── lib.rs                        # Commands, Tray, Hyprland IPC, GTK passthrough
            │   └── main.rs
            ├── Cargo.toml
            └── tauri.conf.json
```

| Package / Komponen | Versi | Keterangan |
| --- | --- | --- |
| `tauri` / `@tauri-apps/cli` | `2.13.0` | Tauri v2 murni dengan System Tray dan transparansi lintas OS. |
| `pixi.js` | `7.4.3` | Renderer WebGL alpha transparan yang stabil. |
| `pixi-live2d-display-lipsyncpatch` | `0.5.0-ls-8` | Integrasi Cubism 4/5 dengan dukungan PIXI v7 & lip-sync. |
| `react` / `react-dom` | `18.3.1` | Frontend UI untuk Pet Overlay & Control Center. |
| `typescript` | `5.7.2` | Strict mode (`strict: true`). |
| `vite` | `6.0.7` | Dev server cepat & bundler ESM. |

---

## 3. Dukungan Platform & Panduan Linux (Wayland / Hyprland)

| Fitur | Linux (Wayland / Hyprland) | Windows 10/11 | macOS |
| --- | --- | --- | --- |
| **Window Transparan** | Didukung penuh (`transparent: true`, `no_blur`, `no_shadow`, `border_size = 0`). | Didukung penuh (WebView2 alpha). | Didukung penuh (`macOSPrivateApi: true`). |
| **Global Eye Tracking** | Didukung via **Hyprland IPC Socket** (`.socket.sock`). | Native OS cursor polling. | Native OS cursor polling. |
| **Click-Through & Reopen** | Tray **Tampilkan / Sembunyikan Pet** (click-through ke window Wayland lain tidak didukung oleh `xdg_toplevel` di Hyprland). | Win32 `WS_EX_TRANSPARENT` + Tray/Dashboard. | `NSWindow.ignoresMouseEvents` + Tray/Dashboard. |

### Rekomendasi Konfigurasi Hyprland

Agar **Ruriru Companion** tampil rapi di Hyprland (floating, tanpa border/shadow, pinned, dan tidak mencuri fokus dropdown browser saat kursor melintas):

**Window Rules** (contoh format Lua di `~/.config/hypr/custom/rules.lua`, atau padanan `windowrulev2` di `hyprland.conf`):

```lua
-- Ruriru Companion (Tauri v2) Wayland/Hyprland rules
hl.window_rule({match = {class = "^([Ll]ive2d-ai-companion)$", title = "^(Ruriru Companion — Pet Overlay)$"}, float = true})
hl.window_rule({match = {class = "^([Ll]ive2d-ai-companion)$", title = "^(Ruriru Companion — Pet Overlay)$"}, pin = true})
hl.window_rule({match = {class = "^([Ll]ive2d-ai-companion)$", title = "^(Ruriru Companion — Pet Overlay)$"}, no_blur = true})
hl.window_rule({match = {class = "^([Ll]ive2d-ai-companion)$", title = "^(Ruriru Companion — Pet Overlay)$"}, no_shadow = true})
hl.window_rule({match = {class = "^([Ll]ive2d-ai-companion)$", title = "^(Ruriru Companion — Pet Overlay)$"}, border_size = 0})
hl.window_rule({match = {class = "^([Ll]ive2d-ai-companion)$", title = "^(Ruriru Companion — Pet Overlay)$"}, no_follow_mouse = true})
hl.window_rule({match = {class = "^([Ll]ive2d-ai-companion)$", title = "^(Ruriru Companion — Pet Overlay)$"}, size = {265, 485}})

hl.window_rule({match = {class = "^([Ll]ive2d-ai-companion)$", title = "^(Ruriru Companion — Control Center)$"}, float = true})
hl.window_rule({match = {class = "^([Ll]ive2d-ai-companion)$", title = "^(Ruriru Companion — Control Center)$"}, size = {960, 640}})
hl.window_rule({match = {class = "^([Ll]ive2d-ai-companion)$", title = "^(Ruriru Companion — Control Center)$"}, center = true})
```

> Rule `no_follow_mouse = true` pada window pet menjaga perilaku `follow_mouse = 1` tetap normal untuk terminal/window lain, sambil mencegah kursor yang melintas di atas pet mencuri fokus atau menutup dropdown browser.

> [!NOTE]
> **Keterbatasan Click-Through di Hyprland (Wayland):** Pet overlay berjalan di Wayland native (regex `[Ll]` tetap kompatibel jika dijalankan dengan `GDK_BACKEND=x11`), dengan drag kiri langsung (tanpa `Super`) dan skala dinamis via Hyprland IPC. Meskipun `wl_surface.set_input_region(0, 0, 1, 1)` terkirim setiap frame, Hyprland tetap menahan klik pada floating `xdg_toplevel` window sehingga area transparan pet **tidak bisa tembus** ke jendela Wayland native di bawahnya (seperti `foot` atau Firefox) — untuk bisa tembus diperlukan protokol `wlr-layer-shell` (`gtk-layer-shell`), bukan window Tauri standar. Saat butuh berinteraksi dengan jendela di belakang pet, gunakan **System Tray → Tampilkan / Sembunyikan Pet**.

---

## 4. Panduan Instalasi & Menjalankan

### Prerequisites

- **Node.js** v20+ & **pnpm** (`npm install -g pnpm`)
- **Rust** stable toolchain (`rustup`, `cargo`, `rustc`)
- **Tauri v2 System Dependencies**:
  - **Arch / CachyOS**: `webkit2gtk-4.1`, `gtk3`, `libayatana-appindicator`, `librsvg`, `patchelf`
  - **Debian / Ubuntu**: `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`
  - **Windows**: Visual Studio C++ Build Tools & WebView2 Runtime
  - **macOS**: Xcode Command Line Tools
- *(Opsional untuk AI Chat)* **Ollama** — https://ollama.com

### Langkah 1: Clone & Install Dependency

```bash
git clone https://github.com/deriana/dekstop-pet-ai.git
cd dekstop-pet-ai
pnpm install
```

### Langkah 2: Pasang Live2D Cubism Core (Manual sesuai Lisensi Live2D)

File `live2dcubismcore.min.js` **tidak disertakan** di repositori demi mematuhi lisensi resmi Live2D Inc.

1. Unduh **Live2D Cubism SDK for Web** resmi dari: https://www.live2d.com/en/sdk/download/web/
2. Salin `Core/live2dcubismcore.min.js` ke:
   ```text
   apps/live2d-ai-companion/public/cubism/live2dcubismcore.min.js
   ```

### Langkah 3: Pasang Aset Binary Model Live2D

File `.moc3` dan tekstur `4096`/`8192` berukuran besar dan di-ignore oleh Git. Tempatkan aset binary model milikmu ke folder model aktif (default: `apps/live2d-ai-companion/public/models/huohuo/`), lalu pastikan `MODEL_URL` di `apps/live2d-ai-companion/src/utils/constants.ts` menunjuk ke file `.model3.json` yang sesuai.

### Langkah 4: Jalankan Aplikasi

```bash
# Mode Desktop Pet (Tauri v2 — Pet Overlay + Control Center)
pnpm dev:tauri

# Mode Prototype Cepat di Browser (http://localhost:5173)
pnpm dev:proto

# Typecheck seluruh workspace
pnpm typecheck

# Production Build
pnpm build:tauri
```

### Langkah 5: Setup Ollama (Opsional)

```bash
ollama pull qwen2.5:3b
OLLAMA_ORIGINS=http://tauri.localhost,tauri://localhost,http://localhost:1420 ollama serve
```

---

## 5. Keamanan Tauri v2

- **Minimal Capabilities** (`apps/live2d-ai-companion/src-tauri/capabilities/default.json`): hanya membuka permission window yang diperlukan untuk `main` dan `dashboard`.
- **CSP Ketat** (`tauri.conf.json`): membatasi `connect-src` hanya ke localhost/Ollama lokal dan mengizinkan `'unsafe-eval'` semata untuk runtime WASM Cubism Core.

---

## 6. Troubleshooting Singkat

| Masalah | Solusi |
| --- | --- |
| **Live2D Cubism Core not found** | Salin `live2dcubismcore.min.js` dari Live2D SDK resmi ke `apps/live2d-ai-companion/public/cubism/`. |
| **Model3 JSON failed to load** | Pastikan file `.moc3` dan folder tekstur cocok dengan path di `.model3.json`. |
| **Pet tidak sengaja tertutup** | Buka **Control Center** lalu klik tombol **Munculkan Pet** / centang **Tampilkan karakter**, atau gunakan menu **System Tray**. |
| **Dropdown tampak putih di Linux dark mode** | Sudah ditangani di `index.css` via `appearance: none` dan `color-scheme: dark`. |
| **Skala karakter terkunci di Wayland** | Pastikan `"resizable": true` aktif pada window `main` di `tauri.conf.json` (sudah aktif). |
| **Pet tidak floating di Hyprland** | Pastikan window rule memakai `class = "^([Ll]ive2d-ai-companion)$"` lalu jalankan `hyprctl reload`. |
| **Klik di area transparan pet tidak tembus ke browser/terminal (Hyprland)** | Keterbatasan floating `xdg_toplevel` di Hyprland terhadap window Wayland native. Sembunyikan pet sementara lewat **System Tray → Tampilkan / Sembunyikan Pet**. |

---

## 7. Kontribusi (Open Source)

Kontribusi sangat terbuka! Kamu bebas untuk:
- **Fork** repositori ini dan mengembangkan fitur baru.
- Membuat **Issue** untuk laporan bug atau saran fitur.
- Mengajukan **Pull Request** dengan perubahan yang rapi dan lolos `pnpm typecheck` serta `cargo check`.

---

## 8. Lisensi & Hak Cipta (License & Attribution)

Proyek **Ruriru Companion** dirilis sebagai perangkat lunak **Open Source** di bawah **[MIT License](LICENSE)**.

```text
Copyright (c) 2026 Deryana (https://github.com/deriana)
```

- **Feel free to use, modify, fork, and distribute** kode sumber ini untuk kebutuhan pribadi maupun proyek lain.
- **Hak Cipta & Atribusi**: Sesuai ketentuan MIT License dan file [`NOTICE`](NOTICE), pemberitahuan hak cipta asli (`Copyright (c) 2026 Deryana`) beserta teks lisensi wajib tetap dipertahankan pada setiap salinan atau turunan kode. Harap tidak menimpa atau mengklaim ulang kepemilikan karya asli.
- **Aset Pihak Ketiga**: Runtime **Live2D Cubism SDK for Web** adalah hak milik Live2D Inc., dan aset model karakter Live2D (`.moc3`/tekstur) tetap tunduk pada hak cipta masing-masing kreator modelnya.
