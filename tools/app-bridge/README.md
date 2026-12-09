# App Bridge (`tools/app-bridge`)

Pipeline lintas-platform (**Windows, Linux, macOS**) tanpa dependency npm tambahan untuk memindai aplikasi terpasang dan membuka/menutup **hanya** aplikasi yang diizinkan user (MCP-style allowlist).

## Cara Kerja per OS

- **Linux**: Membaca file `.desktop` di `/usr/share/applications`, `~/.local/share/applications`, dan Flatpak exports (`scan`), membuka via `gtk-launch` / spawn, menutup via `pkill -TERM` (`close`) atau `pkill -KILL` (`force-close`).
- **Windows (10/11)**: Membaca `Get-StartApps` via PowerShell (`scan`), membuka via `Start-Process shell:AppsFolder\<AppID>`, menutup via `CloseMainWindow()` (`close`) atau `taskkill /F` (`force-close`).
- **macOS**: Membaca `/Applications/*.app` & `~/Applications/*.app` (`scan`), membuka via `open -a`, menutup via `osascript quit` (`close`) atau `killall -9` (`force-close`).

## Pemakaian

```bash
# 1. Scan aplikasi terpasang
node tools/app-bridge/app-bridge.mjs scan

# 2. Buka / tutup aplikasi dari file allowlist JSON
node tools/app-bridge/app-bridge.mjs open spotify --allowlist /path/to/allowed-apps.json
node tools/app-bridge/app-bridge.mjs close spotify --allowlist /path/to/allowed-apps.json
```

Lihat [RULES.md](./RULES.md) untuk kontrak aturan aman.
