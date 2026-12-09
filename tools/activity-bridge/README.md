# Activity Bridge (`tools/activity-bridge`)

Pipeline lintas-platform (**Windows, Linux, macOS**) tanpa dependency npm tambahan untuk membaca jendela aktif (*Active Window*) dan waktu idle dengan **Privacy Blacklist** & sensor jendela tersembunyi (*hidden*).

## Cara Kerja per OS

- **Linux**: `hyprctl activewindow -j` (Wayland/Hyprland) dengan fallback `xdotool` (X11), plus `xprintidle` untuk idle time.
- **Windows (10/11)**: PowerShell + Win32 `GetForegroundWindow` / `GetWindowText` + `GetLastInputInfo`.
- **macOS**: `osascript` (System Events frontmost app/window) + `ioreg` `HIDIdleTime`.

## Pemakaian

```bash
node tools/activity-bridge/activity-bridge.mjs active --blacklist "bank,whatsapp"
node tools/activity-bridge/activity-bridge.mjs idle
```
