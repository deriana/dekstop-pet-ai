import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import { useMemo, useState } from "react";
import type { PetOverlaySettings } from "../App";
import { PET_EVENTS } from "../utils/constants";
import type { UiTranslations } from "../utils/i18n";
import type {
  AllowedAppEntry,
  CustomReminderItem,
  ReactionSettings,
} from "../utils/storage";

type PluginCategory = "all" | "system" | "productivity" | "media";

interface InstalledAppInfo {
  id: string;
  name: string;
  exec: string;
  processName: string;
  platform: string;
}

interface PickedFolderInfo {
  id: string;
  label: string;
  path: string;
}

export interface PluginsTabProps {
  title: string;
  language?: string;
  t: UiTranslations["settingsPage"];
  settings: PetOverlaySettings;
  inTauri: boolean;
  onPatchSettings: (patch: Partial<PetOverlaySettings>) => void;
  onShowToast: (message: string) => void;
}

export function PluginsTab({
  title,
  language = "Indonesia",
  t,
  settings,
  inTauri,
  onPatchSettings,
  onShowToast,
}: PluginsTabProps) {
  const [category, setCategory] = useState<PluginCategory>("all");
  const [scannedApps, setScannedApps] = useState<InstalledAppInfo[]>([]);
  const [scanningApps, setScanningApps] = useState(false);
  const [appQuery, setAppQuery] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [customRespPath, setCustomRespPath] = useState("");
  const [editingCustomId, setEditingCustomId] = useState<string | null>(null);
  const [blacklistInput, setBlacklistInput] = useState("");
  const [newReminderLabel, setNewReminderLabel] = useState("");
  const [newReminderMinutes, setNewReminderMinutes] = useState(30);
  const [newReminderMsg, setNewReminderMsg] = useState("");

  const allowedMap = useMemo(() => {
    const map = new Map<string, AllowedAppEntry>();
    for (const app of settings.allowedApps) {
      map.set(app.id, app);
    }
    return map;
  }, [settings.allowedApps]);

  const mergedAppList = useMemo(() => {
    const byId = new Map<string, InstalledAppInfo>();
    for (const allowed of settings.allowedApps) {
      byId.set(allowed.id, {
        id: allowed.id,
        name: allowed.name,
        exec: allowed.exec,
        processName: allowed.processName,
        platform: "",
      });
    }
    for (const app of scannedApps) {
      byId.set(app.id, app);
    }
    const q = appQuery.trim().toLowerCase();
    return Array.from(byId.values())
      .filter((app) => !q || app.name.toLowerCase().includes(q) || app.id.toLowerCase().includes(q))
      .sort((a, b) => {
        const aSel = allowedMap.has(a.id) ? 0 : 1;
        const bSel = allowedMap.has(b.id) ? 0 : 1;
        if (aSel !== bSel) return aSel - bSel;
        return a.name.localeCompare(b.name);
      });
  }, [scannedApps, settings.allowedApps, allowedMap, appQuery]);

  const handleScanApps = async () => {
    if (!inTauri || scanningApps) return;
    setScanningApps(true);
    try {
      const list = await invoke<InstalledAppInfo[]>("scan_installed_apps");
      setScannedApps(Array.isArray(list) ? list : []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onShowToast(msg);
    } finally {
      setScanningApps(false);
    }
  };

  const handleToggleAllowedApp = (app: InstalledAppInfo, checked: boolean) => {
    const next = checked
      ? [
          ...settings.allowedApps.filter((x) => x.id !== app.id),
          {
            id: app.id,
            name: app.name,
            exec: app.exec,
            processName: app.processName,
            allowClose: false,
          },
        ]
      : settings.allowedApps.filter((x) => x.id !== app.id);
    onPatchSettings({ allowedApps: next });
  };

  const handleToggleAppAllowClose = (appId: string, allowClose: boolean) => {
    const next = settings.allowedApps.map((x) =>
      x.id === appId ? { ...x, allowClose } : x,
    );
    onPatchSettings({ allowedApps: next });
  };

  const handleAddAllowedFolder = async () => {
    if (!inTauri) return;
    try {
      const picked = await invoke<PickedFolderInfo | null>("pick_allowed_folder");
      if (!picked) return;
      const existing = settings.allowedFolders.some((f) => f.path === picked.path);
      if (existing) return;
      let uniqueId = picked.id;
      let suffix = 2;
      while (settings.allowedFolders.some((f) => f.id === uniqueId)) {
        uniqueId = `${picked.id}-${suffix++}`;
      }
      onPatchSettings({
        allowedFolders: [
          ...settings.allowedFolders,
          {
            id: uniqueId,
            label: picked.label,
            path: picked.path,
            allowWrite: false,
            allowDelete: false,
          },
        ],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onShowToast(msg);
    }
  };

  const handleToggleFolderFlag = (
    folderId: string,
    field: "allowWrite" | "allowDelete",
    value: boolean,
  ) => {
    onPatchSettings({
      allowedFolders: settings.allowedFolders.map((f) =>
        f.id === folderId ? { ...f, [field]: value } : f,
      ),
    });
  };

  const handleRemoveAllowedFolder = (folderId: string) => {
    onPatchSettings({
      allowedFolders: settings.allowedFolders.filter((f) => f.id !== folderId),
    });
  };

  const handleAddCustomLookup = () => {
    const category = customCategory.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const name = customName.trim();
    const urlTemplate = customUrl.trim();
    if (!category || !name || (!urlTemplate.startsWith("https://") && !urlTemplate.startsWith("http://"))) {
      return;
    }
    if (editingCustomId) {
      onPatchSettings({
        customLookupEndpoints: settings.customLookupEndpoints.map((e) =>
          e.id === editingCustomId
            ? {
                ...e,
                category,
                name,
                urlTemplate,
                responsePath: customRespPath.trim(),
              }
            : e,
        ),
      });
      setEditingCustomId(null);
    } else {
      const baseId = `${category}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`.replace(/^-+|-+$/g, "");
      let uniqueId = baseId || category;
      let idx = 2;
      while (settings.customLookupEndpoints.some((e) => e.id === uniqueId)) {
        uniqueId = `${baseId || category}-${idx++}`;
      }
      onPatchSettings({
        customLookupEndpoints: [
          ...settings.customLookupEndpoints,
          {
            id: uniqueId,
            category,
            name,
            urlTemplate,
            responsePath: customRespPath.trim(),
            enabled: true,
          },
        ],
      });
    }
    setCustomCategory("");
    setCustomName("");
    setCustomUrl("");
    setCustomRespPath("");
  };

  const handleEditCustomLookup = (ep: PetOverlaySettings["customLookupEndpoints"][number]) => {
    setEditingCustomId(ep.id);
    setCustomCategory(ep.category);
    setCustomName(ep.name);
    setCustomUrl(ep.urlTemplate);
    setCustomRespPath(ep.responsePath);
  };

  const handleCancelEditCustomLookup = () => {
    setEditingCustomId(null);
    setCustomCategory("");
    setCustomName("");
    setCustomUrl("");
    setCustomRespPath("");
  };

  const handleToggleCustomLookup = (id: string, enabled: boolean) => {
    onPatchSettings({
      customLookupEndpoints: settings.customLookupEndpoints.map((e) =>
        e.id === id ? { ...e, enabled } : e,
      ),
    });
  };

  const handleRemoveCustomLookup = (id: string) => {
    onPatchSettings({
      customLookupEndpoints: settings.customLookupEndpoints.filter((e) => e.id !== id),
    });
  };

  const handleAddBlacklistKeyword = () => {
    const kw = blacklistInput.trim().toLowerCase();
    if (!kw) return;
    if (!settings.activityPrivacyBlacklist.includes(kw)) {
      onPatchSettings({
        activityPrivacyBlacklist: [...settings.activityPrivacyBlacklist, kw],
      });
    }
    setBlacklistInput("");
  };

  const handleRemoveBlacklistKeyword = (kw: string) => {
    onPatchSettings({
      activityPrivacyBlacklist: settings.activityPrivacyBlacklist.filter((x) => x !== kw),
    });
  };


  const activeCount = [
    settings.mediaDetectEnabled,
    settings.appBridgeEnabled,
    settings.fsBridgeEnabled,
    settings.lookupEnabled,
    settings.activityBridgeEnabled,
    settings.timerBridgeEnabled,
    settings.clipboardBridgeEnabled,
    settings.noteBridgeEnabled,
    settings.systemStatsBridgeEnabled,
    settings.screenBridgeEnabled,
  ].filter(Boolean).length;

  const showSystem = category === "all" || category === "system";
  const showProductivity = category === "all" || category === "productivity";
  const showMedia = category === "all" || category === "media";

  const isEn = language === "English";
  const isJp = language === "日本語";
  const pick = (id: string, en: string, jp: string) => (isEn ? en : isJp ? jp : id);

  return (
    <section className="dash-section settings-page" aria-labelledby="plugins-heading">
      <header className="settings-header">
        <div>
          <h1 id="plugins-heading">{title}</h1>
          <p className="settings-subtitle">
            {pick(
              "Kelola izin bridge & plugin lokal (allowlist aplikasi, folder sandbox, clipboard, catatan, sistem, dan layar).",
              "Manage local bridge & plugin permissions (app allowlist, sandboxed folders, clipboard, notes, system stats, and screen).",
              "ローカル連携・プラグイン権限を管理します（アプリ許可リスト、サンドボックスフォルダ、クリップボード、メモ、システム統計、画面）。",
            )}
          </p>
        </div>
        <span className="dash-badge-live">
          {activeCount} / 10 {pick("aktif", "active", "有効")}
        </span>
      </header>

      <div className="dash-subtabs">
        {(
          [
            ["all", pick("Semua (10)", "All (10)", "すべて (10)")],
            ["system", pick("Sistem & Privasi (5)", "System & Privacy (5)", "システム・プライバシー (5)")],
            ["productivity", pick("Produktivitas & Data (3)", "Productivity & Data (3)", "生産性・データ (3)")],
            ["media", pick("Media & Konten (2)", "Media & Content (2)", "メディア・検索 (2)")],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`dash-subtab ${category === id ? "is-active" : ""}`}
            onClick={() => setCategory(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {showMedia && (
        <>
      {/* 3.5 Media & Music Permissions */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.mediaTitle}</h2>
          <span className="settings-group-meta">{t.mediaMeta}</span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.mediaDetectLabel}</span>
              <span className="settings-row-desc">{t.mediaDetectDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.mediaDetectEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings(
                    enabled
                      ? { mediaDetectEnabled: true }
                      : { mediaDetectEnabled: false, mediaControlEnabled: false },
                  );
                  onShowToast(enabled ? t.mediaDetectOnToast : t.mediaDetectOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.mediaDetectEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.mediaControlLabel}</span>
              <span className="settings-row-desc">{t.mediaControlDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.mediaDetectEnabled && settings.mediaControlEnabled}
                disabled={!settings.mediaDetectEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings({ mediaControlEnabled: enabled });
                  onShowToast(enabled ? t.mediaControlOnToast : t.mediaControlOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>
      {/* 3.8 Content Lookup Bridge (Search Allowance) */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.lookupTitle}</h2>
          <span className="settings-group-meta">{t.lookupMeta}</span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.lookupEnabledLabel}</span>
              <span className="settings-row-desc">{t.lookupEnabledDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.lookupEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings({ lookupEnabled: enabled });
                  onShowToast(enabled ? t.lookupOnToast : t.lookupOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.lookupEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.lookupCacheOnlyLabel}</span>
              <span className="settings-row-desc">{t.lookupCacheOnlyDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.lookupEnabled && settings.lookupCacheOnly}
                disabled={!settings.lookupEnabled}
                onChange={(e) => onPatchSettings({ lookupCacheOnly: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <div
            style={{
              padding: "12px 14px",
              borderTop: "1px solid var(--border-subtle)",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "10px",
              opacity: settings.lookupEnabled ? 1 : 0.5,
            }}
          >
            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
              <span>{t.lookupAnimeLabel}</span>
              <select
                className="dash-input"
                disabled={!settings.lookupEnabled}
                value={settings.lookupSources.anime}
                onChange={(e) =>
                  onPatchSettings({
                    lookupSources: {
                      ...settings.lookupSources,
                      anime: e.target.value as "none" | "jikan" | "anilist",
                    },
                  })
                }
              >
                <option value="none">{t.lookupSourceNone}</option>
                <option value="jikan">MyAnimeList (Jikan)</option>
                <option value="anilist">AniList</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
              <span>{t.lookupGameLabel}</span>
              <select
                className="dash-input"
                disabled={!settings.lookupEnabled}
                value={settings.lookupSources.game}
                onChange={(e) =>
                  onPatchSettings({
                    lookupSources: {
                      ...settings.lookupSources,
                      game: e.target.value as "none" | "steam" | "wikipedia",
                    },
                  })
                }
              >
                <option value="none">{t.lookupSourceNone}</option>
                <option value="steam">Steam Store</option>
                <option value="wikipedia">Wikipedia</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
              <span>{t.lookupMusicLabel}</span>
              <select
                className="dash-input"
                disabled={!settings.lookupEnabled}
                value={settings.lookupSources.music}
                onChange={(e) =>
                  onPatchSettings({
                    lookupSources: {
                      ...settings.lookupSources,
                      music: e.target.value as "none" | "musicbrainz" | "wikipedia",
                    },
                  })
                }
              >
                <option value="none">{t.lookupSourceNone}</option>
                <option value="musicbrainz">MusicBrainz</option>
                <option value="wikipedia">Wikipedia</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
              <span>{t.lookupGeneralLabel}</span>
              <select
                className="dash-input"
                disabled={!settings.lookupEnabled}
                value={settings.lookupSources.general}
                onChange={(e) =>
                  onPatchSettings({
                    lookupSources: {
                      ...settings.lookupSources,
                      general: e.target.value as "none" | "wikipedia",
                    },
                  })
                }
              >
                <option value="none">{t.lookupSourceNone}</option>
                <option value="wikipedia">Wikipedia</option>
              </select>
            </label>
          </div>

          {/* Custom API Plugins */}
          <div
            style={{
              padding: "12px 14px",
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              opacity: settings.lookupEnabled ? 1 : 0.55,
            }}
          >
            <div style={{ fontSize: "12px", fontWeight: 600 }}>{t.lookupCustomHeading}</div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: "8px",
              }}
            >
              <input
                type="text"
                className="dash-input"
                disabled={!settings.lookupEnabled}
                placeholder={t.lookupCustomCategoryPh}
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
              />
              <input
                type="text"
                className="dash-input"
                disabled={!settings.lookupEnabled}
                placeholder={t.lookupCustomNamePh}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
              <input
                type="text"
                className="dash-input"
                disabled={!settings.lookupEnabled}
                placeholder={t.lookupCustomUrlPh}
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
              />
              <input
                type="text"
                className="dash-input"
                disabled={!settings.lookupEnabled}
                placeholder={t.lookupCustomPathPh}
                value={customRespPath}
                onChange={(e) => setCustomRespPath(e.target.value)}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              {editingCustomId && (
                <button
                  type="button"
                  className="settings-inline-btn"
                  onClick={handleCancelEditCustomLookup}
                >
                  {t.lookupCustomCancelBtn}
                </button>
              )}
              <button
                type="button"
                className="dash-btn-secondary"
                disabled={!settings.lookupEnabled}
                onClick={handleAddCustomLookup}
              >
                {editingCustomId ? t.lookupCustomSaveBtn : t.lookupCustomAddBtn}
              </button>
            </div>

            {settings.customLookupEndpoints.length === 0 ? (
              <span className="settings-row-desc">{t.lookupCustomEmpty}</span>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {settings.customLookupEndpoints.map((ep) => (
                  <div
                    key={ep.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background: ep.enabled
                        ? "var(--surface-selected)"
                        : "var(--surface-subtle)",
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        flex: 1,
                        minWidth: 0,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={ep.enabled}
                        disabled={!settings.lookupEnabled}
                        onChange={(e) => handleToggleCustomLookup(ep.id, e.target.checked)}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: "13px", fontWeight: 600 }}>
                          [{ep.category}] {ep.name}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            opacity: 0.7,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={ep.urlTemplate}
                        >
                          {ep.urlTemplate}
                          {ep.responsePath ? ` -> ${ep.responsePath}` : ""}
                        </div>
                      </div>
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                      <button
                        type="button"
                        className="settings-inline-btn"
                        disabled={!settings.lookupEnabled}
                        onClick={() => handleEditCustomLookup(ep)}
                      >
                        {t.lookupCustomEditBtn}
                      </button>
                      <button
                        type="button"
                        className="settings-inline-btn"
                        onClick={() => handleRemoveCustomLookup(ep.id)}
                      >
                        {t.lookupCustomRemoveBtn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
        </>
      )}

      {showSystem && (
        <>
      {/* 3.6 App Bridge (MCP-style Allowlist) */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.appBridgeTitle}</h2>
          <span className="settings-group-meta">
            {settings.allowedApps.length} {t.appBridgeSelectedCount}
          </span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.appBridgeEnabledLabel}</span>
              <span className="settings-row-desc">{t.appBridgeEnabledDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.appBridgeEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings(
                    enabled
                      ? { appBridgeEnabled: true }
                      : { appBridgeEnabled: false, appBridgeAllowClose: false },
                  );
                  onShowToast(enabled ? t.appBridgeOnToast : t.appBridgeOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.appBridgeEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.appBridgeAllowCloseLabel}</span>
              <span className="settings-row-desc">{t.appBridgeAllowCloseDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.appBridgeEnabled && settings.appBridgeAllowClose}
                disabled={!settings.appBridgeEnabled}
                onChange={(e) => onPatchSettings({ appBridgeAllowClose: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <div
            style={{
              padding: "12px 14px",
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <input
                type="text"
                className="dash-input"
                style={{ flex: 1 }}
                placeholder={t.appBridgeSearchPlaceholder}
                value={appQuery}
                onChange={(e) => setAppQuery(e.target.value)}
              />
              <button
                type="button"
                className="dash-btn-secondary"
                disabled={!inTauri || scanningApps}
                onClick={() => void handleScanApps()}
              >
                {scanningApps ? t.appBridgeScanningBtn : t.appBridgeScanBtn}
              </button>
            </div>

            {mergedAppList.length === 0 ? (
              <span className="settings-row-desc">
                {inTauri ? t.appBridgeEmptyScan : t.appBridgeWebNotice}
              </span>
            ) : (
              <div
                style={{
                  maxHeight: "220px",
                  overflowY: "auto",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  paddingRight: "4px",
                }}
              >
                {mergedAppList.map((app) => {
                  const allowed = allowedMap.get(app.id);
                  const checked = Boolean(allowed);
                  return (
                    <div
                      key={app.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                        padding: "6px 8px",
                        borderRadius: "8px",
                        background: checked
                          ? "var(--surface-selected)"
                          : "var(--surface-subtle)",
                      }}
                    >
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          cursor: "pointer",
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => handleToggleAllowedApp(app, e.target.checked)}
                        />
                        <span
                          style={{
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            fontSize: "13px",
                          }}
                          title={`${app.name} (${app.id})`}
                        >
                          {app.name}
                        </span>
                      </label>

                      {checked && settings.appBridgeAllowClose && (
                        <label
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "5px",
                            fontSize: "11px",
                            opacity: 0.85,
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(allowed?.allowClose)}
                            onChange={(e) =>
                              handleToggleAppAllowClose(app.id, e.target.checked)
                            }
                          />
                          <span>{t.appBridgeAllowCloseShort}</span>
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
      {/* 3.7 File & Folder Bridge (Sandbox Allowlist) */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.fsBridgeTitle}</h2>
          <span className="settings-group-meta">
            {settings.allowedFolders.length} {t.fsBridgeSelectedCount}
          </span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.fsBridgeEnabledLabel}</span>
              <span className="settings-row-desc">{t.fsBridgeEnabledDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.fsBridgeEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings(
                    enabled
                      ? { fsBridgeEnabled: true }
                      : {
                          fsBridgeEnabled: false,
                          fsWriteEnabled: false,
                          fsDeleteEnabled: false,
                        },
                  );
                  onShowToast(enabled ? t.fsBridgeOnToast : t.fsBridgeOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.fsBridgeEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.fsBridgeWriteLabel}</span>
              <span className="settings-row-desc">{t.fsBridgeWriteDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.fsBridgeEnabled && settings.fsWriteEnabled}
                disabled={!settings.fsBridgeEnabled}
                onChange={(e) => onPatchSettings({ fsWriteEnabled: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.fsBridgeEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.fsBridgeDeleteLabel}</span>
              <span className="settings-row-desc">{t.fsBridgeDeleteDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.fsBridgeEnabled && settings.fsDeleteEnabled}
                disabled={!settings.fsBridgeEnabled}
                onChange={(e) => onPatchSettings({ fsDeleteEnabled: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <div
            style={{
              padding: "12px 14px",
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="dash-btn-secondary"
                disabled={!inTauri}
                onClick={() => void handleAddAllowedFolder()}
              >
                {t.fsBridgeAddBtn}
              </button>
            </div>

            {settings.allowedFolders.length === 0 ? (
              <span className="settings-row-desc">
                {inTauri ? t.fsBridgeEmpty : t.fsBridgeWebNotice}
              </span>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {settings.allowedFolders.map((folder) => (
                  <div
                    key={folder.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background: "var(--surface-subtle)",
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: "13px", fontWeight: 600 }}>
                        {folder.label}{" "}
                        <span style={{ opacity: 0.55, fontWeight: 400 }}>({folder.id})</span>
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          opacity: 0.7,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={folder.path}
                      >
                        {folder.path}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
                      {settings.fsWriteEnabled && (
                        <label
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "11px",
                            cursor: "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={folder.allowWrite}
                            onChange={(e) =>
                              handleToggleFolderFlag(folder.id, "allowWrite", e.target.checked)
                            }
                          />
                          <span>{t.fsBridgeAllowWriteShort}</span>
                        </label>
                      )}
                      {settings.fsDeleteEnabled && (
                        <label
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "11px",
                            cursor: "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={folder.allowDelete}
                            onChange={(e) =>
                              handleToggleFolderFlag(folder.id, "allowDelete", e.target.checked)
                            }
                          />
                          <span>{t.fsBridgeAllowDeleteShort}</span>
                        </label>
                      )}
                      <button
                        type="button"
                        className="settings-inline-btn"
                        onClick={() => handleRemoveAllowedFolder(folder.id)}
                      >
                        {t.fsBridgeRemoveBtn}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      {/* 3.9 Activity Bridge (Active Window + Privacy Blacklist) */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.activityTitle}</h2>
          <span className="settings-group-meta">{t.activityMeta}</span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.activityEnabledLabel}</span>
              <span className="settings-row-desc">{t.activityEnabledDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.activityBridgeEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings(
                    enabled
                      ? { activityBridgeEnabled: true }
                      : { activityBridgeEnabled: false, activityIdleTriggerEnabled: false },
                  );
                  onShowToast(enabled ? t.activityOnToast : t.activityOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.activityBridgeEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.activityIdleLabel}</span>
              <span className="settings-row-desc">{t.activityIdleDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.activityBridgeEnabled && settings.activityIdleTriggerEnabled}
                disabled={!settings.activityBridgeEnabled}
                onChange={(e) =>
                  onPatchSettings({ activityIdleTriggerEnabled: e.target.checked })
                }
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <div
            style={{
              padding: "12px 14px",
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div style={{ fontSize: "12px", fontWeight: 600 }}>{t.activityBlacklistHeading}</div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <input
                type="text"
                className="dash-input"
                style={{ flex: 1 }}
                placeholder={t.activityBlacklistPh}
                value={blacklistInput}
                onChange={(e) => setBlacklistInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddBlacklistKeyword();
                  }
                }}
              />
              <button
                type="button"
                className="dash-btn-secondary"
                onClick={handleAddBlacklistKeyword}
              >
                {t.activityBlacklistAddBtn}
              </button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {settings.activityPrivacyBlacklist.map((kw) => (
                <span
                  key={kw}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 8px",
                    borderRadius: "999px",
                    fontSize: "11px",
                    background: "var(--surface-subtle)",
                  }}
                >
                  <span>{kw}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${kw}`}
                    style={{
                      background: "none",
                      border: "none",
                      color: "inherit",
                      cursor: "pointer",
                      padding: 0,
                      fontWeight: 700,
                      opacity: 0.75,
                    }}
                    onClick={() => handleRemoveBlacklistKeyword(kw)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <span className="settings-row-desc">{t.activityBlacklistHint}</span>
          </div>
        </div>
      </div>
      {/* 3.13 System Stats Bridge (Read-Only) */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.systemStatsTitle}</h2>
          <span className="settings-group-meta">{t.systemStatsMeta}</span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.systemStatsEnabledLabel}</span>
              <span className="settings-row-desc">{t.systemStatsEnabledDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.systemStatsBridgeEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings(
                    enabled
                      ? { systemStatsBridgeEnabled: true }
                      : { systemStatsBridgeEnabled: false, systemStatsLowBatteryWarn: false },
                  );
                  onShowToast(enabled ? t.systemStatsOnToast : t.systemStatsOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.systemStatsBridgeEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.systemStatsBatteryWarnLabel}</span>
              <span className="settings-row-desc">{t.systemStatsBatteryWarnDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={
                  settings.systemStatsBridgeEnabled && settings.systemStatsLowBatteryWarn
                }
                disabled={!settings.systemStatsBridgeEnabled}
                onChange={(e) =>
                  onPatchSettings({ systemStatsLowBatteryWarn: e.target.checked })
                }
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>
      {/* 3.14 Screen Bridge (On-Demand Vision + Blacklist) */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.screenBridgeTitle}</h2>
          <span className="settings-group-meta">{t.screenBridgeMeta}</span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.screenBridgeEnabledLabel}</span>
              <span className="settings-row-desc">{t.screenBridgeEnabledDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.screenBridgeEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings({ screenBridgeEnabled: enabled });
                  onShowToast(enabled ? t.screenBridgeOnToast : t.screenBridgeOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.screenBridgeEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.screenBridgeBlacklistLabel}</span>
              <span className="settings-row-desc">{t.screenBridgeBlacklistDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.screenBridgeRespectBlacklist}
                disabled={!settings.screenBridgeEnabled}
                onChange={(e) =>
                  onPatchSettings({ screenBridgeRespectBlacklist: e.target.checked })
                }
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>
        </>
      )}

      {showProductivity && (
        <>
      {/* 3.10 Timer Bridge (Internal Reminder Plugin) */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.timerBridgeTitle}</h2>
          <span className="settings-group-meta">
            {(settings.reactions.restReminderEnabled ? 1 : 0) +
              (settings.reactions.waterReminderEnabled ? 1 : 0) +
              settings.reactions.customReminders.filter((c) => c.enabled).length}{" "}
            {t.timerBridgeActiveCount}
          </span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.timerBridgeEnabledLabel}</span>
              <span className="settings-row-desc">{t.timerBridgeEnabledDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.timerBridgeEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings(
                    enabled
                      ? { timerBridgeEnabled: true }
                      : { timerBridgeEnabled: false, timerBridgeAllowModify: false },
                  );
                  onShowToast(enabled ? t.timerBridgeOnToast : t.timerBridgeOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.timerBridgeEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.timerBridgeModifyLabel}</span>
              <span className="settings-row-desc">{t.timerBridgeModifyDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.timerBridgeEnabled && settings.timerBridgeAllowModify}
                disabled={!settings.timerBridgeEnabled}
                onChange={(e) =>
                  onPatchSettings({ timerBridgeAllowModify: e.target.checked })
                }
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          {(() => {
            const rx = settings.reactions;
            const patchReactions = (patch: Partial<ReactionSettings>) => {
              onPatchSettings({ reactions: { ...rx, ...patch } });
            };
            const testReminder = (label: string, message: string) => {
              if (inTauri) {
                void emit(PET_EVENTS.TEST_REMINDER, { label, message }).catch(() => {});
              }
              onShowToast(`Mengirim pengingat "${label}" ke pet`);
            };
            return (
              <div className="settings-subpanel" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="dash-switch-row" style={{ flexWrap: "wrap", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 160 }}>
                    <strong>Pengingat Istirahat &amp; Peregangan</strong>
                    <small>Setiap {rx.restIntervalMinutes} menit</small>
                  </div>
                  <div className="dash-row-actions" style={{ alignItems: "center" }}>
                    <input
                      type="number"
                      className="dash-input"
                      min={5}
                      max={240}
                      value={rx.restIntervalMinutes}
                      onChange={(e) =>
                        patchReactions({
                          restIntervalMinutes: Math.max(5, Math.min(240, Number(e.target.value) || 45)),
                        })
                      }
                      style={{ width: 68, padding: "5px 8px", textAlign: "center" }}
                      aria-label="Interval istirahat (menit)"
                    />
                    <span className="dash-muted" style={{ fontSize: 12 }}>mnt</span>
                    <button
                      type="button"
                      className="dash-btn-secondary"
                      style={{ padding: "5px 12px", fontSize: 12 }}
                      onClick={() =>
                        testReminder(
                          "Istirahat & Peregangan",
                          `Sudah ${rx.restIntervalMinutes} menit nih~ Yuk istirahat sebentar!`,
                        )
                      }
                    >
                      Tes
                    </button>
                    <label className="settings-switch">
                      <input
                        type="checkbox"
                        checked={rx.restReminderEnabled}
                        onChange={(e) => patchReactions({ restReminderEnabled: e.target.checked })}
                      />
                      <span className="settings-switch-track" aria-hidden="true" />
                    </label>
                  </div>
                </div>

                <div className="dash-switch-row" style={{ flexWrap: "wrap", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 160 }}>
                    <strong>Pengingat Minum Air</strong>
                    <small>Setiap {rx.waterIntervalMinutes} menit</small>
                  </div>
                  <div className="dash-row-actions" style={{ alignItems: "center" }}>
                    <input
                      type="number"
                      className="dash-input"
                      min={5}
                      max={240}
                      value={rx.waterIntervalMinutes}
                      onChange={(e) =>
                        patchReactions({
                          waterIntervalMinutes: Math.max(5, Math.min(240, Number(e.target.value) || 30)),
                        })
                      }
                      style={{ width: 68, padding: "5px 8px", textAlign: "center" }}
                      aria-label="Interval minum air (menit)"
                    />
                    <span className="dash-muted" style={{ fontSize: 12 }}>mnt</span>
                    <button
                      type="button"
                      className="dash-btn-secondary"
                      style={{ padding: "5px 12px", fontSize: 12 }}
                      onClick={() =>
                        testReminder(
                          "Minum Air",
                          "Waktunya minum air putih dulu ya~ Biar tetap fokus!",
                        )
                      }
                    >
                      Tes
                    </button>
                    <label className="settings-switch">
                      <input
                        type="checkbox"
                        checked={rx.waterReminderEnabled}
                        onChange={(e) => patchReactions({ waterReminderEnabled: e.target.checked })}
                      />
                      <span className="settings-switch-track" aria-hidden="true" />
                    </label>
                  </div>
                </div>

                <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 10 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>
                    Pengingat Custom
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                    <input
                      type="text"
                      value={newReminderLabel}
                      onChange={(e) => setNewReminderLabel(e.target.value)}
                      placeholder="Judul (mis. Istirahat Mata)"
                      style={{ flex: 1, minWidth: 130 }}
                    />
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={newReminderMinutes}
                      onChange={(e) =>
                        setNewReminderMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 30)))
                      }
                      style={{ width: 72 }}
                      aria-label="Interval custom (menit)"
                    />
                    <input
                      type="text"
                      value={newReminderMsg}
                      onChange={(e) => setNewReminderMsg(e.target.value)}
                      placeholder="Pesan pengingat..."
                      style={{ flex: 2, minWidth: 160 }}
                    />
                    <button
                      type="button"
                      className="dash-btn-primary"
                      disabled={!newReminderLabel.trim() || !newReminderMsg.trim()}
                      onClick={() => {
                        const item: CustomReminderItem = {
                          id: `rem-${Date.now()}`,
                          label: newReminderLabel.trim(),
                          message: newReminderMsg.trim(),
                          intervalMinutes: newReminderMinutes,
                          enabled: true,
                        };
                        patchReactions({
                          customReminders: [...rx.customReminders, item],
                        });
                        setNewReminderLabel("");
                        setNewReminderMsg("");
                        onShowToast(`Pengingat "${item.label}" ditambahkan`);
                      }}
                    >
                      + Tambah
                    </button>
                  </div>

                  {rx.customReminders.length > 0 && (
                    <div className="dash-toggle-list">
                      {rx.customReminders.map((item) => (
                        <div key={item.id} className="dash-switch-row" style={{ flexWrap: "wrap", gap: 8 }}>
                          <div style={{ flex: 1, minWidth: 160 }}>
                            <strong>
                              {item.label} ({item.intervalMinutes} mnt)
                            </strong>
                            <small>{item.message}</small>
                          </div>
                          <div className="dash-row-actions" style={{ alignItems: "center" }}>
                            <button
                              type="button"
                              className="dash-btn-secondary"
                              style={{ padding: "5px 12px", fontSize: 12 }}
                              onClick={() => testReminder(item.label, item.message)}
                            >
                              Tes
                            </button>
                            <label className="settings-switch">
                              <input
                                type="checkbox"
                                checked={item.enabled}
                                onChange={(e) =>
                                  patchReactions({
                                    customReminders: rx.customReminders.map((r) =>
                                      r.id === item.id ? { ...r, enabled: e.target.checked } : r,
                                    ),
                                  })
                                }
                              />
                              <span className="settings-switch-track" aria-hidden="true" />
                            </label>
                            <button
                              type="button"
                              className="dash-btn-danger"
                              style={{ padding: "4px 10px", fontSize: 12 }}
                              onClick={() =>
                                patchReactions({
                                  customReminders: rx.customReminders.filter((r) => r.id !== item.id),
                                })
                              }
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
      {/* 3.11 Clipboard Bridge (On-Demand Read-Only) */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.clipboardTitle}</h2>
          <span className="settings-group-meta">{t.clipboardMeta}</span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.clipboardEnabledLabel}</span>
              <span className="settings-row-desc">{t.clipboardEnabledDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.clipboardBridgeEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings({ clipboardBridgeEnabled: enabled });
                  onShowToast(enabled ? t.clipboardOnToast : t.clipboardOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.clipboardBridgeEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.clipboardRedactLabel}</span>
              <span className="settings-row-desc">{t.clipboardRedactDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.clipboardRedactSecrets}
                disabled={!settings.clipboardBridgeEnabled}
                onChange={(e) =>
                  onPatchSettings({ clipboardRedactSecrets: e.target.checked })
                }
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>
      {/* 3.12 Note Bridge (Internal SQLite Quick Notes) */}
      <div className="settings-group">
        <div className="settings-group-head">
          <h2>{t.noteBridgeTitle}</h2>
          <span className="settings-group-meta">{t.noteBridgeMeta}</span>
        </div>

        <div className="settings-panel">
          <label className="settings-row settings-row-interactive">
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.noteBridgeEnabledLabel}</span>
              <span className="settings-row-desc">{t.noteBridgeEnabledDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.noteBridgeEnabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onPatchSettings(
                    enabled
                      ? { noteBridgeEnabled: true }
                      : { noteBridgeEnabled: false, noteBridgeAllowDelete: false },
                  );
                  onShowToast(enabled ? t.noteBridgeOnToast : t.noteBridgeOffToast);
                }}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label
            className={`settings-row ${settings.noteBridgeEnabled ? "settings-row-interactive" : "is-disabled"}`}
          >
            <div className="settings-row-copy">
              <span className="settings-row-title">{t.noteBridgeDeleteLabel}</span>
              <span className="settings-row-desc">{t.noteBridgeDeleteDesc}</span>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={settings.noteBridgeEnabled && settings.noteBridgeAllowDelete}
                disabled={!settings.noteBridgeEnabled}
                onChange={(e) =>
                  onPatchSettings({ noteBridgeAllowDelete: e.target.checked })
                }
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>
        </>
      )}
    </section>
  );
}

export default PluginsTab;
