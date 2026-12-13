# TODO Audit Ekosistem Ruriru / Nekopara AI

Daftar tugas lengkap hasil audit (Fase 0 – Fase 6 untuk aplikasi desktop `dekstop-pet-ai`, serta Fase T untuk training & dataset `nekopara_dataset_builder`).

> Status `[x]` menandakan sudah dikerjakan pada sesi 2026-12-08.

---

## Fase 0 — Kritis (Integritas Data & Eksposur)

- [ ] **0.1** (Opsional / sesuai kebijakan pemilik) Ubah visibilitas dataset speech & chat-pairs di HF menjadi private, atau pastikan disclaimer/flag sesuai (`F-003`, `F-005`)
- [x] **0.2** Update card `nekopara-gpt-sovits/README.md` dengan disclaimer personal/non-commercial & catatan jujur (`F-004`, `F-009`, `F-035`) — *done di HF commit `5f5d26b`*
- [x] **0.3** Untrack `public/models/huohuo/` & `public/models/character/` dari Git dan tambah ke `.gitignore` (`F-002`) — *staged di git lokal; tinggal `git commit` & `git push` (atau bersihkan history jika perlu)*
- [x] **0.4** Perbaiki bug `apiKey` terhapus: simpan `db_save_state` dari state in-memory `next`, bukan baca ulang `localStorage` (`src/utils/storage.ts:860-879`) (`F-001`)
- [x] **0.5** Muat 200 pesan **terbaru** (bukan tertua) di `src-tauri/src/db.rs:215-216`; ekspor backup tanpa limit (`F-007`)
- [x] **0.6** Gate simpan state di `src/components/DashboardApp.tsx:679-685` dengan `dbHydrated` agar tidak menimpa SQLite saat mount (`F-023`)
- [x] **0.7** Cantumkan lisensi base model Qwen Research License di `nekopara-qwen2.5-3b/README.md` & `ruriru-qwen2.5-3b-lora/README.md` (`F-008`) — *done di HF*
- [ ] **0.8** Perbaiki `SyntaxError` di `notebooks/train_qwen25_colab.ipynb` cell 8 L29-30 & samakan `LORA_ALPHA` cell 2 L16 (`F-006`)
- [x] **0.9** Update `nekopara-chat-pairs/README.md` dengan status eksperimental & disclaimer (`F-005`) — *done di HF commit `3772201`*
- [ ] **0.10** Update `gpt-sovits/maple/training_meta.json` agar cocok dengan `e4_s1388.pth` (`F-035`)

---

## Fase 1 — Inti Chat (`dekstop-pet-ai`)

- [x] **1.1** Manage satu `reqwest::Client` per proses + `connect_timeout` (`src-tauri/src/ai.rs`, `src-tauri/src/lib.rs`) (`F-011`)
- [x] **1.2** Implementasi streaming lewat `tauri::ipc::Channel<ChatEvent>` untuk Ollama & OpenAI-compatible (`src-tauri/src/ai.rs:143-272`) (`F-010`)
- [x] **1.3** Tambah `ai_cancel(request_id)` (`src-tauri/src/ai.rs`, `src/services/ollama.ts`) (`F-011`)
- [x] **1.4** Teruskan `temperature`/`maxTokens` dari PersonaTab; kirim `num_ctx`, `keep_alive`, `think` eksplisit (`src-tauri/src/ai.rs:163-168`, `src/components/PersonaTab.tsx`) (`F-017`, `F-044`)
- [x] **1.5** Tambah `systemInstruction` di cabang Gemini; pindah API key ke header `x-goog-api-key`; gunakan `err.without_url()` (`src-tauri/src/ai.rs:202-219`, `:74-79`) (`F-012`, `F-013`)
- [x] **1.6** Buat chat controller tunggal (`src/services/chat.ts`); kirim history per karakter dari SQLite baik di overlay pet (`src/App.tsx`) maupun dashboard (`src/components/DashboardApp.tsx`) (`F-016`)
- [x] **1.7** Jangan simpan balasan error fallback ke tabel `chat_messages` (`src/App.tsx`, `src/components/DashboardApp.tsx`) (`F-016`)
- [x] **1.8** Gunakan enum `Provider` dengan ID stabil (`src-tauri/src/ai.rs`, `src/services/aiConnection.ts`)

