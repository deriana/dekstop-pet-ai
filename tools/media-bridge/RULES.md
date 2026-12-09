# Ruriru Media Bridge — Safe Command Rules

Kontrak ini dipakai supaya AI / sistem luar **tidak pernah mengakses shell secara bebas**, melainkan hanya memanggil satu perintah dari daftar whitelist berikut lewat `tools/media-bridge/media-bridge.mjs`.

## 1. Perintah yang Diizinkan (Allowlist)

| Command | Efek | Aman tanpa izin user? |
| --- | --- | --- |
| `status` (atau `detect`) | Membaca metadata lagu (`state`, `player`, `title`, `artist`, `album`, `url`, `artUrl`) | Ya (read-only) |
| `play` | Melanjutkan pemutaran | Tidak (harus diminta user) |
| `pause` | Menjeda pemutaran | Tidak (harus diminta user) |
| `toggle` | Toggle play / pause | Tidak (harus diminta user) |
| `next` | Pindah ke lagu berikutnya | Tidak (harus diminta user) |
| `prev` | Kembali ke lagu sebelumnya | Tidak (harus diminta user) |

> Perintah di luar daftar ini otomatis ditolak dengan `{"ok":false,"error":"command_not_allowed"}`.

## 2. Aturan untuk AI / Companion

1. **Jangan jalankan perintah kontrol (`play`, `pause`, `toggle`, `next`, `prev`)** kecuali user meminta secara eksplisit.
2. **Untuk sekadar tahu lagu apa yang sedang didengarkan**, cukup baca `status` (atau output stream `watch`).
3. **Jika `state` bernilai `"none"` atau `ok: false` (`no_active_player`)**, beri tahu user bahwa tidak ada pemutar musik yang aktif.
4. **Jangan pernah merangkai perintah shell** (dilarang pakai `&&`, `;`, `|`, atau argumen tambahan). Selalu panggil sebagai argumen tunggal: `node media-bridge.mjs <command>`.
