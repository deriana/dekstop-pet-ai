import { useEffect, useState } from "react";
import type { PetOverlaySettings } from "../App";
import {
  getTtsProviderPreset,
  listWebSpeechVoices,
  speakWithTtsBridge,
  stopTtsPlayback,
  testTtsConnection,
  type TtsConnectionResult,
} from "../services/tts";
import type { TtsProviderId, TtsSettings } from "../utils/storage";

interface TtsTabProps {
  language?: string;
  settings: PetOverlaySettings;
  patchPetSettings: (patch: Partial<PetOverlaySettings>) => void;
  showToast: (msg: string) => void;
}

export function TtsTab({
  language = "Indonesia",
  settings,
  patchPetSettings,
  showToast,
}: TtsTabProps) {
  const pick = (id: string, en: string, jp: string) =>
    language === "English" ? en : language === "日本語" ? jp : id;

  const tts = settings.tts;
  const preset = getTtsProviderPreset(tts.provider);

  const [testResult, setTestResult] = useState<TtsConnectionResult | null>(null);
  const [voiceFilter, setVoiceFilter] = useState("");
  const [isTesting, setIsTesting] = useState(false);
  const [osVoices, setOsVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testText, setTestText] = useState(() =>
    pick(
      "Halo! Ini adalah tes suara TTS Bridge.",
      "Hello! This is a TTS Bridge voice test.",
      "こんにちは！TTSブリッジの音声テストです。",
    ),
  );
  const [isSpeakingTest, setIsSpeakingTest] = useState(false);

  useEffect(() => {
    const sync = () => setOsVoices(listWebSpeechVoices());
    sync();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = sync;
      return () => {
        window.speechSynthesis.onvoiceschanged = null;
      };
    }
  }, []);

  const patchTts = (patch: Partial<TtsSettings>) => {
    patchPetSettings({ tts: { ...tts, ...patch } });
  };

  const activeTemplate =
    settings.personaMode === "template" && settings.activeTemplateId
      ? settings.characterTemplates.find(
          (t) => t.id === settings.activeTemplateId && t.enabled,
        )
      : undefined;

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h1>{pick("TTS Voice & Bridge", "TTS Voice & Bridge", "TTS 音声ブリッジ")}</h1>
        <span className="dash-badge-live">
          {tts.enabled ? preset.label : pick("Nonaktif", "Disabled", "無効")}
        </span>
      </div>

      <div className="dash-card" style={{ marginBottom: 14 }}>
        <div className="dash-toggle-list">
          <label className="dash-switch-row">
            <div>
              <strong>
                {pick("Aktifkan TTS Bridge", "Enable TTS Bridge", "TTS ブリッジを有効化")}
              </strong>
              <small>
                {pick(
                  "Mengubah balasan teks AI menjadi suara dan menyinkronkan gerakan mulut Live2D.",
                  "Synthesizes AI text replies into speech and syncs Live2D lip-sync.",
                  "AIの返答を音声化し、Live2Dのリップシンクと同期します。",
                )}
              </small>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={tts.enabled}
                onChange={(e) => patchTts({ enabled: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label className="dash-switch-row">
            <div>
              <strong>
                {pick(
                  "Otomatis Baca Balasan AI",
                  "Auto-Speak AI Replies",
                  "AI返答を自動読み上げ",
                )}
              </strong>
              <small>
                {pick(
                  "Memutar suara otomatis setiap karakter membalas chat atau interaksi.",
                  "Automatically plays speech whenever the companion replies.",
                  "チャットや反応の返答時に自動で音声を再生します。",
                )}
              </small>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={tts.autoSpeakReplies}
                onChange={(e) => patchTts({ autoSpeakReplies: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>

          <label className="dash-switch-row">
            <div>
              <strong>
                {pick(
                  "Sinkronisasi Lip-Sync Audio",
                  "Sync Live2D Lip-Sync to Audio",
                  "音声に合わせて口パク同期",
                )}
              </strong>
              <small>
                {pick(
                  "Mulut karakter bergerak selama audio TTS diputar dan berhenti saat selesai.",
                  "Drives Live2D mouth movement for the exact duration of TTS playback.",
                  "TTS音声の再生中だけキャラクターの口を動かします。",
                )}
              </small>
            </div>
            <span className="settings-switch">
              <input
                type="checkbox"
                checked={tts.syncLipSync}
                onChange={(e) => patchTts({ syncLipSync: e.target.checked })}
              />
              <span className="settings-switch-track" aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>

      <div className="dash-card" style={{ marginBottom: 14 }}>
        <h3>{pick("Konfigurasi Provider TTS", "TTS Provider Configuration", "TTS プロバイダー設定")}</h3>
        <div className="dash-form-stack">
          <label className="dash-field">
            <span>{pick("Engine / Bridge TTS", "TTS Engine / Bridge", "TTS エンジン")}</span>
            <select
              className="dash-input"
              value={tts.provider}
              onChange={(e) => {
                const nextProv = e.target.value as TtsProviderId;
                const nextPreset = getTtsProviderPreset(nextProv);
                setTestResult(null);
                patchTts({
                  provider: nextProv,
                  ...(nextPreset.defaultEndpoint
                    ? { endpoint: nextPreset.defaultEndpoint }
                    : {}),
                });
              }}
            >
              <option value="webspeech">Web Speech API (Built-in OS / Offline)</option>
              <option value="gpt_sovits">GPT-SoVITS (Local HTTP Bridge :9880)</option>
              <option value="voicevox">VOICEVOX (Local HTTP Bridge :50021)</option>
              <option value="openai_tts">OpenAI TTS (/v1/audio/speech)</option>
              <option value="custom_http">Custom HTTP TTS Endpoint</option>
            </select>
          </label>

          {preset.needsEndpoint && (
            <label className="dash-field">
              <span>Endpoint URL</span>
              <input
                type="text"
                value={tts.endpoint}
                onChange={(e) => {
                  setTestResult(null);
                  patchTts({ endpoint: e.target.value });
                }}
                placeholder={preset.defaultEndpoint}
              />
            </label>
          )}

          <label className="dash-field">
            <span>
              {pick("Voice / Speaker Default", "Default Voice / Speaker", "デフォルト音声")}
            </span>
            {tts.provider === "webspeech" && osVoices.length > 0 ? (
              <select
                className="dash-input"
                value={tts.voice}
                onChange={(e) => patchTts({ voice: e.target.value })}
              >
                <option value="">
                  {pick("Otomatis ikut bahasa balasan", "Auto (follow response language)", "自動（返答言語に合わせる）")}
                </option>
                {osVoices.map((v) => (
                  <option key={`${v.name}-${v.lang}`} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={tts.voice}
                onChange={(e) => patchTts({ voice: e.target.value })}
                placeholder={preset.voicePlaceholder}
              />
            )}
          </label>

          {activeTemplate?.ttsVoice && (
            <p className="dash-muted" style={{ margin: 0, fontSize: 12 }}>
              {pick(
                `Profile aktif "${activeTemplate.name}" menggunakan override voice: ${activeTemplate.ttsVoice}`,
                `Active profile "${activeTemplate.name}" overrides voice with: ${activeTemplate.ttsVoice}`,
                `現在のプロフィール「${activeTemplate.name}」の音声上書き: ${activeTemplate.ttsVoice}`,
              )}
            </p>
          )}

          <div className="dash-grid-2">
            <label className="dash-field">
              <span>
                {pick("Kecepatan Bicara", "Speech Speed", "話速")} ({tts.speed.toFixed(2)}x)
              </span>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.05"
                value={tts.speed}
                onChange={(e) => patchTts({ speed: Number(e.target.value) })}
              />
            </label>
            <label className="dash-field">
              <span>
                {pick("Volume Suara", "Volume", "音量")} ({Math.round(tts.volume * 100)}%)
              </span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={tts.volume}
                onChange={(e) => patchTts({ volume: Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="dash-row-actions">
            <button
              type="button"
              className="dash-btn-secondary"
              disabled={isTesting}
              onClick={async () => {
                setIsTesting(true);
                setTestResult(null);
                try {
                  const res = await testTtsConnection(tts.provider, tts.endpoint);
                  setTestResult(res);
                } finally {
                  setIsTesting(false);
                }
              }}
            >
              {isTesting
                ? pick("Menguji bridge...", "Testing bridge...", "テスト中...")
                : pick("Tes Koneksi TTS", "Test TTS Connection", "接続テスト")}
            </button>
          </div>

          {testResult && (
            <div
              className={`dash-conn-box ${testResult.ok ? "is-ok" : "is-fail"}`}
              style={{ marginTop: 4 }}
            >
              <strong>{testResult.ok ? "✅" : "❌"} {testResult.message}</strong>
              {testResult.voices.length > 0 && (
                <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
                  <input
                    type="text"
                    className="dash-input"
                    value={voiceFilter}
                    onChange={(e) => setVoiceFilter(e.target.value)}
                    placeholder={pick(
                      "Cari speaker / ID (mis. 14 atau 冥鳴ひまり)...",
                      "Filter speaker / ID (e.g. 14 or Himari)...",
                      "話者・IDで検索（例: 14 / 冥鳴ひまり）...",
                    )}
                  />
                  <div
                    className="dash-chip-grid"
                    style={{ maxHeight: 180, overflowY: "auto", paddingRight: 4 }}
                  >
                    {testResult.voices
                      .filter((v) =>
                        !voiceFilter.trim()
                          ? true
                          : v.toLowerCase().includes(voiceFilter.trim().toLowerCase()),
                      )
                      .map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={`dash-chip-btn ${tts.voice === v ? "is-active" : ""}`}
                          onClick={() => patchTts({ voice: v })}
                        >
                          {v}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="dash-card">
        <h3>{pick("Tes Suara Langsung", "Live Voice Test", "音声テスト")}</h3>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="text"
            className="dash-input"
            style={{ flex: 1, minWidth: 220 }}
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
          />
          <button
            type="button"
            className="dash-btn-primary"
            disabled={!testText.trim() || isSpeakingTest}
            onClick={async () => {
              setIsSpeakingTest(true);
              let detailError = "";
              try {
                const ok = await speakWithTtsBridge({
                  text: testText,
                  tts: { ...tts, enabled: true },
                  characterVoice: activeTemplate?.ttsVoice,
                  responseLanguage:
                    activeTemplate && activeTemplate.responseLanguage !== "auto"
                      ? activeTemplate.responseLanguage
                      : settings.aiResponseLanguage,
                  onError: (msg) => {
                    detailError = msg;
                  },
                });
                if (!ok) {
                  showToast(
                    detailError ||
                      pick(
                        "Gagal memutar suara TTS. Cek koneksi/endpoint TTS.",
                        "Failed to play TTS audio. Check TTS endpoint/connection.",
                        "TTS再生に失敗しました。",
                      ),
                  );
                }
              } finally {
                setIsSpeakingTest(false);
              }
            }}
          >
            {isSpeakingTest
              ? pick("Memutar...", "Speaking...", "再生中...")
              : pick("▶ Putar Tes", "▶ Speak Test", "▶ テスト再生")}
          </button>
          <button
            type="button"
            className="dash-btn-secondary"
            onClick={() => {
              stopTtsPlayback();
              setIsSpeakingTest(false);
            }}
          >
            {pick("Stop", "Stop", "停止")}
          </button>
        </div>
      </div>
    </section>
  );
}

export default TtsTab;
