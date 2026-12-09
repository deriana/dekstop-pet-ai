# Media Bridge (`tools/media-bridge`)

Pipeline sederhana lintas-platform (**Windows, Linux, macOS**) tanpa dependency npm tambahan untuk mendeteksi metadata lagu yang sedang diputar serta mengontrol playback (`play`, `pause`, `toggle`, `next`, `prev`).

## Cara Kerja per OS

- **Linux**: Menggunakan `playerctl` (MPRIS D-Bus) — otomatis mendukung Spotify, YouTube / YouTube Music di browser (Firefox/Chromium/Brave), VLC, `mpv` (`mpv-mpris`), dll.
- **Windows (10/11)**: Menggunakan PowerShell + WinRT `GlobalSystemMediaTransportControlsSessionManager` bawaan Windows (tanpa install software tambahan) — mendukung Spotify, browser (Chrome/Edge/Firefox), Apple Music, dll.
- **macOS**: Menggunakan `nowplaying-cli` jika terpasang (`brew install nowplaying-cli`), atau fallback otomatis ke AppleScript (`osascript`) untuk **Spotify** dan **Music.app**.

## Pemakaian

```bash
# Cek lagu yang sedang diputar (detect metadata)
node tools/media-bridge/media-bridge.mjs detect
# atau
node tools/media-bridge/media-bridge.mjs status

# Kontrol playback
node tools/media-bridge/media-bridge.mjs pause
node tools/media-bridge/media-bridge.mjs play
node tools/media-bridge/media-bridge.mjs toggle
node tools/media-bridge/media-bridge.mjs next
node tools/media-bridge/media-bridge.mjs prev

# Pantau perubahan lagu secara real-time (NDJSON stream)
node tools/media-bridge/media-bridge.mjs watch
```

## Contoh Output JSON

`detect` / `status`:
```json
{
  "ok": true,
  "state": "playing",
  "player": "spotify",
  "title": "Idol",
  "artist": "YOASOBI",
  "album": "THE BOOK 3",
  "url": "https://open.spotify.com/track/...",
  "artUrl": "https://i.scdn.co/image/...",
  "platform": "linux"
}
```

Perintah yang tidak ada di whitelist:
```json
{
  "ok": false,
  "error": "command_not_allowed",
  "allowed": ["status", "detect", "play", "pause", "toggle", "next", "prev", "watch"]
}
```

Lihat [RULES.md](./RULES.md) untuk kontrak aturan aman bila nanti dihubungkan ke AI Companion.
