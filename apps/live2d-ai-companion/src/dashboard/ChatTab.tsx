import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import type { PetOverlaySettings } from "../App";
import { CustomSelect } from "../components/CustomSelect";
import type {
  ConversationSummaryItem,
  MemoryFactItem,
} from "../services/chat";
import {
  getProviderPreset,
  isKnownDefaultEndpoint,
  isKnownDefaultModel,
  testAiConnection,
  type AiConnectionTestResult,
} from "../services/aiConnection";
import type { CharacterModelProfile } from "../types/character";
import { clearStoredApiKey } from "../store";
import { PET_EVENTS } from "../utils/constants";
import type { UiTranslations } from "../utils/i18n";
import type {
  AiResponseLanguage,
  CustomReminderItem,
  ReactionSettings,
} from "../utils/storage";

export type ChatSubTab =
  | "chat"
  | "display"
  | "apikey"
  | "memory"
  | "persona"
  | "reactions";

export interface DashboardChatMsg {
  id: string;
  sender: "user" | "pet";
  text: string;
  templateId?: string;
}

export interface ChatTabProps {
  t: UiTranslations;
  language?: string;
  inTauri: boolean;
  activeModel: CharacterModelProfile;
  settings: PetOverlaySettings;
  hasApiKey: boolean;
  chatSubTab: ChatSubTab;
  setChatSubTab: (tab: ChatSubTab) => void;
  chatMessages: DashboardChatMsg[];
  chatDraft: string;
  setChatDraft: (val: string) => void;
  isSendingChat: boolean;
  chatLogRef: React.RefObject<HTMLDivElement>;
  isTestingConnection: boolean;
  setIsTestingConnection: (val: boolean) => void;
  connectionTestResult: AiConnectionTestResult | null;
  setConnectionTestResult: (res: AiConnectionTestResult | null) => void;
  newReminderLabel: string;
  setNewReminderLabel: (val: string) => void;
  newReminderMinutes: number;
  setNewReminderMinutes: (val: number) => void;
  newReminderMsg: string;
  setNewReminderMsg: (val: string) => void;
  patchPetSettings: (patch: Partial<PetOverlaySettings>) => void;
  sendMockChat: () => Promise<void>;
  handleClearChat: () => void;
  onOpenPersonaTab: () => void;
  showToast: (msg: string) => void;
}

