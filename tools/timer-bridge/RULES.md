# Ruriru Timer Bridge — Safe Command Rules

Plugin internal (tanpa script eksternal; membaca & memodifikasi timer/pengingat di `ruriru.db` SQLite lewat `src/utils/timerBridge.ts`).

## 1. Perintah yang Diizinkan

| Action | Efek | Syarat |
| --- | --- | --- |
| `list` | Melihat daftar timer aktif (istirahat, minum, custom) | `timerBridgeEnabled: true` |
| `add` | Menambah custom timer baru (`1..720` menit, maks 20 item) | `timerBridgeEnabled: true` & `timerBridgeAllowModify: true` |
| `toggle` | Mengaktifkan / menonaktifkan timer (`rest`, `water`, atau `custom_*`) | `timerBridgeEnabled: true` & `timerBridgeAllowModify: true` |
| `remove` | Menghapus custom timer (`custom_*`) | `timerBridgeEnabled: true` & `timerBridgeAllowModify: true` |

## 2. Aturan untuk AI / Companion

1. **Jangan jalankan `add`/`toggle`/`remove`** kecuali user meminta secara eksplisit (mis. *"ingatkan aku 25 menit lagi"*).
2. **Timer bawaan (`rest`, `water`) tidak bisa dihapus**, hanya bisa di-toggle ON/OFF.
3. Jika `permission_denied` atau `modify_not_allowed`, beri tahu user untuk mengaktifkannya di Dashboard Settings → Timer Bridge.
