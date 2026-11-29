interface SpeechBubbleProps {
  text: string;
  visible: boolean;
  isLoading: boolean;
  isFallback: boolean;
  opacity: number;
  onDismiss: () => void;
}

export function SpeechBubble({
  text,
  visible,
  isLoading,
  isFallback,
  opacity,
  onDismiss,
}: SpeechBubbleProps) {
  const showTypingDots = isLoading && text === "...";

  return (
    <div
      className={`speech-bubble-anchor ${visible ? "is-visible" : "is-hidden"}`}
      aria-live="polite"
    >
      <div
        className={`speech-bubble glass-surface ${isFallback ? "is-fallback" : ""}`}
        style={{ "--ui-opacity": opacity } as React.CSSProperties}
        data-interactive="true"
      >
        <div className="speech-bubble-header">
          <span className="speech-bubble-tag">
            {isFallback ? "Mode Offline" : isLoading ? "Berpikir..." : "Companion"}
          </span>
          <button
            type="button"
            className="speech-close-btn"
            onClick={onDismiss}
            aria-label="Tutup balon ucapan"
            title="Sembunyikan"
          >
            ×
          </button>
        </div>

        <div className="speech-bubble-body">
          {showTypingDots ? (
            <span className="typing-dots" aria-label="Mengetik">
              <i />
              <i />
              <i />
            </span>
          ) : (
            <p className="speech-bubble-text">{text}</p>
          )}
        </div>
      </div>
    </div>
  );
}