---

## Fase 2 — Emosi & Prompt (`dekstop-pet-ai`)

- [ ] **2.1** Satukan kosakata emosi; hapus `CompanionMood`, alias emosi, cue vokal, dan tuning TTS spekulatif (`src/utils/emotions.ts`, `src/types/character.ts`, `src/utils/constants.ts`) (`F-018`, `F-067`)
- [ ] **2.2** Minta tag emosi di awal balasan dan parse dari token pertama (`src/utils/emotions.ts`, `src-tauri/src/ai.rs`) (`F-025`)
- [ ] **2.3** Tambah `emotionDefaults` per model (`src/utils/models.ts`) (`F-018`)
- [ ] **2.4** Buat template persona per bahasa + few-shot; hapus regex pembersih bahasa (`src/utils/storage.ts`, `src/services/ollama.ts`) (`F-025`)
- [ ] **2.5** Hapus ekspresi idle acak atau batasi ke daftar aman per model (`src/services/live2d.ts:707-719`) (`F-054`)
- [ ] **2.6** Kembalikan ekspresi yang dikunci user setelah speech bubble hilang (`src/App.tsx:149-153`)

---

## Fase 3 — Bersih-bersih & Jaring Pengaman

- [ ] **3.1** Hapus 5 file mati (`useChat.ts`, `ChatInput.tsx`, `SpeechBubble.tsx`, `SettingsPanel.tsx`, `FloatingToolbar.tsx`) (`F-019`)
- [ ] **3.2** Hapus tab Voice mock, kontrol wind/auto-hide palsu, tombol mic mati (`src/components/DashboardApp.tsx`, `src/App.tsx`) (`F-021`)
- [ ] **3.3** Hapus `apps/live2d-prototype/` (`F-065`)
- [ ] **3.4** Tambah unit test TypeScript (`vitest`) untuk `emotions`, `sanitize`, `save -> load` (`F-022`)
- [ ] **3.5** Tambah unit test Rust (`cargo test`) di `db.rs`, `ai.rs`, `models.rs` (`F-022`)
- [ ] **3.6** Setup ESLint + `react-hooks/exhaustive-deps` dan GitHub Actions CI (`.github/workflows/ci.yml`) (`F-022`)
- [ ] **3.7** Perbarui dokumentasi yang basi (14 butir di `README.md`, `docs/HANDOFF.md`, `docs/CODE_MAP.md`, `NOTICE`) (`F-056`)
- [ ] **3.8** Sederhanakan validator di `storage.ts` & ringkas `i18n.ts` (`F-057`)

---

## Fase 4 — Struktural (`dekstop-pet-ai`)

- [ ] **4.1** Tambah `db_patch_settings` + event `state-changed` di `src-tauri/src/db.rs` (`F-024`)
- [ ] **4.2** Buat `src/store.ts` (`useSyncExternalStore`) milik Rust; hapus mirror `localStorage` & kanal sinkronisasi lama (`F-024`)
- [ ] **4.3** Pindah penyimpanan API key ke OS keyring (`keyring` crate) via `secrets.rs`; key tidak keluar dari Rust (`F-015`)
- [ ] **4.4** Pindahkan tes koneksi provider ke Rust dan persempit CSP di `src-tauri/tauri.conf.json:49` (`F-050`)
- [ ] **4.5** Pecah god component `src/components/DashboardApp.tsx` (2.312 baris) ke `src/dashboard/*` + `React.lazy` (`F-020`)
- [ ] **4.6** Tambah migrasi skema `PRAGMA user_version`, restore DB atomik, dan ekspor `VACUUM INTO` (`src-tauri/src/db.rs`) (`F-053`, `F-014`, `F-052`)
- [ ] **4.7** Deduplikasi `mod hypr` + back-off idle; ganti autostart ke `tauri-plugin-autostart`; tambah batas ukuran impor zip (`F-048`, `F-049`, `F-051`)
- [ ] **4.8** Rapikan hal minor: perbaiki simpan posisi pet saat drag berakhir & command posisi Linux (`F-055`), gabung CSS palet duplikat (`F-066`), pangkas capability & dependency `gdk` (`F-068`, `F-070`), perbaiki komentar `gl.readPixels` & preview editor (`F-071`, `F-072`)

