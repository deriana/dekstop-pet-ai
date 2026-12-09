# Ruriru Activity Bridge — Safe Privacy Rules

Kontrak ini memastikan AI **hanya mengetahui jendela yang sedang fokus secara garis besar**, dengan sensor otomatis untuk jendela privat, tersembunyi (*hidden*), atau masuk Privacy Blacklist.

## 1. Perintah yang Diizinkan

| Command | Efek |
| --- | --- |
| `active` / `status` | Membaca `app`, `title`, `fullscreen`, `category`, `idleMs` (otomatis disensor jika masuk blacklist / hidden) |
| `idle` | Membaca lama waktu idle user (`idleMs`) |

## 2. Guardrail Privasi Wajib

1. **Built-in Redaction (Selalu Aktif)**: password manager (`Bitwarden`, `1Password`, `KeePass`, dll.), mode `Incognito`/`InPrivate`/`Private Browsing`, lockscreen (`hyprlock`/`swaylock`), dan jendela berstatus `hidden` otomatis disensor (`blocked: true`, `app: ""`, `title: ""`).
2. **User Blacklist**: kata kunci tambahan yang diatur user di Dashboard Settings ikut menyensor jendela yang cocok.
3. **Jika `blocked: true`**, AI tidak boleh menebak atau bertanya tentang isi jendela tersebut.
4. **Jika `fullscreen: true`**, tunda celetukan proaktif (tunggu jeda / pause / idle).
