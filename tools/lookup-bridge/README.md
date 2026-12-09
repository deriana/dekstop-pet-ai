# Lookup Bridge (`tools/lookup-bridge`)

Pipeline lintas-platform (**Windows, Linux, macOS**) tanpa dependency npm tambahan untuk:
1. Membersihkan metadata kotor (`[SubsPlease] Angel Beats! - 03 (1080p).mkv - mpv` → `Angel Beats!`) secara **offline**.
2. Mencari ringkasan fakta dari sumber yang diizinkan user (`jikan` / `anilist` / `steam` / `musicbrainz` / `wikipedia`) dengan **cache lokal 30 hari** agar sangat jarang hit internet.

## Pemakaian

```bash
# Offline normalizer
node tools/lookup-bridge/lookup-bridge.mjs normalize "[SubsPlease] Angel Beats! - 03 (1080p).mkv - mpv" anime

# Lookup dengan cache & sumber yang diizinkan
node tools/lookup-bridge/lookup-bridge.mjs lookup anime "[SubsPlease] Angel Beats! - 03 (1080p).mkv" --sources jikan

# Mode hemat (hanya baca cache, 0 hit internet)
node tools/lookup-bridge/lookup-bridge.mjs lookup anime "Angel Beats!" --cache-only
```
