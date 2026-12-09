# Ruriru Note Bridge — Safe Internal SQLite Rules

Plugin internal tanpa app eksternal; menyimpan catatan cepat ke tabel `notes` di `ruriru.db` (`src-tauri/src/db.rs`) lewat `src/utils/noteBridge.ts`.

## 1. Perintah yang Diizinkan

| Action | Efek | Syarat |
| --- | --- | --- |
| `list` | Membaca daftar catatan terbaru (maks 100) | `noteBridgeEnabled: true` |
| `add` | Menyimpan catatan baru (`title`, `content`) | `noteBridgeEnabled: true` |
| `delete` | Menghapus catatan berdasarkan `id` | `noteBridgeEnabled: true` & `noteBridgeAllowDelete: true` |

## 2. Aturan untuk AI / Companion

1. **Jangan membuat atau menghapus catatan** tanpa permintaan eksplisit dari user.
2. Semua catatan terisolasi di `ruriru.db`, tidak menyentuh file eksternal di disk.
