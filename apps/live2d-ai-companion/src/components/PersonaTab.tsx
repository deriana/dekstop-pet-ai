import { useState } from "react";
import type { PetOverlaySettings } from "../App";
import type { UiTranslations } from "../utils/i18n";
import {
  clearTemplateChatMessagesSQLite,
  compileSystemPromptFromPayload,
  PERSONA_PRESET_PAYLOADS,
  PERSONA_PROMPTS,
  type AiResponseLanguage,
  type CharacterTemplateItem,
  type CustomPersonaItem,
  type PersonaMode,
  type PersonaPayload,
  type ProfilePersonaSource,
} from "../utils/storage";

type PersonaSubTab = "identity" | "traits" | "speech" | "json";

interface TagListEditorProps {
  label: string;
  hint?: string;
  items: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
}

function TagListEditor({
  label,
  hint,
  items,
  placeholder,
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
          + Tambah
        </button>
      </div>
      {items.length === 0 ? (
        <p className="dash-muted" style={{ fontSize: 12, margin: 0 }}>
          Belum ada item.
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
  const [subTab, setSubTab] = useState<PersonaSubTab>("identity");
  const [newPresetName, setNewPresetName] = useState("");
  const [newExUser, setNewExUser] = useState("");
  const [newExAssistant, setNewExAssistant] = useState("");

  // Template editor state
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [tplName, setTplName] = useState("");
  const [tplBackstory, setTplBackstory] = useState("");
  const [tplModel, setTplModel] = useState("");
  const [tplLang, setTplLang] = useState<AiResponseLanguage>("auto");
  const [tplTtsVoice, setTplTtsVoice] = useState("");
  const [tplPersonaSource, setTplPersonaSource] = useState<ProfilePersonaSource>("raw");
  const [tplArchetype, setTplArchetype] = useState<string>("Playful");
  const [tplPrompt, setTplPrompt] = useState("");
  const [importJsonDraft, setImportJsonDraft] = useState("");
  const [showImportBox, setShowImportBox] = useState(false);

  const pp = settings.personaPayload;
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
      builder: "Mode Persona Builder aktif",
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
    setTplPersonaSource("raw");
    setTplArchetype("Playful");
    setTplPrompt("");
  };

  const resolveArchetypePayload = (
    arch: string,
    fallback: PersonaPayload,
  ): PersonaPayload => {
    const customMatch = settings.customPersonas.find(
      (cp) => cp.id === arch || cp.name === arch,
    );
    return customMatch?.payload ?? PERSONA_PRESET_PAYLOADS[arch] ?? fallback;
  };

  const syncBuilderToArchetype = (
    arch: string,
    nameOverride?: string,
    roleOverride?: string,
    existingPayload?: PersonaPayload,
  ) => {
    const base = existingPayload ?? resolveArchetypePayload(arch, pp);
    const merged: PersonaPayload = {
      ...base,
      identity: {
        ...base.identity,
        ...(nameOverride?.trim() ? { name: nameOverride.trim() } : {}),
        ...(roleOverride?.trim() ? { role: roleOverride.trim() } : {}),
      },
    };
    patchPetSettings({
      personaPreset: arch,
      personaPayload: merged,
      systemPrompt: compileSystemPromptFromPayload(merged),
    });
  };

  const handleSaveTemplate = () => {
    const name = tplName.trim();
    if (!name) return;
    const effectivePrompt = tplPersonaSource === "raw" ? tplPrompt : "";
    const embeddedPayload: PersonaPayload | undefined =
      tplPersonaSource === "builder"
        ? {
            ...settings.personaPayload,
            identity: {
              ...settings.personaPayload.identity,
              name,
              ...(tplBackstory.trim() ? { role: tplBackstory.trim() } : {}),
            },
          }
        : undefined;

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
    const nextArch = tpl.personaArchetype || "Playful";
    setEditingTplId(tpl.id);
    setTplName(tpl.name);
    setTplBackstory(tpl.backstory || "");
    setTplModel(tpl.llmModel);
    setTplLang(tpl.responseLanguage);
    setTplTtsVoice(tpl.ttsVoice);
    setTplPersonaSource(nextSrc);
    setTplArchetype(nextArch);
    setTplPrompt(tpl.systemPrompt);
    if (nextSrc === "builder") {
      syncBuilderToArchetype(nextArch, tpl.name, tpl.backstory, tpl.personaPayload);
    }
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

  const updatePayload = (next: PersonaPayload) => {
    patchPetSettings({
      personaPayload: next,
      systemPrompt: compileSystemPromptFromPayload(next),
    });
  };

  const applyCustomPreset = (cp: CustomPersonaItem) => {
    patchPetSettings({
      personaPreset: cp.name,
      systemPrompt: cp.prompt,
      ...(cp.payload ? { personaPayload: cp.payload } : {}),
    });
  };

  const exportPayload = {
    persona_id: pp.persona_id,
    identity: pp.identity,
    personality: pp.personality,
    speech_style: pp.speech_style,
    example_dialogue: pp.example_dialogue,
    companion_runtime: {
      temperature: pp.temperature,
      maxTokens: pp.maxTokens,
      greetingMessage: pp.greetingMessage,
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
                  onChange={(e) => setTplLang(e.target.value as AiResponseLanguage)}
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
                      syncBuilderToArchetype(nextArch, tplName, tplBackstory);
                    }}
                  >
                    {Object.keys(PERSONA_PROMPTS).map((p) => (
                      <option key={p} value={p}>
                        {p} (Global Preset)
                      </option>
                    ))}
                    {settings.customPersonas.map((cp) => (
                      <option key={cp.id} value={cp.id}>
                        ★ {cp.name} (Custom Global)
                      </option>
                    ))}
                  </select>
                </label>
                <p className="dash-muted" style={{ margin: 0, fontSize: 12 }}>
                  {c.builderHint} &quot;{tplArchetype}&quot;.
                </p>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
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
                              ? `(Global Persona: ${tpl.personaArchetype || tpl.personaPayload?.identity.archetype || "Custom"}${tpl.backstory ? ` • ${tpl.backstory}` : ""})`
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
        </div>
      )}

      {activeMode !== "off" && tplPersonaSource === "builder" && (
      <div style={{ marginTop: 14 }}>
      <div className="dash-subtabs">
        {(
          [
            ["identity", t.personaSubtabs.identity],
            ["traits", t.personaSubtabs.traits],
            ["speech", t.personaSubtabs.speech],
            ["json", t.personaSubtabs.json],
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

      {subTab === "identity" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="dash-card">
            <h3 style={{ marginBottom: 4 }}>
              {language === "English"
                ? `Personality Details — ${tplName.trim() || activeTpl?.name || "Character"} (${tplArchetype})`
                : language === "日本語"
                  ? `性格詳細 — ${tplName.trim() || activeTpl?.name || "キャラクター"} (${tplArchetype})`
                  : `Detail Kepribadian — ${tplName.trim() || activeTpl?.name || "Karakter"} (${tplArchetype})`}
            </h3>
            <p className="dash-muted" style={{ fontSize: 12, marginTop: 0, marginBottom: 12 }}>
              {language === "English"
                ? "Changes here apply directly to the character profile above (no duplicate name/preset needed)."
                : language === "日本語"
                  ? "ここでの変更は上のキャラクタープロフィールに直接反映されます。"
                  : "Perubahan di bawah ini langsung dipakai oleh Character Profile di atas (nama & preset mengikuti pilihan di atas)."}
            </p>

            <div className="dash-grid-2">
              <label className="dash-field">
                <span>{language === "English" ? "Role" : "Peran (Role)"}</span>
                <input
                  type="text"
                  value={pp.identity.role}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      identity: { ...pp.identity, role: e.target.value },
                    })
                  }
                  placeholder="Asisten AI & Teman Ngoding"
                />
              </label>
              <label className="dash-field">
                <span>Archetype (identity.archetype)</span>
                <input
                  type="text"
                  value={pp.identity.archetype}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      identity: { ...pp.identity, archetype: e.target.value },
                    })
                  }
                  placeholder="Tsundere / Kuudere / Playful"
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

            <label className="dash-field" style={{ marginTop: 12 }}>
              <span>Sapaan Pembuka (Startup Greeting)</span>
              <input
                type="text"
                value={pp.greetingMessage}
                onChange={(e) => updatePayload({ ...pp, greetingMessage: e.target.value })}
              />
            </label>
          </div>

          <div className="dash-card">
            <h3>Simpan sebagai Preset Custom</h3>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              <input
                type="text"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                placeholder="Nama preset baru (misal: Aira Tsundere)..."
                style={{
                  flex: 1,
                  minWidth: 200,
                  padding: "7px 10px",
                  borderRadius: 8,
                  border: "1px solid var(--border-subtle)",
                  background: "var(--surface-input)",
                  color: "inherit",
                }}
              />
              <button
                type="button"
                className="dash-btn-primary"
                disabled={!newPresetName.trim()}
                onClick={() => {
                  const name = newPresetName.trim();
                  const compiled = compileSystemPromptFromPayload(pp);
                  const item: CustomPersonaItem = {
                    id: `persona-${Date.now()}`,
                    name,
                    prompt: compiled,
                    payload: pp,
                  };
                  patchPetSettings({
                    personaPreset: name,
                    systemPrompt: compiled,
                    customPersonas: [...settings.customPersonas, item],
                  });
                  setNewPresetName("");
                  showToast(`Persona "${name}" disimpan ke SQLite`);
                }}
              >
                {t.labels.savePreset}
              </button>
            </div>

            {settings.customPersonas.length > 0 && (
              <div className="dash-toggle-list">
                {settings.customPersonas.map((cp) => (
                  <div key={cp.id} className="dash-switch-row" style={{ gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 180 }}>
                      <strong>★ {cp.name}</strong>
                      <small>
                        {cp.payload
                          ? `${cp.payload.identity.name} (${cp.payload.identity.archetype}) • ${cp.payload.personality.core_traits.slice(0, 3).join(", ")}`
                          : cp.prompt.slice(0, 75)}
                      </small>
                    </div>
                    <div className="dash-row-actions">
                      <button
                        type="button"
                        className="dash-btn-secondary"
                        style={{ padding: "4px 10px", fontSize: 12 }}
                        onClick={() => applyCustomPreset(cp)}
                      >
                        {t.common.use}
                      </button>
                      <button
                        type="button"
                        className="dash-btn-danger"
                        style={{ padding: "4px 10px", fontSize: 12 }}
                        onClick={() => {
                          patchPetSettings({
                            customPersonas: settings.customPersonas.filter((x) => x.id !== cp.id),
                          });
                          showToast(`Persona "${cp.name}" dihapus`);
                        }}
                      >
                        {t.common.delete}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === "traits" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <TagListEditor
            label="Sifat Inti (personality.core_traits)"
            hint="Karakteristik utama kepribadian, misal: ketus, gampang gengsi, perfeksionis, diam-diam peduli."
            items={pp.personality.core_traits}
            placeholder="Tambah sifat inti..."
            onChange={(next) =>
              updatePayload({
                ...pp,
                personality: { ...pp.personality, core_traits: next },
              })
            }
          />
          <TagListEditor
            label="Pemicu Mode Ramah / Peduli (personality.dere_triggers)"
            hint="Situasi yang membuat karakter melunak atau lebih perhatian."
            items={pp.personality.dere_triggers}
            placeholder="Misal: user begadang atau kelelahan..."
            onChange={(next) =>
              updatePayload({
                ...pp,
                personality: { ...pp.personality, dere_triggers: next },
              })
            }
          />
          <TagListEditor
            label="Pemicu Mode Ketus / Gengsi (personality.tsun_triggers)"
            hint="Situasi yang memicu respons tajam, defensif, atau menggoda balik."
            items={pp.personality.tsun_triggers}
            placeholder="Misal: user menanyakan hal dasar..."
            onChange={(next) =>
              updatePayload({
                ...pp,
                personality: { ...pp.personality, tsun_triggers: next },
              })
            }
          />
        </div>
      )}

      {subTab === "speech" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="dash-card">
            <h3>Gaya Bahasa (speech_style)</h3>
            <div className="dash-grid-2">
              <label className="dash-field">
                <span>Bahasa (speech_style.language)</span>
                <input
                  type="text"
                  value={pp.speech_style.language}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      speech_style: { ...pp.speech_style, language: e.target.value },
                    })
                  }
                  placeholder="id-ID"
                />
              </label>
              <label className="dash-field">
                <span>Nada Bicara (speech_style.tone)</span>
                <input
                  type="text"
                  value={pp.speech_style.tone}
                  onChange={(e) =>
                    updatePayload({
                      ...pp,
                      speech_style: { ...pp.speech_style, tone: e.target.value },
                    })
                  }
                  placeholder="kasual, tajam, sedikit defensif"
                />
              </label>
              <label className="dash-field">
                <span>Kata Ganti Diri (pronouns.self)</span>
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
                  placeholder="aku"
                />
              </label>
              <label className="dash-field">
                <span>Kata Ganti User (pronouns.user)</span>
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
                  placeholder="kamu"
                />
              </label>
            </div>
          </div>

          <TagListEditor
            label="Kalimat Khas (speech_style.catchphrases)"
            items={pp.speech_style.catchphrases}
            placeholder="Misal: Bukan karena aku peduli ya!"
            onChange={(next) =>
              updatePayload({
                ...pp,
                speech_style: { ...pp.speech_style, catchphrases: next },
              })
            }
          />

          <TagListEditor
            label="Batasan Gaya Bicara (speech_style.constraints)"
            items={pp.speech_style.constraints}
            placeholder="Misal: Jangan gunakan bahasa formal seperti customer service"
            onChange={(next) =>
              updatePayload({
                ...pp,
                speech_style: { ...pp.speech_style, constraints: next },
              })
            }
          />

          <div className="dash-card">
            <h3>Contoh Dialog (example_dialogue)</h3>
            <div className="dash-form-stack" style={{ marginBottom: 12 }}>
              <label className="dash-field">
                <span>Pesan User</span>
                <input
                  type="text"
                  value={newExUser}
                  onChange={(e) => setNewExUser(e.target.value)}
                  placeholder="Bantu cek kenapa kode ini error."
                />
              </label>
              <label className="dash-field">
                <span>Balasan Assistant</span>
                <textarea
                  rows={2}
                  value={newExAssistant}
                  onChange={(e) => setNewExAssistant(e.target.value)}
                  placeholder="Hah? Gini doang masa gak kelihatan sih?..."
                />
              </label>
              <div>
                <button
                  type="button"
                  className="dash-btn-secondary"
                  disabled={!newExUser.trim() || !newExAssistant.trim()}
                  onClick={() => {
                    updatePayload({
                      ...pp,
                      example_dialogue: [
                        ...pp.example_dialogue,
                        { user: newExUser.trim(), assistant: newExAssistant.trim() },
                      ],
                    });
                    setNewExUser("");
                    setNewExAssistant("");
                  }}
                >
                  + Tambah Contoh Dialog
                </button>
              </div>
            </div>

            {pp.example_dialogue.map((ex, idx) => (
              <div
                key={idx}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--border-subtle)",
                  marginBottom: 8,
                  fontSize: 12.5,
                }}
              >
                <div style={{ marginBottom: 4 }}>
                  <strong>User:</strong> {ex.user}
                </div>
                <div style={{ marginBottom: 6 }}>
                  <strong>{pp.identity.name}:</strong> {ex.assistant}
                </div>
                <button
                  type="button"
                  className="dash-btn-danger"
                  style={{ padding: "3px 8px", fontSize: 11 }}
                  onClick={() =>
                    updatePayload({
                      ...pp,
                      example_dialogue: pp.example_dialogue.filter((_, i) => i !== idx),
                    })
                  }
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "json" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="dash-card">
            <div className="dash-card-head-row">
              <div>
                <h3 style={{ margin: 0 }}>System Prompt Terkompilasi</h3>
                <p className="dash-muted" style={{ margin: "4px 0 0" }}>
                  Generate otomatis dari seluruh payload sifat di atas, atau edit manual.
                </p>
              </div>
              <button
                type="button"
                className="dash-btn-primary"
                onClick={() => {
                  const compiled = compileSystemPromptFromPayload(pp);
                  patchPetSettings({ systemPrompt: compiled });
                  showToast("System Prompt di-generate dari Persona Payload");
                }}
              >
                {t.labels.generatePrompt}
              </button>
            </div>
            <label className="dash-field">
              <textarea
                rows={6}
                value={settings.systemPrompt}
                onChange={(e) => patchPetSettings({ systemPrompt: e.target.value })}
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
    </section>
  );
}
