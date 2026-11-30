import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import type { PetOverlaySettings } from "../App";
import type { TargetFpsOption } from "../utils/storage";

interface SettingsTabProps {
  title: string;
  sqliteStatusLabel: string;
  settings: PetOverlaySettings;
  petVisible: boolean;
  liveFps: number | null;
  language: string;
  dbMeta: { dbPath: string; dbSizeBytes: number } | null;
  customModelsCount: number;
  chatMessagesCount: number;
  isBusyBackup: boolean;
  inTauri: boolean;
  onPatchSettings: (patch: Partial<PetOverlaySettings>) => void;
  onTogglePetVisible: (visible: boolean) => void;
  onChangeLanguage: (lang: string) => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
  onResetDefaults: () => void;
  onExitApp: () => void;
  onShowToast: (message: string) => void;
}

const FPS_OPTIONS: Array<{ value: TargetFpsOption; label: string; hint: string }> = [
  { value: 30, label: "30 FPS", hint: "Hemat daya" },
  { value: 60, label: "60 FPS", hint: "Standar" },
  { value: 120, label: "120 FPS", hint: "Halus" },
];

const LANGUAGE_OPTIONS = [
  { value: "Indonesia", label: "Indonesia" },
  { value: "English", label: "English" },
  { value: "日本語", label: "日本語" },
];

