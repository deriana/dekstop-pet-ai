# Clipboard Bridge (`tools/clipboard-bridge`)

Pipeline lintas-platform (**Windows, Linux, macOS**) tanpa dependency npm tambahan untuk membaca teks clipboard secara **on-demand** dengan sensor otomatis token/private key.

## Cara Kerja per OS
- **Linux**: `wl-paste` (Wayland), fallback `xclip` / `xsel` (X11).
- **Windows**: PowerShell `Get-Clipboard -Raw`.
- **macOS**: `pbpaste`.

## Pemakaian

```bash
node tools/clipboard-bridge/clipboard-bridge.mjs read
```
