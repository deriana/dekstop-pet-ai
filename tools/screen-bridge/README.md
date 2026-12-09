# Screen Bridge (`tools/screen-bridge`)

Pipeline lintas-platform (**Windows, Linux, macOS**) tanpa dependency npm tambahan untuk mengambil screenshot **on-demand** bagi Vision LLM dengan Privacy Blacklist check sebelum capture.

## Cara Kerja per OS
- **Linux**: `grim` (Wayland/Hyprland), fallback `scrot` (X11).
- **Windows**: PowerShell `.NET Graphics.CopyFromScreen` (langsung di memori).
- **macOS**: `screencapture -x -t jpg` *(memerlukan izin Screen Recording macOS)*.

## Pemakaian

```bash
node tools/screen-bridge/screen-bridge.mjs capture --blacklist "bank,whatsapp"
```
