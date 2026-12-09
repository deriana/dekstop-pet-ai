# Ruriru Screen Bridge — On-Demand Vision Rules

Kontrak ini memastikan screenshot layar **hanya diambil saat user meminta**, dan dibatalkan otomatis jika jendela aktif masuk Privacy Blacklist.

## 1. Perintah yang Diizinkan

| Command | Efek | Syarat |
| --- | --- | --- |
| `capture` | Mengambil 1 screenshot JPEG ephemeral (`base64`) lalu menghapus file temp | `screenBridgeEnabled: true` & user meminta |

## 2. Guardrail Privasi Wajib

1. **On-Demand Only**: Dilarang mengambil screenshot secara periodik di background tanpa izin eksplisit.
2. **Pre-Capture Blacklist**: Jika `screenBridgeRespectBlacklist: true`, cek jendela aktif dulu; jika cocok dengan Privacy Blacklist atau hidden, batalkan capture (`blocked: true`).
3. **Ephemeral**: File temporary selalu dihapus segera setelah dibaca ke memori.
