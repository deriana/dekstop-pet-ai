import { useEffect, useRef, useState } from "react";
import type {
  DevLogCategory,
  DevLogEntry,
  DevLogLevel,
  DevLogSource,
} from "../utils/devLog";
import type { UiTranslations } from "../utils/i18n";

interface DeveloperTabProps {
  title: string;
  logs: DevLogEntry[];
  t: UiTranslations["developer"];
  copyLogLabel: string;
  onClearLogs: () => void;
  onShowToast: (message: string) => void;
}

export function DeveloperTab({
  title,
  logs,
  t,
  copyLogLabel,
  onClearLogs,
  onShowToast,
}: DeveloperTabProps) {
  const [categoryFilter, setCategoryFilter] = useState<"all" | DevLogCategory>("all");
  const [levelFilter, setLevelFilter] = useState<"all" | DevLogLevel>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | DevLogSource>("all");
  const [search, setSearch] = useState<string>("");
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const terminalRef = useRef<HTMLDivElement | null>(null);

  const infoCount = logs.filter((l) => l.level === "info").length;
  const warnCount = logs.filter((l) => l.level === "warn").length;
  const errorCount = logs.filter((l) => l.level === "error").length;

  const filteredLogs = logs.filter((entry) => {
    if (categoryFilter !== "all" && entry.category !== categoryFilter) return false;
    if (levelFilter !== "all" && entry.level !== levelFilter) return false;
    if (sourceFilter !== "all" && entry.source !== sourceFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.message.toLowerCase().includes(q) ||
      (entry.detail?.toLowerCase().includes(q) ?? false) ||
      entry.category.toLowerCase().includes(q) ||
      entry.source.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (!autoScroll || !terminalRef.current) return;
    terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
  }, [filteredLogs.length, autoScroll]);

  const formatLogText = (entries: DevLogEntry[]): string =>
    entries
      .map((l) => {
        const repeat = l.count && l.count > 1 ? ` (x${l.count})` : "";
        return `[${l.timestamp}] [${l.level.toUpperCase()}] [${l.category}] [${l.source}] ${l.message}${repeat}${l.detail ? ` | ${l.detail}` : ""}`;
      })
      .join("\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatLogText(filteredLogs));
      onShowToast(t.copiedToast);
    } catch {
      onShowToast(t.copyErrorToast);
    }
  };

  const handleExport = () => {
    const content = formatLogText(filteredLogs);
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ruriru-logs-${new Date().toISOString().slice(0, 10)}.log`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast(t.exportedToast);
  };

  const levelColor = (level: DevLogLevel): string => {
    if (level === "error") return "#f87171";
    if (level === "warn") return "#fbbf24";
    return "#34d399";
  };

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h1>{title}</h1>
        <span className="dash-badge-live">
          {filteredLogs.length} / {logs.length} log
        </span>
      </div>

      <div className="dash-card">
        <div className="dash-card-head-row" style={{ marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>{t.heading}</h3>
            <p className="dash-muted" style={{ margin: "4px 0 0" }}>
              {t.description}
            </p>
          </div>
          <div className="dash-row-actions">
            <button
              type="button"
              className="dash-btn-secondary"
              disabled={filteredLogs.length === 0}
              onClick={() => void handleCopy()}
            >
              {copyLogLabel}
            </button>
            <button
              type="button"
              className="dash-btn-secondary"
              disabled={filteredLogs.length === 0}
              onClick={handleExport}
            >
              {t.exportLog}
            </button>
            <button
              type="button"
              className="dash-btn-danger"
              disabled={logs.length === 0}
              onClick={() => {
                onClearLogs();
                onShowToast(t.clearedToast);
              }}
            >
              {t.clear}
            </button>
          </div>
        </div>

        {/* Quick level summary pills */}
        <div className="devlog-summary-bar">
          <button
            type="button"
            className={`devlog-level-pill ${levelFilter === "all" ? "is-active" : ""}`}
            onClick={() => setLevelFilter("all")}
          >
            {t.allLevels} ({logs.length})
          </button>
          <button
            type="button"
            className={`devlog-level-pill is-info ${levelFilter === "info" ? "is-active" : ""}`}
            onClick={() => setLevelFilter("info")}
          >
            Info ({infoCount})
          </button>
          <button
            type="button"
            className={`devlog-level-pill is-warn ${levelFilter === "warn" ? "is-active" : ""}`}
            onClick={() => setLevelFilter("warn")}
          >
            Warn ({warnCount})
          </button>
          <button
            type="button"
            className={`devlog-level-pill is-error ${levelFilter === "error" ? "is-active" : ""}`}
            onClick={() => setLevelFilter("error")}
          >
            Error ({errorCount})
          </button>
        </div>

        {/* Filter bar */}
        <div className="devlog-filter-bar">
          <select
            className="dash-compact-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as "all" | DevLogCategory)}
            aria-label={t.allCategories}
          >
            <option value="all">{t.allCategories}</option>
            <option value="model">Model</option>
            <option value="api">API Key / LLM</option>
            <option value="tts">TTS / Voice</option>
            <option value="db">Database / SQLite</option>
            <option value="system">System</option>
          </select>

          <select
            className="dash-compact-select"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as "all" | DevLogSource)}
            aria-label={t.allSources}
          >
            <option value="all">{t.allSources}</option>
            <option value="dashboard">Dashboard</option>
            <option value="pet">Pet Overlay</option>
          </select>

          <input
            type="text"
            className="devlog-search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
          />

          <label className="devlog-autoscroll">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
            />
            <span>{t.autoScroll}</span>
          </label>
        </div>

        <div ref={terminalRef} className="devlog-terminal">
          {filteredLogs.length === 0 ? (
            <div className="devlog-empty">
              {logs.length === 0 ? t.emptyAll : t.emptyFiltered}
            </div>
          ) : (
            filteredLogs.map((entry) => (
              <div key={entry.id} className="devlog-line">
                <span className="devlog-ts">[{entry.timestamp}]</span>{" "}
                <span style={{ color: levelColor(entry.level), fontWeight: 600 }}>
                  [{entry.level.toUpperCase()}]
                </span>{" "}
                <span className="devlog-cat">[{entry.category}]</span>{" "}
                <span className="devlog-src">[{entry.source}]</span>{" "}
                <span className="devlog-msg">{entry.message}</span>
                {entry.count && entry.count > 1 && (
                  <span className="devlog-repeat">x{entry.count}</span>
                )}
                {entry.detail && <span className="devlog-detail"> | {entry.detail}</span>}
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
