import { useState } from "react";
import type { PetOverlaySettings } from "../App";
import type { UiTranslations } from "../utils/i18n";
import {
  clearTemplateChatMessagesSQLite,
  compileSystemPromptFromPayload,
  getLocalizedPresetPayload,
  PERSONA_PROMPTS,
  type AiResponseLanguage,
  type CharacterTemplateItem,
  type CustomPersonaItem,
  type PersonaMode,
  type PersonaPayload,
  type ProfilePersonaSource,
} from "../utils/storage";

function createBlankPersonaPayload(): PersonaPayload {
  return {
    persona_id: "",
    identity: { name: "", role: "", archetype: "Custom" },
    personality: { core_traits: [], dere_triggers: [], tsun_triggers: [] },
    speech_style: {
      language: "id-ID",
      tone: "",
      pronouns: { self: "aku", user: "kamu" },
      catchphrases: [],
      constraints: [],
    },
    example_dialogue: [],
    temperature: 0.75,
    maxTokens: 256,
    greetingMessage: "",
  };
}

function slugifyId(input: string, fallback: string): string {
  const s = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return s || fallback;
}

type PersonaSubTab = "traits" | "json";

interface TagListEditorProps {
  label: string;
  hint?: string;
  items: string[];
  placeholder: string;
  addLabel?: string;
  emptyLabel?: string;
  onChange: (next: string[]) => void;
}

