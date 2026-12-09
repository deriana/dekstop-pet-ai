# Ruriru Clipboard Bridge — Safe On-Demand Rules

Kontrak ini memastikan AI **hanya membaca clipboard saat user meminta**, dengan sensor otomatis untuk API key, token, atau private key.

## 1. Perintah yang Diizinkan

| Command | Efek | Syarat |
| --- | --- | --- |
| `read` | Membaca teks clipboard (maks 16.000 karakter) | `clipboardBridgeEnabled: true` & user meminta langsung |

## 2. Aturan Privasi Wajib

1. **On-Demand Only**: Dilarang melakukan polling clipboard di background.
2. **Secret Redaction**: Jika isi clipboard terdeteksi sebagai private key, API key (`sk-...`, `ghp_...`, `AIza...`, `AKIA...`), atau JWT/Bearer token, output otomatis disensor (`redacted: true`, `text: ""`).
3. Jika `clipboardBridgeEnabled: false`, tolak dengan `permission_denied`.
