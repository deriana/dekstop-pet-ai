# Ruriru App Bridge — Safe Command Rules

Kontrak ini memastikan AI **tidak pernah menjalankan `exec` bebas**, melainkan hanya boleh membuka/menutup aplikasi yang sudah dicentang user di allowlist (mirip MCP tool registry).

## 1. Perintah yang Diizinkan

| Command | Efek | Syarat |
| --- | --- | --- |
| `scan` | Memindai aplikasi terpasang di OS | Read-only |
| `open <appId>` | Membuka aplikasi | `appId` ada di allowlist & `allowOpen: true` |
| `close <appId>` | Menutup aplikasi secara halus (*graceful*) | `appId` ada di allowlist & `allowClose: true` |
| `force-close <appId>` | Menutup paksa (*End Task* / `SIGKILL`) | `appId` ada di allowlist & `allowClose: true`, hanya jika user minta paksa |

## 2. Aturan untuk AI / Companion

1. **Jangan jalankan `open`/`close`/`force-close`** kecuali user meminta secara eksplisit.
2. **Jangan pernah mengarang `exec` atau path binary sendiri** — selalu gunakan `id` dari daftar aplikasi yang diizinkan user.
3. **Prioritaskan `close` (graceful)** sebelum `force-close`. Gunakan `force-close` hanya jika aplikasi hang dan user meminta tutup paksa.
4. Jika output `app_not_in_allowlist` atau `close_not_allowed`, beri tahu user bahwa aplikasi tersebut belum diizinkan di Dashboard Settings.