export function SettingsTab({
  title,
  sqliteStatusLabel,
  settings,
  petVisible,
  liveFps,
  language,
  dbMeta,
  customModelsCount,
  chatMessagesCount,
  isBusyBackup,
  inTauri,
  onPatchSettings,
  onTogglePetVisible,
  onChangeLanguage,
  onExportBackup,
  onImportBackup,
  onResetDefaults,
  onExitApp,
  onShowToast,
}: SettingsTabProps) {
  const [autostartEnabled, setAutostartEnabled] = useState(false);
  const [autostartBusy, setAutostartBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  useEffect(() => {
    if (!inTauri) return;
    let active = true;
    invoke<boolean>("get_autostart_enabled")
      .then((enabled) => {
        if (active) setAutostartEnabled(Boolean(enabled));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [inTauri]);

  const handleToggleAutostart = async (next: boolean) => {
    if (!inTauri || autostartBusy) return;
    setAutostartBusy(true);
    try {
      const saved = await invoke<boolean>("set_autostart_enabled", { enabled: next });
      setAutostartEnabled(Boolean(saved));
      onShowToast(
        saved
          ? "Autostart saat login OS diaktifkan"
          : "Autostart saat login OS dinonaktifkan",
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      onShowToast(`Gagal mengubah autostart: ${msg}`);
    } finally {
      setAutostartBusy(false);
    }
  };

  const handleCopyDbPath = async () => {
    const pathText = dbMeta?.dbPath ?? "AppData/ruriru.db";
    try {
      await navigator.clipboard.writeText(pathText);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      onShowToast("Gagal menyalin lokasi database");
    }
  };

  const dbSizeLabel = dbMeta ? `${(dbMeta.dbSizeBytes / 1024).toFixed(1)} KB` : "Belum terbaca";

  return (
    <section className="dash-section settings-page" aria-labelledby="settings-heading">
      <header className="settings-header">
        <div>
          <h1 id="settings-heading">{title}</h1>
          <p className="settings-subtitle">
            Atur perilaku jendela karakter, performa render, tampilan Control Center, dan cadangan
            data lokal.
          </p>
        </div>
        <span className="dash-badge-live" title="Penyimpanan lokal aktif">
          {sqliteStatusLabel}
        </span>
      </header>

      {/* 1. Tampilan & Bahasa */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>Tampilan &amp; Bahasa</h2>
          <span className="settings-group-meta">Control Center</span>
        </div>

        <div className="settings-panel">
          <div className="settings-row">
            <div className="settings-row-copy">
              <span className="settings-row-title">Tema Antarmuka</span>
              <span className="settings-row-desc">
                Mengubah tampilan dashboard tanpa memengaruhi transparansi jendela karakter.
              </span>
            </div>
            <div className="settings-segmented" role="group" aria-label="Tema Antarmuka">
              <button
                type="button"
                className={`settings-seg-btn ${settings.theme === "dark" ? "is-active" : ""}`}
                aria-pressed={settings.theme === "dark"}
                onClick={() => onPatchSettings({ theme: "dark" })}
              >
                Gelap
              </button>
              <button
                type="button"
                className={`settings-seg-btn ${settings.theme === "light" ? "is-active" : ""}`}
                aria-pressed={settings.theme === "light"}
                onClick={() => onPatchSettings({ theme: "light" })}
              >
                Terang
              </button>
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <label htmlFor="settings-language-select" className="settings-row-title">
                Bahasa Antarmuka
              </label>
              <span className="settings-row-desc">
                Diterapkan langsung pada navigasi, kontrol utama, dan halaman Beranda.
              </span>
            </div>
            <select
              id="settings-language-select"
              className="dash-compact-select"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value)}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. Perilaku Window Pet */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>Perilaku Window Karakter</h2>
          <span className="settings-group-meta">Sinkron langsung</span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">Tampilkan Karakter di Desktop</span>
              <span className="settings-row-desc">
                Sembunyikan sementara jendela karakter tanpa menutup aplikasi.
              </span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={petVisible}
                onChange={(e) => onTogglePetVisible(e.target.checked)}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">Selalu di Atas (Always on Top)</span>
              <span className="settings-row-desc">
                Jaga karakter tetap terlihat di atas jendela aplikasi lain.
              </span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.alwaysOnTop}
                onChange={(e) => onPatchSettings({ alwaysOnTop: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">Mode Tembus Klik (Click-Through)</span>
              <span className="settings-row-desc">
                Klik pada karakter diteruskan ke jendela di belakangnya. Nonaktifkan kembali dari
                sini atau System Tray.
              </span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.clickThrough}
                onChange={(e) => onPatchSettings({ clickThrough: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>

      {/* 3. Performa & Sistem */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>Performa &amp; Sistem</h2>
          <span className="settings-group-meta">
            Aktual: {liveFps !== null ? `${liveFps} FPS` : "Menunggu"}
          </span>
        </div>

        <div className="settings-panel">
          <div className="settings-row settings-row-stack-sm">
            <div className="settings-row-copy">
              <span className="settings-row-title">Batas Frame Rate (Target FPS)</span>
              <span className="settings-row-desc">
                Membatasi PIXI ticker untuk menyeimbangkan kehalusan animasi dan beban GPU.
              </span>
            </div>
            <div className="settings-segmented" role="group" aria-label="Target Frame Rate">
              {FPS_OPTIONS.map((opt) => {
                const active = settings.targetFps === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`settings-seg-btn ${active ? "is-active" : ""}`}
                    aria-pressed={active}
                    title={opt.hint}
                    onClick={() => {
                      onPatchSettings({ targetFps: opt.value });
                      onShowToast(`Target frame rate diatur ke ${opt.label}`);
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label
            className={`settings-row ${inTauri ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">Jalankan Otomatis Saat Login OS</span>
              <span className="settings-row-desc">
                {inTauri
                  ? "Mendaftarkan aplikasi di startup sistem operasi (Windows Registry / Linux autostart)."
                  : "Hanya tersedia saat dijalankan sebagai aplikasi desktop Tauri."}
              </span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={autostartEnabled}
                disabled={!inTauri || autostartBusy}
                onChange={(e) => void handleToggleAutostart(e.target.checked)}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>

      {/* 4. Penyimpanan & Cadangan SQLite */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>Penyimpanan &amp; Cadangan Data</h2>
          <span className="settings-group-meta">ruriru.db</span>
        </div>

        <div className="settings-panel settings-storage-panel">
          <div className="settings-kv-grid">
            <div className="settings-kv-item settings-kv-path">
              <span className="settings-kv-label">Lokasi Berkas</span>
              <div className="settings-path-row">
                <code className="settings-path-code" title={dbMeta?.dbPath ?? "AppData/ruriru.db"}>
                  {dbMeta?.dbPath ?? "AppData/ruriru.db"}
                </code>
                <button
                  type="button"
                  className="settings-inline-btn"
                  onClick={() => void handleCopyDbPath()}
                >
                  {copiedPath ? "Tersalin" : "Salin"}
                </button>
              </div>
            </div>

            <div className="settings-kv-item">
              <span className="settings-kv-label">Ukuran Berkas</span>
              <span className="settings-kv-value">{dbSizeLabel}</span>
            </div>

            <div className="settings-kv-item">
              <span className="settings-kv-label">Isi Tersimpan</span>
              <span className="settings-kv-value">
                {customModelsCount} model custom, {chatMessagesCount} pesan
              </span>
            </div>
          </div>

          <div className="settings-storage-actions">
            <button
              type="button"
              className="dash-btn-primary"
              disabled={isBusyBackup || !inTauri}
              onClick={onExportBackup}
            >
              {isBusyBackup ? "Memproses..." : "Export Cadangan (.db / .json)"}
            </button>
            <button
              type="button"
              className="dash-btn-secondary"
              disabled={isBusyBackup || !inTauri}
              onClick={onImportBackup}
            >
              Import &amp; Pulihkan
            </button>
          </div>
        </div>
      </div>

      {/* 5. Reset & Keluar */}
      <div className="settings-danger-zone">
        <div className="settings-danger-copy">
          <strong>Reset Pengaturan atau Keluar</strong>
          <span>
            Reset mengembalikan konfigurasi ke bawaan dan menghapus daftar model custom dari sesi
            aktif.
          </span>
        </div>
        <div className="settings-danger-actions">
          {confirmReset ? (
            <>
              <button
                type="button"
                className="dash-btn-danger"
                onClick={() => {
                  onResetDefaults();
                  setConfirmReset(false);
                }}
              >
                Ya, Reset Sekarang
              </button>
              <button
                type="button"
                className="dash-btn-secondary"
                onClick={() => setConfirmReset(false)}
              >
                Batal
              </button>
            </>
          ) : (
            <button
              type="button"
              className="dash-btn-secondary"
              onClick={() => setConfirmReset(true)}
            >
              Reset ke Bawaan
            </button>
          )}
          <button
            type="button"
            className="dash-btn-danger"
            disabled={!inTauri}
            onClick={onExitApp}
          >
            Keluar Aplikasi
          </button>
        </div>
      </div>
    </section>
  );
}