function TagListEditor({
  label,
  hint,
  items,
  placeholder,
  addLabel = "+ Tambah",
  emptyLabel = "Belum ada item.",
  onChange,
}: TagListEditorProps) {
  const [draft, setDraft] = useState("");

  const addItem = () => {
    const val = draft.trim();
    if (!val || items.includes(val)) return;
    onChange([...items, val]);
    setDraft("");
  };

  return (
    <div className="dash-card">
      <h3 style={{ marginBottom: hint ? 4 : 10 }}>{label}</h3>
      {hint && (
        <p className="dash-muted" style={{ marginBottom: 10 }}>
          {hint}
        </p>
      )}
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addItem();
            }
          }}
          placeholder={placeholder}
          style={{
            flex: 1,
            padding: "7px 10px",
            borderRadius: 8,
            border: "1px solid var(--border-subtle)",
            background: "var(--surface-input)",
            color: "inherit",
            fontSize: 12.5,
          }}
        />
        <button
          type="button"
          className="dash-btn-secondary"
          disabled={!draft.trim()}
          onClick={addItem}
        >
          {addLabel}
        </button>
      </div>
      {items.length === 0 ? (
        <p className="dash-muted" style={{ fontSize: 12, margin: 0 }}>
          {emptyLabel}
        </p>
      ) : (
        <div className="dash-chip-grid">
          {items.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="dash-chip-btn"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "default" }}
            >
              <span>{item}</span>
              <button
                type="button"
                aria-label={`Hapus ${item}`}
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#f87171",
                  cursor: "pointer",
                  padding: 0,
                  fontSize: 13,
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

interface PersonaTabProps {
  t: UiTranslations;
  language?: string;
  title: string;
  settings: PetOverlaySettings;
  patchPetSettings: (patch: Partial<PetOverlaySettings>) => void;
  showToast: (msg: string) => void;
}

function getPersonaCopy(language = "Indonesia") {
  if (language === "English") {
    return {
      modeTitle: "Agent Persona Mode",
      modeOff: "OFF (Model Default)",
      modeProfile: "Character Profile",
      modeOffDesc:
        "No persona override: the model uses its built-in personality / Modelfile. Reply language still follows AI Language settings.",
      modeProfileDesc:
        "Managed from one Character Profile flow (choose No Persona, Short Raw Prompt, or Persona Builder) with isolated chat history per profile.",
      badgeOff: "Model Default (Persona OFF)",
      badgeUnselected: "Character Profile (None selected)",
      addProfile: "Add Character Profile",
      editProfile: "Edit Character Profile",
      importOpen: "Import JSON Pack",
      importClose: "Close Import",
      importBtn: "Import Profile",
      fieldName: "Character Name",
      phName: "e.g. Chocola",
      fieldModel: "LLM Model (Optional)",
      phModel: "Blank = follow active model",
      fieldLang: "Response Language",
      langAuto: "Auto (Follow model/user)",
      fieldTts: "TTS Voice (Optional)",
      phTts: "e.g. gpt-sovits:chocola",
      fieldBackstory: "Backstory / Short Lore (Optional)",
      phBackstory: "e.g. Eldest catgirl at La Soleil",
      sourceTitle: "Persona Source for This Profile",
      srcNone: "No Persona (Model Default)",
      srcRaw: "Short Prompt (Raw)",
      srcBuilder: "Use Persona Builder",
      srcNoneDesc:
        "No Persona: this profile sends no system prompt override—purely follows the model's weights / Modelfile.",
      srcRawPh: "Exact system prompt for this model (e.g. You are Chocola from NEKOPARA...)",
      builderLabel: "Choose Global Persona Style (Reusable)",
      builderHint:
        "Name & Backstory come from the Character Profile above, while speech style & traits come from the selected Global Persona",
      cancel: "Cancel",
      saveChanges: "Save Changes",
      saveProfile: "+ Save Profile",
      listTitle: "Character Profiles",
      listEmpty: "No Character Profiles yet. Add one above or import a JSON pack.",
      noneSummary: "(No Persona — Model Default)",
      emptyPrompt: "(Empty prompt)",
      active: "Active",
      use: "Use",
      resetContext: "Reset Context",
      resetContextTitle: "Clear LLM chat history for this profile only",
      edit: "Edit",
      remove: "Delete",
    };
  }
  if (language === "日本語") {
    return {
      modeTitle: "エージェント ペルソナモード",
      modeOff: "OFF (モデル標準)",
      modeProfile: "キャラクタープロファイル",
      modeOffDesc:
        "ペルソナ上書きなし：モデル固有の性格 / Modelfile をそのまま使います。言語は AI 言語設定に従います。",
      modeProfileDesc:
        "1つのプロファイルで管理（ペルソナなし / 簡易プロンプト / ビルダーを選択可能）。会話履歴はプロファイルごとに分離されます。",
      badgeOff: "モデル標準 (ペルソナ OFF)",
      badgeUnselected: "プロファイル未選択",
      addProfile: "キャラクタープロファイル追加",
      editProfile: "プロファイルを編集",
      importOpen: "JSON パック読込",
      importClose: "閉じる",
      importBtn: "インポート",
      fieldName: "キャラクター名",
      phName: "例: ショコラ",
      fieldModel: "LLM モデル（任意）",
      phModel: "空欄 = 現在のモデルを使用",
      fieldLang: "応答言語",
      langAuto: "自動（モデル/ユーザーに合わせる）",
      fieldTts: "TTS 音声（任意）",
      phTts: "例: gpt-sovits:chocola",
      fieldBackstory: "背景設定 / ロア（任意）",
      phBackstory: "例: ラ・ソレイユの長女猫娘",
      sourceTitle: "このプロファイルのペルソナ設定",
      srcNone: "ペルソナなし（モデル標準）",
      srcRaw: "簡易プロンプト（Raw）",
      srcBuilder: "ペルソナビルダーを使用",
      srcNoneDesc:
        "ペルソナなし：システムプロンプトを上書きせず、モデルの重み / Modelfile に従います。",
      srcRawPh: "このモデル用のシステムプロンプト（例: You are Chocola from NEKOPARA...）",
      builderLabel: "グローバル ペルソナスタイル（再利用可能）",
      builderHint:
        "名前と背景は上のプロファイルから、口調と性格は選択したグローバルペルソナから組み合わされます",
      cancel: "キャンセル",
      saveChanges: "変更を保存",
      saveProfile: "+ プロファイルを保存",
      listTitle: "キャラクタープロファイル一覧",
      listEmpty: "プロファイルがまだありません。上から追加または JSON をインポートしてください。",
      noneSummary: "（ペルソナなし — モデル標準）",
      emptyPrompt: "（プロンプト空）",
      active: "有効",
      use: "使用",
      resetContext: "履歴リセット",
      resetContextTitle: "このプロファイルの会話履歴のみをクリア",
      edit: "編集",
      remove: "削除",
    };
  }
  return {
    modeTitle: "Mode Personifikasi Agent",
    modeOff: "OFF (Default Model)",
    modeProfile: "Character Profile",
    modeOffDesc:
      "Tidak memaksakan persona: model menggunakan kepribadian / Modelfile bawaannya sendiri. Bahasa respons tetap mengikuti pengaturan Bahasa AI.",
    modeProfileDesc:
      "Semua diatur dari 1 jalur Character Profile (pilih Tanpa Persona, Prompt Singkat Raw, atau Persona Builder) dengan history chat terisolasi per profile.",
    badgeOff: "Default Model (Persona OFF)",
    badgeUnselected: "Character Profile (Belum dipilih)",
    addProfile: "Tambah Character Profile",
    editProfile: "Edit Character Profile",
    importOpen: "Import JSON Pack",
    importClose: "Tutup Import",
    importBtn: "Import Template",
    fieldName: "Nama Karakter",
    phName: "mis. Chocola",
    fieldModel: "Model LLM (Opsional)",
    phModel: "Kosong = ikut model aktif",
    fieldLang: "Bahasa Balasan",
    langAuto: "Auto (Ikut model/user)",
    fieldTts: "TTS Voice (Opsional)",
    phTts: "mis. gpt-sovits:chocola",
    fieldBackstory: "Backstory / Lore Singkat (Opsional)",
    phBackstory: "mis. Catgirl tertua di La Soleil",
    sourceTitle: "Sumber Persona untuk Profile Ini",
    srcNone: "Tanpa Persona (Default Model)",
    srcRaw: "Prompt Singkat (Raw)",
    srcBuilder: "Pakai Persona Builder",
    srcNoneDesc:
      "Tanpa Persona: profile ini tidak mengirim system prompt override—murni mengikuti bobot/Modelfile modelnya.",
    srcRawPh: "System prompt persis untuk model ini (mis. You are Chocola from NEKOPARA...)",
    builderLabel: "Pilih Gaya Global Persona (Reusable)",
    builderHint:
      "Nama & Backstory diambil dari Character Profile di atas, sedangkan gaya bicara & sifat diambil dari Global Persona",
    cancel: "Batal",
    saveChanges: "Simpan Perubahan",
    saveProfile: "+ Simpan Profile",
    listTitle: "Daftar Character Profile",
    listEmpty: "Belum ada Character Profile. Tambahkan di atas atau import JSON pack.",
    noneSummary: "(Tanpa Persona — Default Model)",
    emptyPrompt: "(Prompt kosong)",
    active: "Aktif",
    use: "Pakai",
    resetContext: "Reset Context",
    resetContextTitle: "Bersihkan riwayat chat LLM khusus untuk profile ini",
    edit: "Edit",
    remove: "Hapus",
  };
}

export function PersonaTab({
  t,
  language = "Indonesia",
  title,
  settings,
  patchPetSettings,
  showToast,
}: PersonaTabProps) {
  const c = getPersonaCopy(language);
  const [mainTab, setMainTab] = useState<"profiles" | "styles">("profiles");
  const [subTab, setSubTab] = useState<PersonaSubTab>("traits");
  const [styleDraft, setStyleDraft] = useState<PersonaPayload>(() =>
    createBlankPersonaPayload(),
  );

  // Unified character profile editor state
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplName, setTplName] = useState("");
  const [tplBackstory, setTplBackstory] = useState("");
  const [tplModel, setTplModel] = useState("");
  const [tplLang, setTplLang] = useState<AiResponseLanguage>("auto");
  const [tplTtsVoice, setTplTtsVoice] = useState("");
  const [tplPersonaSource, setTplPersonaSource] = useState<ProfilePersonaSource>("builder");
  const [tplArchetype, setTplArchetype] = useState<string>("Custom");
  const [tplPrompt, setTplPrompt] = useState("");
  const [tplPayload, setTplPayload] = useState<PersonaPayload>(() =>
    createBlankPersonaPayload(),
  );
  const [importJsonDraft, setImportJsonDraft] = useState("");
  const [showImportBox, setShowImportBox] = useState(false);
  const [newStyleName, setNewStyleName] = useState("");

  const activeMode: PersonaMode =
    settings.personaMode ?? (settings.personaPluginEnabled ? "builder" : "off");

  const setPersonaMode = (mode: PersonaMode) => {
    patchPetSettings({
      personaMode: mode,
      personaPluginEnabled: mode !== "off",
      historyResetAt: Date.now(),
    });
    const labels: Record<PersonaMode, string> = {
      off: "Mode Default Model aktif (Persona OFF)",
      template: "Mode Character Profile aktif",
      builder: "Mode Character Profile aktif",
    };
    showToast(labels[mode]);
  };

  const resetTemplateForm = () => {
    setEditingTplId(null);
    setTplName("");
    setTplBackstory("");
    setTplModel("");
    setTplLang("auto");
    setTplTtsVoice("");
    setTplPersonaSource("builder");
    setTplArchetype("Custom");
    setTplPrompt("");
    setTplPayload(createBlankPersonaPayload());
  };

  const resolveArchetypePayload = (
    arch: string,
    fallback: PersonaPayload,
    langOverride: AiResponseLanguage = tplLang,
  ): PersonaPayload => {
    if (arch === "Custom") {
      return createBlankPersonaPayload();
    }
    const customMatch = settings.customPersonas.find(
      (cp) => cp.id === arch || cp.name === arch,
    );
    if (customMatch?.payload) return customMatch.payload;
    if (PERSONA_PROMPTS[arch]) return getLocalizedPresetPayload(arch, langOverride);
    return fallback;
  };

  const buildEffectiveDraftPayload = (
    base: PersonaPayload,
    nameVal: string,
    backstoryVal: string,
    archVal: string,
  ): PersonaPayload => {
    const cleanName = nameVal.trim();
    const cleanRole = backstoryVal.trim();
    const cleanArch = base.identity.archetype.trim() || archVal;
    return {
      ...base,
      persona_id: `${slugifyId(cleanName, "character")}_${slugifyId(cleanArch, "custom")}`,
      identity: {
        ...base.identity,
        name: cleanName || base.identity.name || "Character",
        role: cleanRole || base.identity.role,
        archetype: cleanArch,
      },
    };
  };

  const pp = buildEffectiveDraftPayload(tplPayload, tplName, tplBackstory, tplArchetype);

  const updatePayload = (next: PersonaPayload) => {
    setTplPayload(next);
  };

  const handleSaveTemplate = () => {
    const name = tplName.trim();
    if (!name) return;
    const effectivePrompt = tplPersonaSource === "raw" ? tplPrompt : "";
    const embeddedPayload: PersonaPayload | undefined =
      tplPersonaSource === "builder" ? pp : undefined;

    if (editingTplId) {
      const nextList = settings.characterTemplates.map((tpl) =>
        tpl.id === editingTplId
          ? {
              ...tpl,
              name,
              backstory: tplBackstory.trim(),
              llmModel: tplModel.trim(),
              responseLanguage: tplLang,
              ttsVoice: tplTtsVoice.trim(),
              personaSource: tplPersonaSource,
              personaArchetype: tplPersonaSource === "builder" ? tplArchetype : "",
              systemPrompt: effectivePrompt,
              personaPayload: embeddedPayload,
            }
          : tpl,
      );
      patchPetSettings({ characterTemplates: nextList });
      showToast(`Profile "${name}" diperbarui`);
    } else {
      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      let id = slug || "profile";
      let n = 2;
      while (settings.characterTemplates.some((t) => t.id === id)) {
        id = `${slug || "profile"}-${n++}`;
      }
      const created: CharacterTemplateItem = {
        id,
        name,
        backstory: tplBackstory.trim(),
        enabled: true,
        llmModel: tplModel.trim(),
        personaSource: tplPersonaSource,
        personaArchetype: tplPersonaSource === "builder" ? tplArchetype : "",
        systemPrompt: effectivePrompt,
        ...(embeddedPayload ? { personaPayload: embeddedPayload } : {}),
        responseLanguage: tplLang,
        ttsVoice: tplTtsVoice.trim(),
        live2dModelId: "",
      };
      patchPetSettings({
        characterTemplates: [...settings.characterTemplates, created],
        activeTemplateId: created.id,
        personaMode: "template",
        personaPluginEnabled: true,
      });
      showToast(`Profile "${name}" ditambahkan & diaktifkan`);
    }
    resetTemplateForm();
  };

  const handleEditTemplate = (tpl: CharacterTemplateItem) => {
    const nextSrc = tpl.personaSource ?? (tpl.systemPrompt.trim() ? "raw" : "none");
    const nextArch = tpl.personaArchetype || tpl.personaPayload?.identity.archetype || "Custom";
    setEditingTplId(tpl.id);
    setTplName(tpl.name);
    setTplBackstory(tpl.backstory || "");
    setTplModel(tpl.llmModel);
    setTplLang(tpl.responseLanguage);
    setTplTtsVoice(tpl.ttsVoice);
    setTplPersonaSource(nextSrc);
    setTplArchetype(nextArch);
    setTplPrompt(tpl.systemPrompt);
    setTplPayload(
      tpl.personaPayload ?? resolveArchetypePayload(nextArch, createBlankPersonaPayload()),
    );
  };

  const handleActivateTemplate = (tpl: CharacterTemplateItem) => {
    if (!tpl.enabled) return;
    patchPetSettings({
      personaMode: "template",
      personaPluginEnabled: true,
      activeTemplateId: tpl.id,
      aiResponseLanguage: tpl.responseLanguage,
      ...(tpl.llmModel ? { model: tpl.llmModel } : {}),
    });
    showToast(`Profile "${tpl.name}" aktif (context terisolasi per profile)`);
  };

  const handleResetProfileContext = (tpl: CharacterTemplateItem) => {
    patchPetSettings({
      profileHistoryResetAt: {
        ...(settings.profileHistoryResetAt ?? {}),
        [tpl.id]: Date.now(),
      },
    });
    void clearTemplateChatMessagesSQLite(tpl.id);
    showToast(`Context history untuk "${tpl.name}" dibersihkan`);
  };

  const handleToggleTemplateEnabled = (id: string, enabled: boolean) => {
    const nextList = settings.characterTemplates.map((tpl) =>
      tpl.id === id ? { ...tpl, enabled } : tpl,
    );
    patchPetSettings({
      characterTemplates: nextList,
      ...(!enabled && settings.activeTemplateId === id ? { activeTemplateId: null } : {}),
    });
  };

  const handleDeleteTemplate = (id: string) => {
    const nextList = settings.characterTemplates.filter((tpl) => tpl.id !== id);
    patchPetSettings({
      characterTemplates: nextList,
      ...(settings.activeTemplateId === id ? { activeTemplateId: null } : {}),
    });
    if (editingTplId === id) resetTemplateForm();
  };

  const handleImportTemplates = () => {
    try {
      const parsed = JSON.parse(importJsonDraft);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const existingIds = new Set(settings.characterTemplates.map((t) => t.id));
      const added: CharacterTemplateItem[] = [];
      for (const raw of arr) {
        if (!raw || typeof raw !== "object") continue;
        const name = typeof raw.name === "string" ? raw.name.trim() : "";
        if (!name) continue;
        const baseId =
          typeof raw.id === "string" && raw.id.trim()
            ? raw.id.trim()
            : name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "tpl";
        let id = baseId;
        let idx = 2;
        while (existingIds.has(id)) id = `${baseId}-${idx++}`;
        existingIds.add(id);
        const lang: AiResponseLanguage =
          raw.responseLanguage === "Indonesia" ||
          raw.responseLanguage === "English" ||
          raw.responseLanguage === "日本語" ||
          raw.responseLanguage === "auto"
            ? raw.responseLanguage
            : "auto";
        const sysPrompt = typeof raw.systemPrompt === "string" ? raw.systemPrompt : "";
        const src: ProfilePersonaSource =
          raw.personaSource === "none" ||
          raw.personaSource === "raw" ||
          raw.personaSource === "builder"
            ? raw.personaSource
            : sysPrompt.trim()
              ? "raw"
              : "none";
        added.push({
          id,
          name,
          backstory: typeof raw.backstory === "string" ? raw.backstory.trim() : "",
          enabled: raw.enabled !== false,
          llmModel: typeof raw.llmModel === "string" ? raw.llmModel.trim() : "",
          personaSource: src,
          personaArchetype:
            typeof raw.personaArchetype === "string" ? raw.personaArchetype.trim() : "",
          systemPrompt: sysPrompt,
          responseLanguage: lang,
          ttsVoice: typeof raw.ttsVoice === "string" ? raw.ttsVoice.trim() : "",
          live2dModelId: typeof raw.live2dModelId === "string" ? raw.live2dModelId.trim() : "",
        });
      }
      if (added.length === 0) {
        showToast("Tidak ada template valid di JSON");
        return;
      }
      patchPetSettings({
        characterTemplates: [...settings.characterTemplates, ...added],
      });
      setImportJsonDraft("");
      setShowImportBox(false);
      showToast(`${added.length} template berhasil di-import`);
    } catch {
      showToast("Format JSON tidak valid");
    }
  };

  const exportPayload = {
    persona_id: pp.persona_id,
    identity: pp.identity,
    response_language: tplLang,
    personality: {
      core_traits: pp.personality.core_traits,
    },
    speech_style: {
      tone: pp.speech_style.tone,
      pronouns: pp.speech_style.pronouns,
      constraints: pp.speech_style.constraints,
    },
    companion_runtime: {
      temperature: pp.temperature,
      maxTokens: pp.maxTokens,
    },
  };

  const activeTpl = settings.characterTemplates.find(
    (tpl) => tpl.id === settings.activeTemplateId && tpl.enabled,
  );

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h1>{title}</h1>
        <span className="dash-badge-live">
          {activeMode === "off"
            ? c.badgeOff
            : activeMode === "template"
              ? activeTpl
                ? `Profile: ${activeTpl.name}`
                : c.badgeUnselected
              : `${pp.identity.name} • ${pp.identity.archetype}`}
        </span>
      </div>

      <div className="dash-subtabs" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`dash-subtab ${mainTab === "profiles" ? "is-active" : ""}`}
          onClick={() => setMainTab("profiles")}
        >
          {language === "English"
            ? "Character Profiles"
            : language === "日本語"
              ? "キャラクター"
              : "Character Profiles"}
        </button>
        <button
          type="button"
          className={`dash-subtab ${mainTab === "styles" ? "is-active" : ""}`}
          onClick={() => setMainTab("styles")}
        >
          {language === "English"
            ? "Global Persona Styles"
            : language === "日本語"
              ? "グローバルスタイル"
              : "Global Persona Styles"}
        </button>
      </div>

      {mainTab === "profiles" && (
        <>
      {/* Mode Switcher: OFF / Character Profile */}
      <div className="dash-card" style={{ marginBottom: 14 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            marginBottom: 8,
          }}
        >
          <strong style={{ fontSize: 13.5 }}>{c.modeTitle}</strong>
          <div className="settings-seg">
            {(
              [
                ["off", c.modeOff],
                ["template", c.modeProfile],
              ] as Array<[PersonaMode, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                className={`settings-seg-btn ${(m === "template" ? activeMode !== "off" : activeMode === "off") ? "is-active" : ""}`}
                onClick={() => setPersonaMode(m)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="dash-muted" style={{ fontSize: 12, margin: 0 }}>
          {activeMode === "off" ? c.modeOffDesc : c.modeProfileDesc}
        </p>
      </div>

      {activeMode !== "off" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 14 }}>
          <div className="dash-card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h3 style={{ margin: 0 }}>
              {c.listTitle} ({settings.characterTemplates.length})
            </h3>
            {settings.characterTemplates.length === 0 ? (
              <p className="dash-muted" style={{ margin: 0, fontSize: 12 }}>
                {c.listEmpty}
              </p>
            ) : (
              settings.characterTemplates.map((tpl) => {
                const isActive = settings.activeTemplateId === tpl.id && tpl.enabled;
                return (
                  <div
                    key={tpl.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "8px 10px",
                      borderRadius: 8,
                      background: isActive
                        ? "var(--surface-selected)"
                        : "var(--surface-subtle)",
                      opacity: tpl.enabled ? 1 : 0.55,
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flex: 1,
                        minWidth: 0,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={tpl.enabled}
                        onChange={(e) => handleToggleTemplateEnabled(tpl.id, e.target.checked)}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>
                          {tpl.name}{" "}
                          <span style={{ opacity: 0.65, fontWeight: 400, fontSize: 11.5 }}>
                            [{tpl.responseLanguage}]
                            {tpl.llmModel ? ` • ${tpl.llmModel}` : ""}
                            {tpl.ttsVoice ? ` • ${tpl.ttsVoice}` : ""}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            opacity: 0.7,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={tpl.systemPrompt}
                        >
                          {tpl.personaSource === "none"
                            ? c.noneSummary
                            : tpl.personaSource === "builder"
                              ? `(${tpl.personaArchetype || tpl.personaPayload?.identity.archetype || "Custom"}${tpl.backstory ? ` • ${tpl.backstory}` : ""})`
                              : tpl.systemPrompt || c.emptyPrompt}
                        </div>
                      </div>
                    </label>

                    <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        className={isActive ? "dash-btn-primary" : "dash-btn-secondary"}
                        disabled={!tpl.enabled}
                        onClick={() => handleActivateTemplate(tpl)}
                      >
                        {isActive ? c.active : c.use}
                      </button>
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        onClick={() => handleResetProfileContext(tpl)}
                        title={c.resetContextTitle}
                      >
                        {c.resetContext}
                      </button>
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        onClick={() => handleEditTemplate(tpl)}
                      >
                        {c.edit}
                      </button>
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        onClick={() => handleDeleteTemplate(tpl.id)}
                      >
                        {c.remove}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="dash-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>
                {editingTplId ? c.editProfile : c.addProfile}
              </h3>
              <button
                type="button"
                className="dash-btn-secondary"
                onClick={() => setShowImportBox((v) => !v)}
              >
                {showImportBox ? c.importClose : c.importOpen}
              </button>
            </div>

            {showImportBox && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <textarea
                  rows={4}
                  className="dash-input"
                  placeholder='[{"name":"Chocola","llmModel":"nekopara-qwen2.5-3b","responseLanguage":"ja","ttsVoice":"gpt-sovits:chocola","systemPrompt":"You are Chocola..."}]'
                  value={importJsonDraft}
                  onChange={(e) => setImportJsonDraft(e.target.value)}
                />
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="dash-btn-primary"
                    onClick={handleImportTemplates}
                  >
                    {c.importBtn}
                  </button>
                </div>
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 10,
              }}
            >
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 600 }}>{c.fieldName}</span>
                <input
                  type="text"
                  className="dash-input"
                  placeholder={c.phName}
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 600 }}>{c.fieldModel}</span>
                <input
                  type="text"
                  className="dash-input"
                  placeholder={c.phModel}
                  value={tplModel}
                  onChange={(e) => setTplModel(e.target.value)}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 600 }}>{c.fieldLang}</span>
                <select
                  className="dash-input"
                  value={tplLang}
                  onChange={(e) => {
                    const nextLang = e.target.value as AiResponseLanguage;
                    setTplLang(nextLang);
                    if (tplPersonaSource === "builder" && tplArchetype !== "Custom") {
                      setTplPayload(
                        resolveArchetypePayload(
                          tplArchetype,
                          createBlankPersonaPayload(),
                          nextLang,
                        ),
                      );
                    }
                  }}
                >
                  <option value="auto">{c.langAuto}</option>
                  <option value="Indonesia">Indonesia</option>
                  <option value="English">English</option>
                  <option value="日本語">日本語</option>
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 600 }}>{c.fieldTts}</span>
                <input
                  type="text"
                  className="dash-input"
                  placeholder={c.phTts}
                  value={tplTtsVoice}
                  onChange={(e) => setTplTtsVoice(e.target.value)}
                />
              </label>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 600 }}>{c.fieldBackstory}</span>
              <input
                type="text"
                className="dash-input"
                placeholder={c.phBackstory}
                value={tplBackstory}
                onChange={(e) => setTplBackstory(e.target.value)}
              />
            </label>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 600 }}>{c.sourceTitle}</span>
              <div className="settings-seg">
                {(
                  [
                    ["none", c.srcNone],
                    ["raw", c.srcRaw],
                    ["builder", c.srcBuilder],
                  ] as Array<[ProfilePersonaSource, string]>
                ).map(([src, label]) => (
                  <button
                    key={src}
                    type="button"
                    className={`settings-seg-btn ${tplPersonaSource === src ? "is-active" : ""}`}
                    onClick={() => setTplPersonaSource(src)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {tplPersonaSource === "none" && (
              <p className="dash-muted" style={{ margin: 0, fontSize: 12 }}>
                {c.srcNoneDesc}
              </p>
            )}

            {tplPersonaSource === "raw" && (
              <textarea
                rows={3}
                className="dash-input"
                placeholder={c.srcRawPh}
                value={tplPrompt}
                onChange={(e) => setTplPrompt(e.target.value)}
              />
            )}

            {tplPersonaSource === "builder" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                  <span style={{ fontWeight: 600 }}>{c.builderLabel}</span>
                  <select
                    className="dash-input"
                    value={tplArchetype}
                    onChange={(e) => {
                      const nextArch = e.target.value;
                      setTplArchetype(nextArch);
                      setTplPayload(
                        resolveArchetypePayload(nextArch, createBlankPersonaPayload()),
                      );
                    }}
                  >
                    <option value="Custom">
                      {language === "English"
                        ? "Custom (Blank — Full Manual Control)"
                        : "Custom (Kosong — Atur Sendiri)"}
                    </option>
                    {Object.keys(PERSONA_PROMPTS).map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    {settings.customPersonas.map((cp) => (
                      <option key={cp.id} value={cp.id}>
                        ★ {cp.name}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="dash-muted" style={{ margin: 0, fontSize: 12 }}>
                  {language === "English"
                    ? "Tip: Write traits, tone, and rules in your chosen Response Language (or neutral English for cross-language styles) so LLM context stays clean."
                    : language === "日本語"
                      ? "ヒント：文脈の混在を防ぐため、性格や口調はResponse Languageと同じ言語（または英語）で記述するのがおすすめです。"
                      : "Tips Konteks AI: Tulis traits, tone, dan rules sesuai Response Language (atau gunakan English netral kalau style dipakai lintas bahasa) agar konteks model tidak campur."}
                </p>
              </div>
            )}

            {tplPersonaSource === "builder" && (
      <div style={{ marginTop: 6 }}>
      <div className="dash-subtabs">
        {(
          [
            ["traits", language === "English" ? "Traits & Tone" : language === "日本語" ? "性格・口調" : "Traits & Nada Bicara"],
            ["json", language === "English" ? "Prompt & JSON Preview" : language === "日本語" ? "プロンプト・JSON" : "Preview Prompt & JSON"],
          ] as Array<[PersonaSubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`dash-subtab ${subTab === id ? "is-active" : ""}`}
            onClick={() => setSubTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === "traits" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <TagListEditor
            label={language === "English" ? "Core Traits" : language === "日本語" ? "主な性格" : "Sifat Inti (Core Traits)"}
            hint={
              language === "English"
                ? "Core personality traits (e.g. caring, teasing, calm, perfectionist)."
                : language === "日本語"
                  ? "キャラクターの基本的な性格（例：明るい、照れ屋、穏やか）。"
                  : "Sifat inti karakter (mis. ceria, gengsi, tenang, perhatian)."
            }
            items={pp.personality.core_traits}
            placeholder={language === "English" ? "Add a trait..." : language === "日本語" ? "性格を追加..." : "Tambah sifat inti..."}
            addLabel={language === "English" ? "+ Add" : language === "日本語" ? "+ 追加" : "+ Tambah"}
            emptyLabel={language === "English" ? "No items yet." : language === "日本語" ? "まだ項目がありません。" : "Belum ada item."}
            onChange={(next) =>
              updatePayload({
                ...pp,
                personality: { ...pp.personality, core_traits: next },
              })
            }
          />

          <div className="dash-card">
            <h3>{language === "English" ? "Tone & Parameters" : language === "日本語" ? "口調・パラメータ" : "Nada Bicara & Parameter"}</h3>
            <div className="dash-grid-2">
              <label className="dash-field" style={{ gridColumn: "1 / -1" }}>
                <span>{language === "English" ? "Speaking Tone" : language === "日本語" ? "口調" : "Nada Bicara (Tone)"}</span>
                <input
                  type="text"
                  value={pp.speech_style.tone}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      speech_style: { ...pp.speech_style, tone: e.target.value },
                    })
                  }
                  placeholder={language === "English" ? "casual, warm, slightly teasing" : "kasual, hangat, sedikit usil"}
                />
              </label>
              <label className="dash-field">
                <span>{language === "English" ? "Self Pronoun" : language === "日本語" ? "一人称" : "Kata Ganti Diri"}</span>
                <input
                  type="text"
                  value={pp.speech_style.pronouns.self}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      speech_style: {
                        ...pp.speech_style,
                        pronouns: { ...pp.speech_style.pronouns, self: e.target.value },
                      },
                    })
                  }
                  placeholder={tplLang === "English" ? "I" : tplLang === "日本語" ? "私" : "aku"}
                />
              </label>
              <label className="dash-field">
                <span>{language === "English" ? "User Pronoun" : language === "日本語" ? "相手の呼び方" : "Kata Ganti User"}</span>
                <input
                  type="text"
                  value={pp.speech_style.pronouns.user}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      speech_style: {
                        ...pp.speech_style,
                        pronouns: { ...pp.speech_style.pronouns, user: e.target.value },
                      },
                    })
                  }
                  placeholder={tplLang === "English" ? "you" : tplLang === "日本語" ? "君" : "kamu"}
                />
              </label>
              <label className="dash-field">
                <span>Temperature ({pp.temperature.toFixed(2)})</span>
                <input
                  type="range"
                  min="0"
                  max="1.5"
                  step="0.05"
                  value={pp.temperature}
                  onChange={(e) =>
                    updatePayload({ ...pp, temperature: Number(e.target.value) })
                  }
                />
              </label>
              <label className="dash-field">
                <span>Max Tokens</span>
                <input
                  type="number"
                  min={64}
                  max={2048}
                  step={32}
                  value={pp.maxTokens}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      maxTokens: Math.max(64, Math.min(2048, Number(e.target.value) || 256)),
                    })
                  }
                />
              </label>
            </div>
          </div>

          <TagListEditor
            label={language === "English" ? "Boundaries / Rules (Optional)" : language === "日本語" ? "ルール・制約（任意）" : "Batasan / Aturan (Opsional)"}
            items={pp.speech_style.constraints}
            placeholder={language === "English" ? "e.g. Keep replies concise (1-3 sentences)" : language === "日本語" ? "例：返答は1〜3文で簡潔にする" : "Misal: Jaga balasan tetap ringkas (1-3 kalimat)"}
            addLabel={language === "English" ? "+ Add" : language === "日本語" ? "+ 追加" : "+ Tambah"}
            emptyLabel={language === "English" ? "No items yet." : language === "日本語" ? "まだ項目がありません。" : "Belum ada item."}
            onChange={(next) =>
              updatePayload({
                ...pp,
                speech_style: { ...pp.speech_style, constraints: next },
              })
            }
          />
        </div>
      )}

      {subTab === "json" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="dash-card">
            <div className="dash-card-head-row">
              <div>
                <h3 style={{ margin: 0 }}>System Prompt Terkompilasi ({pp.identity.name})</h3>
                <p className="dash-muted" style={{ margin: "4px 0 0" }}>
                  Otomatis terupdate dari form karakter ini dan dikirim ke AI saat chat.
                </p>
              </div>
            </div>
            <label className="dash-field">
              <textarea
                rows={7}
                readOnly
                value={compileSystemPromptFromPayload(pp, tplLang)}
              />
            </label>
          </div>

          <div className="dash-card">
            <div className="dash-card-head-row">
              <h3 style={{ margin: 0 }}>JSON Payload Preview</h3>
              <button
                type="button"
                className="dash-btn-secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(JSON.stringify(exportPayload, null, 2));
                    showToast("JSON Payload disalin ke clipboard");
                  } catch {
                    showToast("Gagal menyalin JSON Payload");
                  }
                }}
              >
                {t.labels.copyJson}
              </button>
            </div>
            <pre
              style={{
                margin: 0,
                padding: 12,
                borderRadius: 10,
                background: "#0b0f17",
                color: "#93c5fd",
                border: "1px solid var(--border-subtle)",
                fontSize: 11.5,
                overflowX: "auto",
              }}
            >
              {JSON.stringify(exportPayload, null, 2)}
            </pre>
          </div>
        </div>
      )}
      </div>
      )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
              {editingTplId && (
                <button
                  type="button"
                  className="dash-btn-secondary"
                  onClick={resetTemplateForm}
                >
                  {c.cancel}
                </button>
              )}
              <button
                type="button"
                className="dash-btn-primary"
                disabled={!tplName.trim()}
                onClick={handleSaveTemplate}
              >
                {editingTplId ? c.saveChanges : c.saveProfile}
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {mainTab === "styles" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="dash-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <h3 style={{ margin: "0 0 4px" }}>
                {language === "English"
                  ? "Create Global Persona Style"
                  : language === "日本語"
                    ? "グローバルスタイル作成"
                    : "Buat Global Persona Style"}
              </h3>
              <p className="dash-muted" style={{ margin: 0, fontSize: 12 }}>
                {language === "English"
                  ? "Tip: Write traits, tone, and rules in your target Response Language (or neutral English for cross-language styles) so LLM context stays clean."
                  : language === "日本語"
                    ? "ヒント：文脈の混在を防ぐため、性格や口調はResponse Languageと同じ言語（または英語）で記述するのがおすすめです。"
                    : "Tips Konteks AI: Tulis traits, tone, dan rules sesuai Response Language (atau gunakan English netral kalau style dipakai lintas bahasa) agar konteks model tidak campur."}
              </p>
            </div>

            <label className="dash-field">
              <span>
                {language === "English"
                  ? "Style Name"
                  : language === "日本語"
                    ? "スタイル名"
                    : "Nama Style"}
              </span>
              <input
                type="text"
                value={newStyleName}
                onChange={(e) => setNewStyleName(e.target.value)}
                placeholder={
                  language === "English"
                    ? "e.g. Kuudere, Sarcastic, Big Sister..."
                    : language === "日本語"
                      ? "例：クーデレ、お姉さん..."
                      : "Mis. Kuudere, Santai, Kakak Perhatian..."
                }
              />
            </label>

            <TagListEditor
              label={language === "English" ? "Core Traits" : language === "日本語" ? "主な性格" : "Sifat Inti (Core Traits)"}
              items={styleDraft.personality.core_traits}
              placeholder={language === "English" ? "Add a trait..." : language === "日本語" ? "性格を追加..." : "Tambah sifat inti..."}
              addLabel={language === "English" ? "+ Add" : language === "日本語" ? "+ 追加" : "+ Tambah"}
              emptyLabel={language === "English" ? "No items yet." : language === "日本語" ? "まだ項目がありません。" : "Belum ada item."}
              onChange={(next) =>
                setStyleDraft({
                  ...styleDraft,
                  personality: { ...styleDraft.personality, core_traits: next },
                })
              }
            />

            <div className="dash-grid-2">
              <label className="dash-field" style={{ gridColumn: "1 / -1" }}>
                <span>{language === "English" ? "Speaking Tone" : language === "日本語" ? "口調" : "Nada Bicara (Tone)"}</span>
                <input
                  type="text"
                  value={styleDraft.speech_style.tone}
                  onChange={(e) =>
                    setStyleDraft({
                      ...styleDraft,
                      speech_style: { ...styleDraft.speech_style, tone: e.target.value },
                    })
                  }
                  placeholder={language === "English" ? "cool, concise, quietly caring" : "kalem, singkat, diam-diam perhatian"}
                />
              </label>
              <label className="dash-field">
                <span>{language === "English" ? "Self Pronoun" : language === "日本語" ? "一人称" : "Kata Ganti Diri"}</span>
                <input
                  type="text"
                  value={styleDraft.speech_style.pronouns.self}
                  onChange={(e) =>
                    setStyleDraft({
                      ...styleDraft,
                      speech_style: {
                        ...styleDraft.speech_style,
                        pronouns: { ...styleDraft.speech_style.pronouns, self: e.target.value },
                      },
                    })
                  }
                />
              </label>
              <label className="dash-field">
                <span>{language === "English" ? "User Pronoun" : language === "日本語" ? "相手の呼び方" : "Kata Ganti User"}</span>
                <input
                  type="text"
                  value={styleDraft.speech_style.pronouns.user}
                  onChange={(e) =>
                    setStyleDraft({
                      ...styleDraft,
                      speech_style: {
                        ...styleDraft.speech_style,
                        pronouns: { ...styleDraft.speech_style.pronouns, user: e.target.value },
                      },
                    })
                  }
                />
              </label>
              <label className="dash-field">
                <span>Temperature ({styleDraft.temperature.toFixed(2)})</span>
                <input
                  type="range"
                  min="0"
                  max="1.5"
                  step="0.05"
                  value={styleDraft.temperature}
                  onChange={(e) =>
                    setStyleDraft({ ...styleDraft, temperature: Number(e.target.value) })
                  }
                />
              </label>
              <label className="dash-field">
                <span>Max Tokens</span>
                <input
                  type="number"
                  min={64}
                  max={2048}
                  step={32}
                  value={styleDraft.maxTokens}
                  onChange={(e) =>
                    setStyleDraft({
                      ...styleDraft,
                      maxTokens: Math.max(64, Math.min(2048, Number(e.target.value) || 256)),
                    })
                  }
                />
              </label>
            </div>

            <TagListEditor
              label={language === "English" ? "Boundaries / Rules (Optional)" : language === "日本語" ? "ルール・制約（任意）" : "Batasan / Aturan (Opsional)"}
              items={styleDraft.speech_style.constraints}
              placeholder={language === "English" ? "e.g. Keep replies concise (1-3 sentences)" : language === "日本語" ? "例：返答は1〜3文で簡潔にする" : "Misal: Jaga balasan tetap ringkas (1-3 kalimat)"}
              addLabel={language === "English" ? "+ Add" : language === "日本語" ? "+ 追加" : "+ Tambah"}
              emptyLabel={language === "English" ? "No items yet." : language === "日本語" ? "まだ項目がありません。" : "Belum ada item."}
              onChange={(next) =>
                setStyleDraft({
                  ...styleDraft,
                  speech_style: { ...styleDraft.speech_style, constraints: next },
                })
              }
            />

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="dash-btn-primary"
                disabled={!newStyleName.trim()}
                onClick={() => {
                  const styleName = newStyleName.trim();
                  if (!styleName) return;
                  const stylePayload: PersonaPayload = {
                    ...styleDraft,
                    persona_id: "",
                    identity: { name: "", role: "", archetype: styleName },
                  };
                  const item: CustomPersonaItem = {
                    id: `style-${Date.now()}`,
                    name: styleName,
                    prompt: compileSystemPromptFromPayload(stylePayload, tplLang),
                    payload: stylePayload,
                  };
                  patchPetSettings({
                    customPersonas: [...settings.customPersonas, item],
                  });
                  setNewStyleName("");
                  setStyleDraft(createBlankPersonaPayload());
                  showToast(
                    language === "English"
                      ? `Global style "${styleName}" saved`
                      : `Style "${styleName}" disimpan`,
                  );
                }}
              >
                {language === "English"
                  ? "+ Save Global Style"
                  : language === "日本語"
                    ? "+ スタイル保存"
                    : "+ Simpan Global Style"}
              </button>
            </div>
          </div>

          <div className="dash-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h3 style={{ margin: 0 }}>
              {language === "English"
                ? `Saved Global Styles (${settings.customPersonas.length})`
                : language === "日本語"
                  ? `保存済みスタイル (${settings.customPersonas.length})`
                  : `Daftar Global Style (${settings.customPersonas.length})`}
            </h3>
            {settings.customPersonas.length === 0 ? (
              <p className="dash-muted" style={{ margin: 0, fontSize: 12 }}>
                {language === "English"
                  ? "No custom global styles saved yet. Create one above."
                  : language === "日本語"
                    ? "保存済みのスタイルはまだありません。"
                    : "Belum ada Global Style custom. Buat di form atas."}
              </p>
            ) : (
              <div className="dash-toggle-list">
                {settings.customPersonas.map((cp) => (
                  <div key={cp.id} className="dash-switch-row" style={{ gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 180 }}>
                      <strong>★ {cp.name}</strong>
                      <small>
                        {cp.payload
                          ? cp.payload.personality.core_traits.slice(0, 4).join(", ") ||
                            cp.payload.speech_style.tone
                          : cp.prompt.slice(0, 75)}
                      </small>
                    </div>
                    <div className="dash-row-actions">
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        style={{ padding: "4px 10px", fontSize: 12 }}
                        onClick={() => {
                          setMainTab("profiles");
                          setTplPersonaSource("builder");
                          setTplArchetype(cp.id);
                          setTplPayload(cp.payload ?? createBlankPersonaPayload());
                        }}
                      >
                        {c.use}
                      </button>
                      <button
                        type="button"
                        className="dash-btn-danger"
                        style={{ padding: "4px 10px", fontSize: 12 }}
                        onClick={() => {
                          patchPetSettings({
                            customPersonas: settings.customPersonas.filter(
                              (x) => x.id !== cp.id,
                            ),
                          });
                          if (tplArchetype === cp.id) {
                            setTplArchetype("Custom");
                          }
                          showToast(
                            language === "English"
                              ? `Style "${cp.name}" deleted`
                              : `Style "${cp.name}" dihapus`,
                          );
                        }}
                      >
                        {c.remove}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
