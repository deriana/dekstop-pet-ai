# Ruriru Lookup Bridge — Safe Search & Cache Rules

Kontrak ini memastikan AI **tidak browsing web bebas** dan **tidak mengarang fakta** saat metadata anime/game/lagu tidak jelas.

## 1. Perintah yang Diizinkan

| Command | Efek | Hit Internet? |
| --- | --- | --- |
| `normalize "<raw>" [category]` | Membersihkan judul kotor menjadi keyword pencarian | Tidak (100% offline) |
| `lookup <category> "<raw>" --sources <list>` | Mengambil ringkasan dari cache lokal, atau sumber yang diizinkan | Hanya jika belum ada di cache (TTL 30 hari) |

## 2. Aturan Anti-Spam & Anti-Halusinasi

1. **Selalu cek cache lokal dulu** (`TTL 30 hari` untuk hasil ketemu, `24 jam` untuk hasil kosong agar tidak mengulang query yang gagal).
2. **Jangan pernah mengakses sumber di luar allowance user** (`--sources`).
3. **Jika `lookupCacheOnly` aktif**, dilarang hit internet (`--cache-only`).
4. **Jika `found: false` atau plugin OFF**, AI tidak boleh mengarang sinopsis/genre—cukup komentar dari konteks seadanya atau akui belum tahu.