export function ChatTab({
  t,
  language = "Indonesia",
  inTauri,
  activeModel,
  settings,
  hasApiKey,
  chatSubTab,
  setChatSubTab,
  chatMessages,
  chatDraft,
  setChatDraft,
  isSendingChat,
  chatLogRef,
  isTestingConnection,
  setIsTestingConnection,
  connectionTestResult,
  setConnectionTestResult,
  newReminderLabel,
  setNewReminderLabel,
  newReminderMinutes,
  setNewReminderMinutes,
  newReminderMsg,
  setNewReminderMsg,
  patchPetSettings,
  sendMockChat,
  handleClearChat,
  onOpenPersonaTab,
  showToast,
}: ChatTabProps) {
  const isEn = language === "English";
  const isJp = language === "日本語";
  const pick = (id: string, en: string, jp: string) => (isEn ? en : isJp ? jp : id);

  const activeTemplateId =
    settings.personaMode === "template" ? (settings.activeTemplateId ?? "") : "";
  const [memoryFacts, setMemoryFacts] = useState<MemoryFactItem[]>([]);
  const [memorySummary, setMemorySummary] = useState<ConversationSummaryItem | null>(
    null,
  );
  const [newFactDraft, setNewFactDraft] = useState("");
  const [apiKeyDraft, setApiKeyDraft] = useState("");

  const refreshMemory = useCallback(async () => {
    if (!inTauri) return;
    try {
      const [facts, summary] = await Promise.all([
        invoke<MemoryFactItem[]>("memory_list_facts", {
          templateId: activeTemplateId,
        }),
        invoke<ConversationSummaryItem | null>("memory_get_summary", {
          templateId: activeTemplateId,
        }),
      ]);
      setMemoryFacts(facts);
      setMemorySummary(summary);
    } catch {
      // Ignore outside Tauri
    }
  }, [activeTemplateId, inTauri]);

  useEffect(() => {
    if (chatSubTab === "memory") {
      void refreshMemory();
    }
  }, [chatSubTab, refreshMemory]);
  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h1>Chat</h1>
        <span className="dash-badge-live">{t.common.localChatReactions}</span>
      </div>

      <div className="dash-subtabs">
        {(
          [
            ["chat", t.chatSubtabs.chat],
            ["display", t.chatSubtabs.display],
            ["apikey", t.chatSubtabs.apikey],
            ["memory", t.chatSubtabs.memory],
            ["persona", t.chatSubtabs.persona],
            ["reactions", t.chatSubtabs.reactions],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`dash-subtab ${chatSubTab === id ? "is-active" : ""}`}
            onClick={() => setChatSubTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {chatSubTab === "chat" && (
        <>
          <div className="dash-card dash-chat-card">
            <div className="dash-chat-header">
              <span>
                {t.tabs.chat.talkWith}{" "}
                {settings.personaPayload.identity.name.trim() || activeModel.name}
              </span>
              <button
                type="button"
                className="dash-btn-secondary"
                onClick={handleClearChat}
              >
                {t.tabs.chat.newChat}
              </button>
            </div>

            <div className="dash-chat-log" ref={chatLogRef}>
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`dash-chat-row ${msg.sender === "user" ? "is-user" : "is-pet"}`}
                >
                  <div className="dash-chat-bubble">
                    <span className="dash-chat-author">
                      {msg.sender === "user"
                        ? "You"
                        : settings.personaPayload.identity.name.trim() || activeModel.name}
                    </span>
                    <p>{msg.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="dash-chat-composer">
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void sendMockChat();
                  }
                }}
                placeholder={t.tabs.chat.inputPlaceholder}
              />
              <button
                type="button"
                className="dash-btn-primary"
                onClick={() => void sendMockChat()}
                disabled={!chatDraft.trim() || isSendingChat}
              >
                {isSendingChat ? "..." : t.tabs.chat.send}
              </button>
            </div>
          </div>

          <div className="dash-card">
            <h3>{t.tabs.chat.mockMethodTitle}</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="dash-inline-field">
                <span>Bahasa Balasan AI</span>
                <CustomSelect
                  ariaLabel="Bahasa Balasan AI"
                  value={settings.aiResponseLanguage}
                  onChange={(val) =>
                    patchPetSettings({
                      aiResponseLanguage: val as AiResponseLanguage,
                    })
                  }
                  options={[
                    { value: "auto", label: "Otomatis (Ikuti bahasa user)" },
                    { value: "Indonesia", label: "Indonesia" },
                    { value: "English", label: "English" },
                    { value: "日本語", label: "日本語 (Jepang)" },
                  ]}
                />
              </div>
              <small className="dash-muted">
                Misal kamu chat pakai bahasa Indonesia tapi pilih <strong>日本語</strong>{" "}
                atau <strong>English</strong>, AI akan membalas dalam bahasa yang dipilih.
              </small>
            </div>
          </div>
        </>
      )}

      {chatSubTab === "display" && (
        <div className="dash-card">
          <h3>Tampilan Overlay Chat di Karakter</h3>
          <div className="dash-toggle-list">
            <label className="dash-switch-row">
              <div>
                <strong>Tampilkan Bar Input di Bawah Karakter</strong>
                <small>Menampilkan bar cepat &quot;Tulis pesan ke karakter...&quot;</small>
              </div>
              <input
                type="checkbox"
                checked={settings.showChatBar}
                onChange={(e) => patchPetSettings({ showChatBar: e.target.checked })}
              />
            </label>
            <label className="dash-switch-row">
              <div>
                <strong>Tampilkan Speech Bubble di Desktop</strong>
                <small>Muncul saat karakter diklik atau membalas pesan</small>
              </div>
              <input
                type="checkbox"
                checked={settings.showSpeechBubble}
                onChange={(e) =>
                  patchPetSettings({ showSpeechBubble: e.target.checked })
                }
              />
            </label>
          </div>
          <div className="dash-control-group" style={{ marginTop: 12 }}>
            <div className="dash-range-head">
              <span>Opasitas Floating Bar &amp; Speech Bubble</span>
              <strong>{Math.round(settings.uiOpacity * 100)}%</strong>
            </div>
            <input
              type="range"
              min="0.15"
              max="1"
              step="0.05"
              value={settings.uiOpacity}
              onChange={(e) => patchPetSettings({ uiOpacity: Number(e.target.value) })}
            />
          </div>
        </div>
      )}

      {chatSubTab === "apikey" && (() => {
        const providerPreset = getProviderPreset(settings.aiProvider);
        return (
          <div className="dash-card">
            <h3>Provider &amp; API Key (OS Keyring + SQLite)</h3>
            <p className="dash-muted">
              Konfigurasi endpoint &amp; model tersimpan otomatis di SQLite lokal (
              <code>ruriru.db</code>), sedangkan API key disimpan aman di{" "}
              <strong>OS Keyring</strong> (tidak pernah dikirim balik ke UI).
            </p>
            <div className="dash-form-stack">
              <div className="dash-field">
                <span>LLM Provider</span>
                <CustomSelect
                  ariaLabel="LLM Provider"
                  value={settings.aiProvider}
                  onChange={(nextProvider) => {
                    const nextPreset = getProviderPreset(nextProvider);
                    const patch: Partial<PetOverlaySettings> = {
                      aiProvider: nextProvider,
                    };
                    if (isKnownDefaultEndpoint(settings.ollamaEndpoint)) {
                      patch.ollamaEndpoint = nextPreset.defaultEndpoint;
                    }
                    if (isKnownDefaultModel(settings.model)) {
                      patch.model = nextPreset.defaultModel;
                    }
                    patchPetSettings(patch);
                    setConnectionTestResult(null);
                  }}
                  options={[
                    { value: "Ollama (Lokal)", label: "Ollama (Lokal)" },
                    { value: "OpenAI Compatible", label: "OpenAI Compatible" },
                    { value: "Google Gemini", label: "Google Gemini" },
                    { value: "Anthropic Claude", label: "Anthropic Claude" },
                    { value: "OpenRouter", label: "OpenRouter" },
                  ]}
                />
              </div>
              <label className="dash-field">
                <span>Endpoint URL</span>
                <input
                  type="text"
                  value={settings.ollamaEndpoint}
                  placeholder={providerPreset.endpointPlaceholder}
                  onChange={(e) => {
                    patchPetSettings({ ollamaEndpoint: e.target.value });
                    setConnectionTestResult(null);
                  }}
                />
              </label>
              <label className="dash-field">
                <span>Model ({providerPreset.id})</span>
                <input
                  type="text"
                  value={settings.model}
                  placeholder={providerPreset.modelPlaceholder}
                  onChange={(e) => patchPetSettings({ model: e.target.value })}
                />
              </label>
              <div className="dash-chip-grid">
                {providerPreset.suggestedModels.map((presetModel) => (
                  <button
                    key={presetModel}
                    type="button"
                    className={`dash-chip-btn ${
                      settings.model === presetModel ? "is-active" : ""
                    }`}
                    onClick={() => patchPetSettings({ model: presetModel })}
                  >
                    {presetModel}
                  </button>
                ))}
              </div>
              <label className="dash-field">
                <span>
                  API Key{" "}
                  {providerPreset.requiresApiKey
                    ? pick("(Wajib untuk Cloud)", "(Required for Cloud)", "（クラウド必須）")
                    : pick("(Opsional untuk Lokal / Custom)", "(Optional for Local / Custom)", "（ローカル任意）")}
                </span>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="password"
                    style={{ flex: 1 }}
                    value={apiKeyDraft}
                    onChange={(e) => {
                      setApiKeyDraft(e.target.value);
                      setConnectionTestResult(null);
                    }}
                    placeholder={
                      hasApiKey
                        ? pick(
                            "•••••••• (Tersimpan di OS Keyring — ketik untuk ganti)",
                            "•••••••• (Saved in OS Keyring — type to replace)",
                            "••••••••（OS キーリングに保存済み — 上書き入力可）",
                          )
                        : providerPreset.id === "Google Gemini"
                          ? "AIza••••••••••••••••"
                          : "sk-••••••••••••••••"
                    }
                  />
                  <button
                    type="button"
                    className="dash-btn-primary"
                    disabled={!apiKeyDraft.trim()}
                    onClick={() => {
                      const trimmed = apiKeyDraft.trim();
                      if (!trimmed) return;
                      patchPetSettings({ apiKey: trimmed });
                      setApiKeyDraft("");
                      showToast(
                        pick(
                          "API Key disimpan ke OS Keyring",
                          "API Key saved to OS Keyring",
                          "API キーを OS キーリングに保存しました",
                        ),
                      );
                    }}
                  >
                    {pick("Simpan Key", "Save Key", "保存")}
                  </button>
                  {hasApiKey && (
                    <button
                      type="button"
                      className="dash-btn-danger"
                      onClick={async () => {
                        await clearStoredApiKey();
                        setApiKeyDraft("");
                        setConnectionTestResult(null);
                        showToast(
                          pick(
                            "API Key dihapus dari OS Keyring",
                            "API Key cleared from OS Keyring",
                            "API キーを削除しました",
                          ),
                        );
                      }}
                    >
                      {pick("Hapus", "Clear", "削除")}
                    </button>
                  )}
                </div>
              </label>

              <div className="dash-row-actions">
                <button
                  type="button"
                  className="dash-btn-primary"
                  disabled={isTestingConnection}
                  onClick={async () => {
                    setIsTestingConnection(true);
                    setConnectionTestResult(null);
                    try {
                      const result = await testAiConnection({
                        provider: settings.aiProvider,
                        endpoint: settings.ollamaEndpoint,
                        apiKey: apiKeyDraft.trim() || settings.apiKey,
                      });
                      setConnectionTestResult(result);
                    } finally {
                      setIsTestingConnection(false);
                    }
                  }}
                >
                  {isTestingConnection
                    ? pick("Menguji koneksi...", "Testing connection...", "接続テスト中...")
                    : `${pick("Tes Koneksi", "Test Connection", "接続テスト")} ${providerPreset.id}`}
                </button>
              </div>

              {connectionTestResult && (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: `1px solid ${
                      connectionTestResult.ok
                        ? "rgba(34, 197, 94, 0.35)"
                        : "rgba(239, 68, 68, 0.35)"
                    }`,
                    background: connectionTestResult.ok
                      ? "rgba(34, 197, 94, 0.1)"
                      : "rgba(239, 68, 68, 0.1)",
                    fontSize: 12.5,
                  }}
                >
                  <div
                    style={{
                      fontWeight: 600,
                      marginBottom: connectionTestResult.models.length > 0 ? 8 : 0,
                    }}
                  >
                    {connectionTestResult.ok ? "✅ " : "❌ "}
                    {connectionTestResult.message}
                  </div>
                  {connectionTestResult.models.length > 0 && (
                    <div>
                      <div className="dash-muted" style={{ marginBottom: 6 }}>
                        Klik model untuk langsung memilih:
                      </div>
                      <div className="dash-chip-grid">
                        {connectionTestResult.models.slice(0, 15).map((modelName) => (
                          <button
                            key={modelName}
                            type="button"
                            className={`dash-chip-btn ${
                              settings.model === modelName ? "is-active" : ""
                            }`}
                            onClick={() => {
                              patchPetSettings({ model: modelName });
                              showToast(`Model dipilih: ${modelName}`);
                            }}
                          >
                            {modelName}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {chatSubTab === "memory" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="dash-card">
            <div className="dash-card-head-row" style={{ marginBottom: 8 }}>
              <div>
                <h3 style={{ margin: 0 }}>
                  {pick("Ringkasan Percakapan Bergulir", "Rolling Conversation Summary", "会話の自動要約")}
                </h3>
                <p className="dash-muted" style={{ margin: "4px 0 0" }}>
                  {pick(
                    `Ringkasan otomatis per karakter dari percakapan terakhir (${chatMessages.length} pesan sesi ini).`,
                    `Automatic per-character summary from recent chats (${chatMessages.length} messages this session).`,
                    `最近の会話からのキャラクター別自動要約（このセッション ${chatMessages.length} 件）。`,
                  )}
                </p>
              </div>
              {memorySummary && (
                <button
                  type="button"
                  className="dash-btn-secondary"
                  onClick={async () => {
                    if (!inTauri) return;
                    await invoke("memory_clear_summary", {
                      templateId: activeTemplateId,
                    });
                    setMemorySummary(null);
                    showToast(pick("Ringkasan percakapan dihapus", "Conversation summary cleared", "会話要約をクリアしました"));
                  }}
                >
                  {pick("Hapus Ringkasan", "Clear Summary", "要約をクリア")}
                </button>
              )}
            </div>
            {memorySummary?.summary ? (
              <pre
                style={{
                  margin: 0,
                  whiteSpace: "pre-wrap",
                  fontSize: 12,
                  padding: "10px 12px",
                  borderRadius: 8,
                  background: "var(--surface-input)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                {memorySummary.summary}
              </pre>
            ) : (
              <p className="dash-muted" style={{ margin: 0, fontSize: 12.5 }}>
                {pick(
                  "Belum ada ringkasan bergulir untuk karakter ini. Mulai chat agar terbentuk otomatis.",
                  "No rolling summary for this character yet. Start chatting to generate it automatically.",
                  "このキャラクターの要約はまだありません。チャットを始めると自動生成されます。",
                )}
              </p>
            )}
          </div>

          <div className="dash-card">
            <h3>
              {pick("Fakta Memori Karakter", "Character Memory Facts", "キャラクター記憶ファクト")} ({memoryFacts.length})
            </h3>
            <p className="dash-muted" style={{ marginBottom: 10 }}>
              {pick(
                "Fakta diekstrak otomatis secara asinkron dari obrolan (nama, kesukaan, latar belakang) atau bisa ditambah/hapus manual.",
                "Facts are extracted asynchronously from chats (name, preferences, background) or can be added/deleted manually.",
                "会話から自動的にファクト（名前・好み・背景）を抽出します。手動での追加・削除も可能です。",
              )}
            </p>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input
                type="text"
                value={newFactDraft}
                onChange={(e) => setNewFactDraft(e.target.value)}
                placeholder={pick(
                  "Tambah fakta manual (mis. User suka teh hijau hangat)...",
                  "Add a manual fact (e.g. User likes warm green tea)...",
                  "手動ファクトを追加（例: ユーザーは温かい緑茶が好き）...",
                )}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="dash-btn-primary"
                disabled={!newFactDraft.trim() || !inTauri}
                onClick={async () => {
                  const text = newFactDraft.trim();
                  if (!text || !inTauri) return;
                  const created = await invoke<MemoryFactItem>("memory_add_fact", {
                    templateId: activeTemplateId,
                    fact: text,
                    category: "manual",
                  });
                  setMemoryFacts((prev) => [created, ...prev]);
                  setNewFactDraft("");
                  showToast(pick("Fakta memori ditambahkan", "Memory fact added", "ファクトを追加しました"));
                }}
              >
                {pick("+ Tambah", "+ Add", "+ 追加")}
              </button>
            </div>

            {memoryFacts.length === 0 ? (
              <p className="dash-muted" style={{ margin: 0, fontSize: 12.5 }}>
                {pick(
                  "Belum ada fakta tersimpan untuk karakter ini.",
                  "No memory facts saved for this character yet.",
                  "このキャラクターの記憶ファクトはまだありません。",
                )}
              </p>
            ) : (
              <div className="dash-toggle-list">
                {memoryFacts.map((item) => (
                  <div key={item.id} className="dash-switch-row" style={{ gap: 10 }}>
                    <div style={{ flex: 1 }}>
                      <strong>{item.fact}</strong>
                      <small>{item.category}</small>
                    </div>
                    <button
                      type="button"
                      className="dash-btn-danger"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      onClick={async () => {
                        if (!inTauri) return;
                        await invoke("memory_delete_fact", { id: item.id });
                        setMemoryFacts((prev) => prev.filter((f) => f.id !== item.id));
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {chatSubTab === "persona" && (
        <div className="dash-card">
          <div className="dash-card-head-row">
            <div>
              <h3 style={{ margin: 0 }}>
                Persona Aktif: {settings.personaPayload.identity.name} ({settings.personaPayload.identity.archetype})
              </h3>
              <p className="dash-muted" style={{ margin: "4px 0 0" }}>
                {settings.personaPayload.identity.role} • {settings.personaPayload.personality.core_traits.join(", ")}
              </p>
            </div>
            <button
              type="button"
              className="dash-btn-primary"
              onClick={onOpenPersonaTab}
            >
              Buka Tab Persona &amp; Sifat
            </button>
          </div>
          <p className="dash-muted" style={{ margin: 0 }}>
            Pengaturan lengkap Character Profile, sifat, gaya bicara, contoh dialog, dan JSON
            payload tersedia di tab khusus <strong>Persona &amp; Sifat</strong> di sidebar kiri.
          </p>
        </div>
      )}

      {chatSubTab === "reactions" && (() => {
        const rx = settings.reactions;
        const patchReactions = (patch: Partial<ReactionSettings>) => {
          patchPetSettings({ reactions: { ...rx, ...patch } });
        };
        const testReminderBubble = (label: string, message: string) => {
          if (inTauri) {
            void emit(PET_EVENTS.TEST_REMINDER, { label, message }).catch(() => {});
          }
          showToast(`Mengirim bubble pengingat "${label}" ke pet`);
        };

        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="dash-card">
              <h3>Auto Reaksi Karakter (Tersimpan di SQLite)</h3>
              <div className="dash-toggle-list">
                <label className="dash-switch-row">
                  <div>
                    <strong>
                      {pick(
                        "Reaksi Interaksi Pakai AI (Tap, Drag, Hold, Elus)",
                        "AI-Generated Interaction Reactions (Tap, Drag, Hold, Headpat)",
                        "インタラクション反応をAIで生成（タップ・ドラッグ・なでなで）",
                      )}
                    </strong>
                    <small>
                      {pick(
                        "Aktifkan agar dialog saat disentuh/diangkat/dielus di-generate AI sesuai persona aktif (ada cooldown 4.5 detik). Nonaktif = pakai dialog preset ringan.",
                        "When enabled, tap/drag/hold/headpat replies are generated dynamically using the active persona (4.5s cooldown). Off = lightweight local preset.",
                        "ONにすると、タッチやなでなでの返答を現在のペルソナでAI生成します（4.5秒クールダウン）。OFF＝軽量ローカル定型文。",
                      )}
                    </small>
                  </div>
                  <input
                    type="checkbox"
                    checked={rx.aiInteractionEnabled}
                    onChange={(e) => patchReactions({ aiInteractionEnabled: e.target.checked })}
                  />
                </label>
                <label className="dash-switch-row">
                  <div>
                    <strong>Reaksi saat diangkat / drag (Atas, Bawah, Kiri, Kanan)</strong>
                    <small>Ekspresi kaget + dialog sesuai arah gerakan saat pet dipindahkan</small>
                  </div>
                  <input
                    type="checkbox"
                    checked={rx.dragReactionEnabled}
                    onChange={(e) => patchReactions({ dragReactionEnabled: e.target.checked })}
                  />
                </label>
                <label className="dash-switch-row">
                  <div>
                    <strong>Reaksi saat dielus kepala / dipegang tahan</strong>
                    <small>Gosok area kepala untuk elus, atau tahan klik &gt; 0.5 detik untuk pegang</small>
                  </div>
                  <input
                    type="checkbox"
                    checked={rx.petHoldReactionEnabled}
                    onChange={(e) => patchReactions({ petHoldReactionEnabled: e.target.checked })}
                  />
                </label>
                <label className="dash-switch-row">
                  <div>
                    <strong>Sapaan otomatis saat aplikasi dibuka</strong>
                    <small>Menyapa dengan ekspresi ramah begitu karakter selesai dimuat</small>
                  </div>
                  <input
                    type="checkbox"
                    checked={rx.startupGreetingEnabled}
                    onChange={(e) => patchReactions({ startupGreetingEnabled: e.target.checked })}
                  />
                </label>
              </div>
            </div>

            <div className="dash-card">
              <h3>Timer Pengingat (Bubble Khusus Pengingat)</h3>
              <p className="dash-muted" style={{ marginBottom: 12 }}>
                Saat timer aktif berbunyi, karakter menampilkan bubble khusus berwarna kuning-amber
                agar mudah dibedakan dari obrolan biasa.
              </p>

              <div className="dash-toggle-list" style={{ marginBottom: 14 }}>
                <div className="dash-switch-row" style={{ flexWrap: "wrap", gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <strong>Pengingat Istirahat &amp; Peregangan</strong>
                    <small>Setiap {rx.restIntervalMinutes} menit</small>
                  </div>
                  <div className="dash-row-actions">
                    <input
                      type="number"
                      min={5}
                      max={240}
                      value={rx.restIntervalMinutes}
                      onChange={(e) =>
                        patchReactions({
                          restIntervalMinutes: Math.max(5, Math.min(240, Number(e.target.value) || 45)),
                        })
                      }
                      style={{ width: 64, padding: "4px 8px", borderRadius: 6 }}
                      aria-label="Interval istirahat (menit)"
                    />
                    <span className="dash-muted" style={{ fontSize: 12 }}>mnt</span>
                    <button
                      type="button"
                      className="dash-btn-secondary"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      onClick={() =>
                        testReminderBubble(
                          "Istirahat & Peregangan",
                          `Sudah ${rx.restIntervalMinutes} menit nih~ Yuk istirahat sebentar, lemaskan bahu dan mata kamu!`,
                        )
                      }
                    >
                      Tes
                    </button>
                    <input
                      type="checkbox"
                      checked={rx.restReminderEnabled}
                      onChange={(e) => patchReactions({ restReminderEnabled: e.target.checked })}
                    />
                  </div>
                </div>

                <div className="dash-switch-row" style={{ flexWrap: "wrap", gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <strong>Pengingat Minum Air</strong>
                    <small>Setiap {rx.waterIntervalMinutes} menit</small>
                  </div>
                  <div className="dash-row-actions">
                    <input
                      type="number"
                      min={5}
                      max={240}
                      value={rx.waterIntervalMinutes}
                      onChange={(e) =>
                        patchReactions({
                          waterIntervalMinutes: Math.max(5, Math.min(240, Number(e.target.value) || 30)),
                        })
                      }
                      style={{ width: 64, padding: "4px 8px", borderRadius: 6 }}
                      aria-label="Interval minum air (menit)"
                    />
                    <span className="dash-muted" style={{ fontSize: 12 }}>mnt</span>
                    <button
                      type="button"
                      className="dash-btn-secondary"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      onClick={() =>
                        testReminderBubble(
                          "Minum Air",
                          "Waktunya minum air putih dulu ya~ Biar tetap fokus dan nggak dehidrasi!",
                        )
                      }
                    >
                      Tes
                    </button>
                    <input
                      type="checkbox"
                      checked={rx.waterReminderEnabled}
                      onChange={(e) => patchReactions({ waterReminderEnabled: e.target.checked })}
                    />
                  </div>
                </div>
              </div>

              <h3 style={{ marginTop: 8 }}>Pengingat Custom (Atur Sendiri)</h3>
              <div className="dash-form-stack" style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    type="text"
                    value={newReminderLabel}
                    onChange={(e) => setNewReminderLabel(e.target.value)}
                    placeholder="Judul (misal: Istirahat Mata)"
                    style={{ flex: 1, minWidth: 150 }}
                  />
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={newReminderMinutes}
                    onChange={(e) =>
                      setNewReminderMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 30)))
                    }
                    style={{ width: 84 }}
                    aria-label="Interval custom (menit)"
                  />
                  <span className="dash-muted" style={{ alignSelf: "center", fontSize: 12 }}>
                    menit
                  </span>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    type="text"
                    value={newReminderMsg}
                    onChange={(e) => setNewReminderMsg(e.target.value)}
                    placeholder="Pesan pengingat yang diucapkan karakter..."
                    style={{ flex: 1, minWidth: 200 }}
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
                      showToast(`Pengingat "${item.label}" ditambahkan`);
                    }}
                  >
                    + Tambah
                  </button>
                </div>
              </div>

              {rx.customReminders.length === 0 ? (
                <p className="dash-muted" style={{ fontSize: 12 }}>
                  Belum ada pengingat custom. Tambahkan di atas sesuai kebutuhanmu.
                </p>
              ) : (
                <div className="dash-toggle-list">
                  {rx.customReminders.map((item) => (
                    <div key={item.id} className="dash-switch-row" style={{ flexWrap: "wrap", gap: 8 }}>
                      <div style={{ flex: 1, minWidth: 180 }}>
                        <strong>
                          {item.label} ({item.intervalMinutes} mnt)
                        </strong>
                        <small>{item.message}</small>
                      </div>
                      <div className="dash-row-actions">
                        <button
                          type="button"
                          className="dash-btn-secondary"
                          style={{ padding: "4px 10px", fontSize: 12 }}
                          onClick={() => testReminderBubble(item.label, item.message)}
                        >
                          Tes
                        </button>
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
    </section>
  );
}
export default ChatTab;