---

## Fase 5 — Memori (`dekstop-pet-ai`)

- [ ] **5.1** Isolasi window riwayat chat per karakter + indeks di SQLite (`src-tauri/src/db.rs`) (`F-047`)
- [ ] **5.2** Tambah tabel `memory_facts` + ekstraksi fakta asinkron + UI daftar/hapus (`src-tauri/src/memory.rs`) (`F-047`)
- [ ] **5.3** Tambah ringkasan percakapan bergulir (`src-tauri/src/memory.rs`) (`F-047`)

---

## Fase 6 — Suara (Opsional, Default Mati)

- [ ] **6.1** Buat klien `api_v2` GPT-SoVITS streaming + trait `VoiceProvider` (`src-tauri/src/voice.rs`) (`F-046`)
- [ ] **6.2** Buat antrean audio PCM + `LipSyncDriver` berbasis RMS; hapus simulator sinus (`src/services/audio.ts`, `src/utils/animation.ts`) (`F-046`)
- [ ] **6.3** Buat format `voices/<id>/manifest.json` + fallback emosi (`F-058`)
- [ ] **6.4** Ukur RTF dan latensi first-audio di hardware target (RX 6600 & CPU)

---

## Fase T — Training & Dataset (`nekopara_dataset_builder` & HF)

- [ ] **T.1** Buat harness evaluasi LLM (`eval/eval_llm.py`, `eval/sets/*.jsonl`) (`F-027`)
- [ ] **T.2** Jalankan baseline *prompt-only* pada Qwen2.5-3B, Qwen3-4B, Gemma 4 E2B, Gemma 4 E4B (ukur kualitas, tok/s, VRAM)
- [ ] **T.3** Gabung 6 `build_*_dataset.py` menjadi satu builder berparameter; ekspor `scene_id` & `scene_index` (`F-030`, `F-040`)
- [ ] **T.4** Pulihkan generator `dataset_data.js`, tandai `is_adult` per adegan, pisah `align_method`/`align_score`, satukan tag boolean PSB (`F-039`, `F-041`, `F-063`)
- [ ] **T.5** Bangun ulang dataset percakapan (`training/chatdata.py`) dengan validasi, manifest, & split per adegan untuk mengganti `chat-pairs` (`F-005`, `F-029`)
- [ ] **T.6** Buat notebook LLM baru (`train_llm.ipynb`): `train_on_responses_only`, eval tiap 50 step, resume, `training_meta.json`, & Modelfile (`F-027`, `F-061`)
- [ ] **T.7** Gabung 7 notebook GPT-SoVITS menjadi 1 notebook berparameter + `characters.yaml` + pin commit & `pip freeze` (`F-031`–`F-036`, `F-059`, `F-060`, `F-069`)
- [ ] **T.8** Buat skrip evaluasi TTS held-out (`eval/eval_tts.py`) dengan CER + speaker similarity terhadap klip tak terlihat (`F-037`)
- [ ] **T.8b** Latih ulang **Shigure** dengan ≤30 menit klip terkurasi (perbaiki WER Inggris); uji `ref.wav` lain untuk **Vanilla**; samakan klaim 44,1 kHz (`F-073`, `F-074`)
- [ ] **T.8c** Uji `ref.wav` lain & latih ulang **Chocola** dan **Azuki** jika identitas suara tetap meleset/lemah (`F-075`)
- [ ] **T.9** Wujudkan atau hapus `run_pipeline.py` & perbaiki `tests/` agar `pytest` / `unittest` jalan (`F-038`, `F-022`)
- [ ] **T.10** Latih LoRA gaya baru (hanya jika hasil T.2 membuktikan *prompt-only* masih kurang)
