import { useState } from "react";
import type { OllamaConnectionStatus } from "../types/chat";

interface ChatInputProps {
  isLoading: boolean;
  connectionStatus: OllamaConnectionStatus;
  opacity: number;
  disabled?: boolean;
  onSend: (text: string) => void;
  onCancel: () => void;
}

export function ChatInput({
  isLoading,
  connectionStatus,
  opacity,
  disabled = false,
  onSend,
  onCancel,
}: ChatInputProps) {
  const [value, setValue] = useState<string>("");

  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed || isLoading || disabled) return;
    onSend(trimmed);
    setValue("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const statusTitle =
    connectionStatus === "connected"
      ? "Ollama lokal terhubung"
      : connectionStatus === "checking"
        ? "Memeriksa koneksi Ollama..."
        : "Ollama offline (mode fallback)";

  return (
    <div
      className="chat-input-shell"
      data-interactive="true"
      style={{ "--ui-opacity": opacity } as React.CSSProperties}
    >
      <div className="chat-input-bar glass-surface">
        <span
          className={`status-dot is-${connectionStatus}`}
          title={statusTitle}
          aria-label={statusTitle}
        />

        <textarea
          className="chat-textarea"
          rows={1}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            connectionStatus === "offline"
              ? "Ketik pesan (Ollama offline)..."
              : "Ngobrol dengan companion..."
          }
          aria-label="Pesan untuk companion"
        />

        {/* Visual-only placeholder; voice recognition is intentionally not claimed as active */}
        <button
          type="button"
          className="icon-btn mic-placeholder"
          disabled
          title="Input suara belum aktif (placeholder)"
          aria-label="Mikrofon belum tersedia"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0" />
            <line x1="12" y1="18" x2="12" y2="21" />
          </svg>
        </button>

        {isLoading ? (
          <button
            type="button"
            className="send-btn is-stop"
            onClick={onCancel}
            title="Hentikan respons"
            aria-label="Hentikan respons"
          >
            ■
          </button>
        ) : (
          <button
            type="button"
            className="send-btn"
            onClick={submit}
            disabled={!value.trim() || disabled}
            title="Kirim (Enter)"
            aria-label="Kirim pesan"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M22 2L11 13" />
              <path d="M22 2L15 22L11 13L2 9L22 2Z" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
