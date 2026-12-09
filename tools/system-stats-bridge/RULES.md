# Ruriru System Stats Bridge — Read-Only Rules

Kontrak ini 100% **read-only** (hanya membaca CPU, RAM, dan baterai tanpa mengubah pengaturan sistem apa pun).

## 1. Perintah yang Diizinkan

| Command | Efek | Syarat |
| --- | --- | --- |
| `stats` / `status` | Membaca `cpuCores`, `cpuLoad1m`, `ramTotalMb`, `ramUsedMb`, `ramPercent`, `batteryPercent`, `batteryCharging` | `systemStatsBridgeEnabled: true` |

## 2. Aturan untuk AI / Companion

1. Jika `batteryPercent` bernilai `null` (mis. PC desktop tanpa baterai), jangan menyebut status baterai.
2. Peringatan baterai lemah (`< 20%` & tidak sedang charging) hanya boleh dikirim jika `systemStatsLowBatteryWarn: true` dengan cooldown.
