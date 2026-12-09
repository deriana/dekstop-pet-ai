# Ruriru File Bridge — Safe Command Rules

Kontrak ini memastikan AI **tidak pernah mengakses filesystem OS secara bebas**, melainkan hanya boleh beroperasi di dalam **Folder Sandbox** yang dipilih user lewat alias `rootId`.

## 1. Perintah yang Diizinkan

| Command | Efek | Syarat |
| --- | --- | --- |
| `list <rootId> [relPath]` | Melihat isi folder | `fsReadEnabled` ON & `rootId` ada di allowlist |
| `read <rootId> <relPath>` | Membaca file teks (maks 128 KB) | `fsReadEnabled` ON & `rootId` ada di allowlist |
| `open <rootId> <relPath>` | Membuka file/folder dengan aplikasi default OS | `fsReadEnabled` ON & `rootId` ada di allowlist |
| `mkdir <rootId> <relPath>` | Membuat folder baru | `fsWriteEnabled` ON & `allowWrite: true` pada folder |
| `write <rootId> <relPath>` | Menulis/mengedit file teks | `fsWriteEnabled` ON & `allowWrite: true` pada folder |
| `rename <rootId> <relPath> <newName>` | Mengganti nama file/folder (`overwrite: false`) | `fsWriteEnabled` ON & `allowWrite: true` pada folder |
| `trash <rootId> <relPath>` | Memindahkan ke Trash / Recycle Bin OS (bukan hapus permanen) | `fsDeleteEnabled` ON, `allowDelete: true`, & konfirmasi user |

## 2. Aturan untuk AI / Companion

1. **Jangan pernah mengarang path absolut OS** (`C:\...`, `/home/...`). Selalu gunakan `rootId` + path relatif.
2. **Jangan gunakan `rename` untuk mengubah format media** (mis. `.jpg` → `.png`); `rename` hanya untuk nama/ekstensi teks.
3. **Untuk `trash` (hapus)**, wajib minta konfirmasi eksplisit user terlebih dahulu.
4. Semua akses di luar folder izin (`../`, symlink keluar sandbox, `.ssh`, `.env`, `ruriru.db`) otomatis ditolak.
