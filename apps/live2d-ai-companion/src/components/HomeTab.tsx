import type { UiTranslations } from "../utils/i18n";

interface HomeTabProps {
  t: UiTranslations;
  activeModelName: string;
  onGoLibrary: () => void;
  onGoEditor: () => void;
  onGoReactions: () => void;
}

export function HomeTab({
  t,
  activeModelName,
  onGoLibrary,
  onGoEditor,
  onGoReactions,
}: HomeTabProps) {
  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h1>{t.sections.home}</h1>
        <span className="dash-badge-live">v0.1.0 • {activeModelName}</span>
      </div>

      {/* Hero / App Card */}
      <div
        className="dash-card"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
          background:
            "linear-gradient(135deg, rgba(91, 124, 250, 0.14), rgba(236, 72, 153, 0.08))",
          borderColor: "rgba(91, 124, 250, 0.32)",
        }}
      >
        <img
          src="/icons/ruriru-icon.png"
          alt="Ruriru Companion"
          width={60}
          height={60}
          style={{
            width: 60,
            height: 60,
            borderRadius: 14,
            objectFit: "cover",
            boxShadow: "0 8px 20px rgba(91, 124, 250, 0.35)",
            flexShrink: 0,
          }}
        />
        <div style={{ flex: 1, minWidth: 220 }}>
          <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{t.home.welcomeTitle}</h3>
          <p className="dash-muted" style={{ margin: 0, lineHeight: 1.5 }}>
            {t.home.welcomeSubtitle}
          </p>
        </div>
      </div>

      {/* Quick Shortcuts */}
      <div className="dash-card">
        <h3>{t.home.shortcutsTitle}</h3>
        <div className="dash-row-actions">
          <button type="button" className="dash-btn-primary" onClick={onGoLibrary}>
            {t.home.openLibraryBtn}
          </button>
          <button type="button" className="dash-btn-secondary" onClick={onGoEditor}>
            {t.home.openEditorBtn}
          </button>
          <button type="button" className="dash-btn-secondary" onClick={onGoReactions}>
            {t.home.openReactionsBtn}
          </button>
        </div>
      </div>

      {/* Tutorial Grid */}
      <div className="dash-card">
        <h3>{t.home.quickStartTitle}</h3>
        <div className="dash-grid-2">
          {t.home.tutorialItems.map((item) => (
            <div
              key={item.title}
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                background: "rgba(255, 255, 255, 0.025)",
                border: "1px solid rgba(255, 255, 255, 0.07)",
              }}
            >
              <strong style={{ display: "block", fontSize: 12.5, marginBottom: 4 }}>
                {item.title}
              </strong>
              <span className="dash-muted" style={{ fontSize: 12, lineHeight: 1.45 }}>
                {item.desc}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Credits */}
      <div className="dash-card">
        <h3>{t.home.creditsTitle}</h3>
        <div className="dash-table">
          <div className="dash-table-row">
            <span>{t.home.creditsCreatorLabel}</span>
            <strong>Deryana</strong>
          </div>
          <div className="dash-table-row">
            <span>{t.home.creditsRepoLabel}</span>
            <a
              href="https://github.com/deriana/dekstop-pet-ai"
              target="_blank"
              rel="noreferrer"
              style={{ color: "#60a5fa", textDecoration: "none", fontWeight: 500 }}
            >
              github.com/deriana/dekstop-pet-ai
            </a>
          </div>
          <div className="dash-table-row">
            <span>{t.home.creditsStackLabel}</span>
            <span>Tauri v2 • Rust • React 18 • PIXI.js v7 • Cubism 3/4/5 • SQLite</span>
          </div>
          <div className="dash-table-row">
            <span>{t.home.creditsLicenseLabel}</span>
            <span className="dash-muted" style={{ maxWidth: 420, textAlign: "right" }}>
              {t.home.creditsLicenseText}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
