# File Bridge (`tools/fs-bridge`)

Pipeline lintas-platform (**Windows, Linux, macOS**) tanpa dependency npm tambahan untuk operasi dasar file/folder (`list`, `read`, `open`, `mkdir`, `write`, `rename`, `trash`) di dalam folder sandbox yang diizinkan user.

## Fitur Keamanan
- **Root Alias + Path Jail**: AI hanya menyebut `rootId` + path relatif; `realpathSync` memastikan path tidak bisa keluar dari folder izin (`../` atau symlink escape ditolak).
- **Safe Delete**: Tidak ada `rm` permanen; `trash` memindahkan file ke Trash / Recycle Bin OS (`gio trash` / `trash-put` di Linux, Recycle Bin di Windows, Finder Trash di macOS).
- **Filter OS Junk & File Sensitif**: Mengabaikan `desktop.ini`, `Thumbs.db`, `.DS_Store`, dan memblokir `.ssh`, `.env`, `ruriru.db`.

## Pemakaian

```bash
node tools/fs-bridge/fs-bridge.mjs list workspace --allowlist /path/to/allowed-folders.json
node tools/fs-bridge/fs-bridge.mjs read workspace notes.txt --allowlist /path/to/allowed-folders.json
node tools/fs-bridge/fs-bridge.mjs rename workspace notes.txt catatan.md --allowlist /path/to/allowed-folders.json
node tools/fs-bridge/fs-bridge.mjs trash workspace catatan.md --allowlist /path/to/allowed-folders.json
```

Lihat [RULES.md](./RULES.md) untuk kontrak aturan aman.
