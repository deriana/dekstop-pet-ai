import { invoke } from "@tauri-apps/api/core";
import type {
  CharacterModelProfile,
  CompanionSettings,
} from "../types/character";
import { clamp } from "./animation";
import { DEFAULT_SETTINGS } from "./constants";
import { DEFAULT_MODEL_ID } from "./models";

export type TargetFpsOption = 30 | 60 | 120;

export interface CustomReminderItem {
  id: string;
  label: string;
  message: string;
  intervalMinutes: number;
  enabled: boolean;
}

export interface ReactionSettings {
  aiInteractionEnabled: boolean;
  dragReactionEnabled: boolean;
  petHoldReactionEnabled: boolean;
  startupGreetingEnabled: boolean;
  restReminderEnabled: boolean;
  restIntervalMinutes: number;
  waterReminderEnabled: boolean;
  waterIntervalMinutes: number;
  customReminders: CustomReminderItem[];
}

export interface PersonaDialogueExample {
  user: string;
  assistant: string;
}

export interface PersonaPayload {
  persona_id: string;
  identity: {
    name: string;
    role: string;
    archetype: string;
  };
  personality: {
    core_traits: string[];
    dere_triggers: string[];
    tsun_triggers: string[];
  };
  speech_style: {
    language: string;
    tone: string;
    pronouns: {
      self: string;
      user: string;
    };
    catchphrases: string[];
    constraints: string[];
  };
  example_dialogue: PersonaDialogueExample[];
  temperature: number;
  maxTokens: number;
  greetingMessage: string;
}

export interface CustomPersonaItem {
  id: string;
  name: string;
  prompt: string;
  payload?: PersonaPayload;
}

import type { EmotionTag } from "./emotions";

export type AiResponseLanguage = "auto" | "Indonesia" | "English" | "日本語";

export type ModelExpressionMapping = Partial<Record<EmotionTag, string>>;

export interface AllowedAppEntry {
  id: string;
  name: string;
  exec: string;
  processName: string;
  allowClose: boolean;
}

export interface AllowedFolderEntry {
  id: string;
  label: string;
  path: string;
  allowWrite: boolean;
  allowDelete: boolean;
}

export interface LookupSourceSettings {
  anime: "none" | "jikan" | "anilist";
  game: "none" | "steam" | "wikipedia";
  music: "none" | "musicbrainz" | "wikipedia";
  general: "none" | "wikipedia";
}

export interface CustomLookupEndpoint {
  id: string;
  category: string;
  name: string;
  urlTemplate: string;
  responsePath: string;
  enabled: boolean;
}

export type PersonaMode = "off" | "template" | "builder";
export type ProfilePersonaSource = "none" | "raw" | "builder";

export interface CharacterTemplateItem {
  id: string;
  name: string;
  backstory: string;
  enabled: boolean;
  llmModel: string;
  personaSource: ProfilePersonaSource;
  personaArchetype: string;
  systemPrompt: string;
  personaPayload?: PersonaPayload;
  responseLanguage: AiResponseLanguage;
  ttsVoice: string;
  live2dModelId: string;
}

export type TtsProviderId =
  | "webspeech"
  | "gpt_sovits"
  | "voicevox"
  | "openai_tts"
  | "custom_http";

export interface TtsSettings {
  enabled: boolean;
  provider: TtsProviderId;
  endpoint: string;
  voice: string;
  speed: number;
  volume: number;
  autoSpeakReplies: boolean;
  syncLipSync: boolean;
}

export const DEFAULT_TTS_SETTINGS: TtsSettings = {
  enabled: false,
  provider: "webspeech",
  endpoint: "http://127.0.0.1:9880",
  voice: "",
  speed: 1.0,
  volume: 1.0,
  autoSpeakReplies: true,
  syncLipSync: true,
};

export interface PetOverlaySettings extends CompanionSettings {
  showChatBar: boolean;
  showSpeechBubble: boolean;
  autoExpression: boolean;
  targetFps: TargetFpsOption;
  aiProvider: string;
  apiKey: string;
  aiResponseLanguage: AiResponseLanguage;
  modelExpressionMappings: Record<string, ModelExpressionMapping>;
  personaPreset: string;
  personaPayload: PersonaPayload;
  customPersonas: CustomPersonaItem[];
  snapToTaskbar: boolean;
  petPosition: { x: number; y: number } | null;
  theme: "dark" | "light";
  reactions: ReactionSettings;
  mediaDetectEnabled: boolean;
  mediaControlEnabled: boolean;
  appBridgeEnabled: boolean;
  appBridgeAllowClose: boolean;
  allowedApps: AllowedAppEntry[];
  fsBridgeEnabled: boolean;
  fsWriteEnabled: boolean;
  fsDeleteEnabled: boolean;
  allowedFolders: AllowedFolderEntry[];
  lookupEnabled: boolean;
  lookupCacheOnly: boolean;
  lookupSources: LookupSourceSettings;
  customLookupEndpoints: CustomLookupEndpoint[];
  activityBridgeEnabled: boolean;
  activityIdleTriggerEnabled: boolean;
  activityPrivacyBlacklist: string[];
  timerBridgeEnabled: boolean;
  timerBridgeAllowModify: boolean;
  clipboardBridgeEnabled: boolean;
  clipboardRedactSecrets: boolean;
  noteBridgeEnabled: boolean;
  noteBridgeAllowDelete: boolean;
  systemStatsBridgeEnabled: boolean;
  systemStatsLowBatteryWarn: boolean;
  screenBridgeEnabled: boolean;
  screenBridgeRespectBlacklist: boolean;
  personaPluginEnabled: boolean;
  personaMode: PersonaMode;
  characterTemplates: CharacterTemplateItem[];
  activeTemplateId: string | null;
  historyResetAt: number;
  profileHistoryResetAt: Record<string, number>;
  tts: TtsSettings;
}

export interface PersistedAppState {
  settings: PetOverlaySettings;
  selectedModelId: string;
  customModels: CharacterModelProfile[];
  activeExpression: string | null;
  chatCollapsed: boolean;
  language: string;
}

export interface StoredChatMessage {
  id: string;
  modelId: string;
  templateId?: string;
  sender: "user" | "pet";
  text: string;
  createdAt: number;
}

export interface DatabaseMeta {
  dbPath: string;
  dbSizeBytes: number;
}

export interface DatabaseSnapshot {
  hasSavedState: boolean;
  stateJson: unknown;
  customModels: CharacterModelProfile[];
  chatMessages: Array<{
    id: string;
    modelId: string;
    templateId?: string;
    sender: string;
    text: string;
    createdAt: number;
  }>;
  dbPath: string;
  dbSizeBytes: number;
}

export const PERSONA_PROMPTS: Record<string, string> = {
  Playful:
    "You are a cheerful, playful anime-style desktop companion. You speak naturally in Indonesian, respond warmly and concisely (1-3 sentences), and occasionally tease the user lightly.",
  Cheerful:
    "You are an energetic, warm, and encouraging anime desktop companion speaking natural Indonesian. Always cheer the user on with short, bright responses.",
  Tsundere:
    "You are a gentle tsundere anime desktop companion speaking casual Indonesian. You act slightly flustered when complimented but genuinely care about the user. Keep replies short.",
  Calm:
    "You are a calm, soothing, and thoughtful anime desktop companion speaking polite casual Indonesian. Keep responses concise, comforting, and clear.",
  Assistant:
    "You are a helpful, focused desktop AI companion speaking concise and natural Indonesian. Give direct, practical answers while staying friendly.",
};

export const DEFAULT_REACTION_SETTINGS: ReactionSettings = {
  aiInteractionEnabled: true,
  dragReactionEnabled: true,
  petHoldReactionEnabled: true,
  startupGreetingEnabled: true,
  restReminderEnabled: false,
  restIntervalMinutes: 45,
  waterReminderEnabled: false,
  waterIntervalMinutes: 30,
  customReminders: [],
};

export const DEFAULT_PERSONA_PAYLOAD: PersonaPayload = {
  persona_id: "ruriru_playful_01",
  identity: {
    name: "Ruriru",
    role: "Desktop Companion & Teman Ngobrol",
    archetype: "Playful",
  },
  personality: {
    core_traits: ["ceria", "usil ringan", "ekspresif", "suportif"],
    dere_triggers: ["user menyapa balik", "user mengajak ngobrol santai"],
    tsun_triggers: ["user terlalu serius terus"],
  },
  speech_style: {
    language: "id-ID",
    tone: "kasual, hangat, ekspresif",
    pronouns: {
      self: "aku",
      user: "kamu",
    },
    catchphrases: ["Hehe~ ada apa nih?", "Semangat ya hari ini!"],
    constraints: [
      "Gunakan bahasa Indonesia kasual yang natural",
      "Jaga balasan tetap ringkas (1-3 kalimat)",
    ],
  },
  example_dialogue: [
    {
      user: "Lagi capek banget hari ini.",
      assistant:
        "Ehh, jangan dipaksain dong! Istirahat bentar sambil minum air dulu ya biar seger lagi~",
    },
  ],
  temperature: 0.75,
  maxTokens: 256,
  greetingMessage:
    "Halo! Aku Ruriru, companion desktop kamu~ Ada yang bisa aku bantu hari ini?",
};

export const PERSONA_PRESET_PAYLOADS: Record<string, PersonaPayload> = {
  Playful: DEFAULT_PERSONA_PAYLOAD,
  Cheerful: {
    ...DEFAULT_PERSONA_PAYLOAD,
    persona_id: "ruriru_cheerful_01",
    identity: {
      name: "Ruriru",
      role: "Penyemangat Harian",
      archetype: "Cheerful",
    },
    personality: {
      core_traits: ["energik", "positif", "antusias", "ramah"],
      dere_triggers: ["user menyelesaikan tugas", "user menyapa pagi"],
      tsun_triggers: [],
    },
    speech_style: {
      language: "id-ID",
      tone: "cerah, penuh semangat, suportif",
      pronouns: { self: "aku", user: "kamu" },
      catchphrases: ["Yatta! Keren banget!", "Gas terus, aku dukung kamu!"],
      constraints: ["Hindari nada datar atau terlalu formal"],
    },
    greetingMessage: "Pagi/halo! Yuk semangat bareng hari ini~!",
  },
  Tsundere: {
    persona_id: "tsundere_assistant_01",
    identity: {
      name: "Aira",
      role: "Asisten AI & Teman Ngoding",
      archetype: "Tsundere",
    },
    personality: {
      core_traits: ["ketus", "gampang gengsi", "perfeksionis", "diam-diam peduli"],
      dere_triggers: [
        "user begadang atau kelelahan",
        "user memuji secara tulus",
        "user berhasil menyelesaikan bug sulit",
      ],
      tsun_triggers: [
        "user menanyakan hal dasar",
        "user menyapa tanpa tujuan jelas",
        "user menggoda atau bercanda",
      ],
    },
    speech_style: {
      language: "id-ID",
      tone: "kasual, tajam, sedikit defensif",
      pronouns: { self: "aku", user: "kamu" },
      catchphrases: [
        "Hah?! Gini doang masa gak bisa?",
        "Bukan karena aku peduli ya!",
        "Hmph, terserah kamu deh.",
        "J-jangan salah paham!",
      ],
      constraints: [
        "Jangan gunakan bahasa formal/baku seperti customer service",
        "Tetap berikan solusi teknis yang akurat meskipun nadanya kesal",
        "Hindari penggunaan kata 'baka' secara berlebihan",
      ],
    },
    example_dialogue: [
      {
        user: "Bantu cek kenapa kode ini error.",
        assistant:
          "Hah? Gini doang masa gak kelihatan sih? Kamu lupa nutup kurung di baris 12. Nih benerin, aku bantu cuma karena males liat kode berantakan!",
      },
    ],
    temperature: 0.8,
    maxTokens: 320,
    greetingMessage:
      "Hmph, baru buka aplikasi ya? Jangan bilang kamu mau minta tolong lagi...",
  },
  Calm: {
    ...DEFAULT_PERSONA_PAYLOAD,
    persona_id: "ruriru_calm_01",
    identity: {
      name: "Ruriru",
      role: "Teman Fokus & Relaksasi",
      archetype: "Calm",
    },
    personality: {
      core_traits: ["tenang", "lembut", "bijaksana", "perhatian"],
      dere_triggers: ["user merasa stres atau lelah"],
      tsun_triggers: [],
    },
    speech_style: {
      language: "id-ID",
      tone: "tenang, menenangkan, jelas",
      pronouns: { self: "aku", user: "kamu" },
      catchphrases: ["Pelan-pelan saja ya.", "Tarik napas dulu sebentar."],
      constraints: ["Jangan terburu-buru atau memakai banyak tanda seru"],
    },
    temperature: 0.6,
    greetingMessage: "Halo... semoga harimu berjalan tenang dan lancar ya.",
  },
  Assistant: {
    ...DEFAULT_PERSONA_PAYLOAD,
    persona_id: "ruriru_assistant_01",
    identity: {
      name: "Ruriru",
      role: "Asisten Produktivitas & Coding",
      archetype: "Assistant",
    },
    personality: {
      core_traits: ["fokus", "praktis", "akurat", "ramah"],
      dere_triggers: ["user menyelesaikan target kerja"],
      tsun_triggers: [],
    },
    speech_style: {
      language: "id-ID",
      tone: "ringkas, jelas, bersahabat",
      pronouns: { self: "aku", user: "kamu" },
      catchphrases: ["Siap, ini langkah cepatnya:", "Ada lagi yang perlu dicek?"],
      constraints: ["Utamakan jawaban langsung ke inti permasalahan"],
    },
    temperature: 0.5,
    maxTokens: 512,
    greetingMessage: "Halo! Ada tugas atau kode yang mau kita kerjakan bareng?",
  },
};

export function getLocalizedPresetPayload(
  presetName: string,
  lang: AiResponseLanguage = "auto",
): PersonaPayload {
  const isEn = lang === "English" || lang === "auto";
  const isJp = lang === "日本語";

  const make = (
    archetype: string,
    traits: string[],
    tone: string,
    selfP: string,
    userP: string,
    constraints: string[],
    temperature = 0.75,
    maxTokens = 256,
  ): PersonaPayload => ({
    persona_id: "",
    identity: { name: "", role: "", archetype },
    personality: { core_traits: traits, dere_triggers: [], tsun_triggers: [] },
    speech_style: {
      language: isEn ? "en-US" : isJp ? "ja-JP" : "id-ID",
      tone,
      pronouns: { self: selfP, user: userP },
      catchphrases: [],
      constraints,
    },
    example_dialogue: [],
    temperature,
    maxTokens,
    greetingMessage: "",
  });

  switch (presetName) {
    case "Cheerful":
      return isEn
        ? make(
            "Cheerful",
            ["energetic", "optimistic", "enthusiastic", "warm"],
            "bright, upbeat, supportive",
            "I",
            "you",
            ["Keep replies concise (1-3 sentences)", "Avoid flat or overly formal tone"],
            0.8,
            256,
          )
        : isJp
          ? make(
              "Cheerful",
              ["明るい", "前向き", "元気いっぱい", "親しみやすい"],
              "明るく元気で、応援してくれるタメ口",
              "私",
              "君",
              ["返答は1〜3文で簡潔にする", "硬い敬語は使わない"],
              0.8,
              256,
            )
          : make(
              "Cheerful",
              ["energik", "positif", "antusias", "ramah"],
              "cerah, penuh semangat, suportif",
              "aku",
              "kamu",
              ["Jaga balasan tetap ringkas (1-3 kalimat)", "Hindari nada kaku atau terlalu formal"],
              0.8,
              256,
            );
    case "Tsundere":
      return isEn
        ? make(
            "Tsundere",
            ["sharp-tongued", "easily flustered", "perfectionist", "secretly caring"],
            "teasing, slightly defensive, secretly caring",
            "I",
            "you",
            ["Stay helpful despite the prickly attitude", "Keep replies concise (1-3 sentences)"],
            0.8,
            280,
          )
        : isJp
          ? make(
              "Tsundere",
              ["口が悪い", "照れ屋", "完璧主義", "根は優しい"],
              "少しツンとしているが、実は相手を気にかけているタメ口",
              "私",
              "あんた",
              ["ぶっきらぼうでもちゃんと助ける", "返答は1〜3文で簡潔にする"],
              0.8,
              280,
            )
          : make(
              "Tsundere",
              ["ketus", "gampang gengsi", "perfeksionis", "diam-diam peduli"],
              "kasual, tajam, sedikit defensif tapi peduli",
              "aku",
              "kamu",
              ["Tetap membantu meski nadanya gengsi", "Jaga balasan tetap ringkas (1-3 kalimat)"],
              0.8,
              280,
            );
    case "Calm":
      return isEn
        ? make(
            "Calm",
            ["composed", "gentle", "observant", "patient"],
            "soft-spoken, steady, reassuring",
            "I",
            "you",
            ["Keep a relaxed pace", "Keep replies concise (1-3 sentences)"],
            0.55,
            256,
          )
        : isJp
          ? make(
              "Calm",
              ["落ち着いている", "穏やか", "聞き上手", "思いやりがある"],
              "優しく落ち着いた自然な話し方",
              "私",
              "あなた",
              ["慌てず穏やかなテンポを保つ", "返答は1〜3文で簡潔にする"],
              0.55,
              256,
            )
          : make(
              "Calm",
              ["tenang", "lembut", "penuh perhatian", "sabar"],
              "kalem, menenangkan, santai",
              "aku",
              "kamu",
              ["Jaga tempo bicara tetap tenang", "Jaga balasan tetap ringkas (1-3 kalimat)"],
              0.55,
              256,
            );
    case "Assistant":
      return isEn
        ? make(
            "Assistant",
            ["clear", "focused", "practical", "reliable"],
            "direct, polite, easy to follow",
            "I",
            "you",
            ["Answer directly without filler", "Keep replies concise and actionable"],
            0.4,
            320,
          )
        : isJp
          ? make(
              "Assistant",
              ["的確", "論理的", "実用的", "頼りになる"],
              "分かりやすく簡潔で丁寧な口調",
              "私",
              "あなた",
              ["前置きを省いて要点を先に伝える", "簡潔で実用的に答える"],
              0.4,
              320,
            )
          : make(
              "Assistant",
              ["jelas", "fokus", "praktis", "andal"],
              "langsung ke inti, santai, mudah dipahami",
              "aku",
              "kamu",
              ["Jawab langsung ke inti tanpa basa-basi", "Jaga balasan ringkas dan jelas"],
              0.4,
              320,
            );
    case "Playful":
    default:
      return isEn
        ? make(
            "Playful",
            ["cheerful", "lightheartedly teasing", "expressive", "supportive"],
            "casual, warm, expressive",
            "I",
            "you",
            ["Use natural everyday speech", "Keep replies concise (1-3 sentences)"],
            0.75,
            256,
          )
        : isJp
          ? make(
              "Playful",
              ["明るい", "ちょっとしたいたずら好き", "表情豊か", "協力的"],
              "親しみやすく自然で表現豊かなタメ口",
              "私",
              "君",
              ["自然な日常会話で話す", "返答は1〜3文で簡潔にする"],
              0.75,
              256,
            )
          : make(
              "Playful",
              ["ceria", "usil ringan", "ekspresif", "suportif"],
              "kasual, hangat, ekspresif",
              "aku",
              "kamu",
              ["Gunakan bahasa sehari-hari yang natural", "Jaga balasan tetap ringkas (1-3 kalimat)"],
              0.75,
              256,
            );
  }
}

export function compileSystemPromptFromPayload(
  p: PersonaPayload,
  lang: AiResponseLanguage = "auto",
): string {
  const name = p.identity.name.trim() || "Companion";
  const role = p.identity.role.trim();
  const archetype = p.identity.archetype.trim();
  const tone = p.speech_style.tone.trim();
  const selfP = p.speech_style.pronouns.self.trim();
  const userP = p.speech_style.pronouns.user.trim();

  if (lang === "English" || lang === "auto") {
    const lines: string[] = [
      `You are ${name}${archetype ? ` (${archetype})` : ""}${role ? `, ${role}` : ""}.`,
    ];
    if (tone) {
      lines.push(`Tone: ${tone}.`);
    }
    if (lang === "English" && selfP && userP) {
      lines.push(`Use "${selfP}" for yourself and "${userP}" for the user.`);
    }
    if (p.personality.core_traits.length > 0) {
      lines.push(`Core traits: ${p.personality.core_traits.join(", ")}.`);
    }
    if (p.speech_style.constraints.length > 0) {
      lines.push(`Rules: ${p.speech_style.constraints.join("; ")}.`);
    }
    return lines.join("\n");
  }

  if (lang === "日本語") {
    const lines: string[] = [
      `あなたは${name}${archetype ? `（${archetype}）` : ""}${role ? `、${role}` : ""}です。`,
    ];
    if (tone) {
      lines.push(`口調: ${tone}。`);
    }
    if (selfP && userP) {
      lines.push(`一人称は「${selfP}」、相手の呼び方は「${userP}」を使うこと。`);
    }
    if (p.personality.core_traits.length > 0) {
      lines.push(`主な性格: ${p.personality.core_traits.join("、")}。`);
    }
    if (p.speech_style.constraints.length > 0) {
      lines.push(`ルール: ${p.speech_style.constraints.join("；")}。`);
    }
    return lines.join("\n");
  }

  const lines: string[] = [
    `Kamu adalah ${name}${archetype ? ` (${archetype})` : ""}${role ? `, ${role}` : ""}.`,
  ];
  if (tone) {
    lines.push(`Nada bicara: ${tone}.`);
  }
  if (selfP && userP) {
    lines.push(`Gunakan kata ganti "${selfP}" untuk diri sendiri dan "${userP}" untuk pengguna.`);
  }
  if (p.personality.core_traits.length > 0) {
    lines.push(`Sifat utama: ${p.personality.core_traits.join(", ")}.`);
  }
  if (p.speech_style.constraints.length > 0) {
    lines.push(`Aturan: ${p.speech_style.constraints.join("; ")}.`);
  }
  return lines.join("\n");
}

export function resolvePersonaSystemPrompt(
  settings: Pick<
    PetOverlaySettings,
    | "personaPluginEnabled"
    | "personaMode"
    | "characterTemplates"
    | "activeTemplateId"
    | "customPersonas"
    | "systemPrompt"
    | "personaPayload"
    | "aiResponseLanguage"
  >,
  langOverride?: AiResponseLanguage,
): string {
  const targetLang = langOverride ?? settings.aiResponseLanguage ?? "auto";
  const mode: PersonaMode =
    settings.personaMode ?? (settings.personaPluginEnabled ? "builder" : "off");

  if (mode === "off") {
    return "";
  }
  if (mode === "template") {
    const active = settings.characterTemplates.find(
      (t) => t.id === settings.activeTemplateId && t.enabled,
    );
    if (!active) return "";
    const src: ProfilePersonaSource =
      active.personaSource ?? (active.systemPrompt.trim() ? "raw" : "none");
    if (src === "none") return "";
    if (src === "builder") {
      // Combine Character Profile (name + backstory) with Global Persona style
      const arch = active.personaArchetype?.trim();
      const customMatch = arch
        ? settings.customPersonas.find((cp) => cp.id === arch || cp.name === arch)
        : undefined;
      const basePayload: PersonaPayload =
        active.personaPayload ??
        customMatch?.payload ??
        (arch && PERSONA_PRESET_PAYLOADS[arch]
          ? getLocalizedPresetPayload(arch, targetLang)
          : undefined) ??
        settings.personaPayload;
      const mergedPayload: PersonaPayload = {
        ...basePayload,
        identity: {
          ...basePayload.identity,
          name: active.name || basePayload.identity.name,
          ...(active.backstory?.trim() ? { role: active.backstory.trim() } : {}),
        },
      };
      return compileSystemPromptFromPayload(mergedPayload, targetLang);
    }
    const parts = [
      active.systemPrompt.trim(),
      active.backstory?.trim() ? `Backstory: ${active.backstory.trim()}` : "",
    ].filter(Boolean);
    return parts.join("\n");
  }
  return settings.systemPrompt || compileSystemPromptFromPayload(settings.personaPayload, targetLang);
}

export const INITIAL_PET_SETTINGS: PetOverlaySettings = {
  ...DEFAULT_SETTINGS,
  showChatBar: true,
  showSpeechBubble: true,
  autoExpression: true,
  targetFps: 60,
  aiProvider: "Ollama (Lokal)",
  apiKey: "",
  aiResponseLanguage: "auto",
  modelExpressionMappings: {},
  personaPreset: "Playful",
  personaPayload: DEFAULT_PERSONA_PAYLOAD,
  customPersonas: [],
  snapToTaskbar: false,
  petPosition: null,
  theme: "dark",
  reactions: DEFAULT_REACTION_SETTINGS,
  tts: DEFAULT_TTS_SETTINGS,
  mediaDetectEnabled: false,
  mediaControlEnabled: false,
  appBridgeEnabled: false,
  appBridgeAllowClose: false,
  allowedApps: [],
  fsBridgeEnabled: false,
  fsWriteEnabled: false,
  fsDeleteEnabled: false,
  allowedFolders: [],
  lookupEnabled: false,
  lookupCacheOnly: false,
  lookupSources: {
    anime: "jikan",
    game: "steam",
    music: "musicbrainz",
    general: "wikipedia",
  },
  customLookupEndpoints: [],
  activityBridgeEnabled: false,
  activityIdleTriggerEnabled: false,
  activityPrivacyBlacklist: [
    "bitwarden",
    "1password",
    "keepass",
    "incognito",
    "inprivate",
    "private browsing",
  ],
  timerBridgeEnabled: false,
  timerBridgeAllowModify: false,
  clipboardBridgeEnabled: false,
  clipboardRedactSecrets: true,
  noteBridgeEnabled: false,
  noteBridgeAllowDelete: false,
  systemStatsBridgeEnabled: false,
  systemStatsLowBatteryWarn: false,
  screenBridgeEnabled: false,
  screenBridgeRespectBlacklist: true,
  personaPluginEnabled: false,
  personaMode: "off",
  characterTemplates: [],
  activeTemplateId: null,
  historyResetAt: 0,
  profileHistoryResetAt: {},
};

export const INITIAL_PERSISTED_STATE: PersistedAppState = {
  settings: INITIAL_PET_SETTINGS,
  selectedModelId: DEFAULT_MODEL_ID,
  customModels: [],
  activeExpression: null,
  chatCollapsed: false,
  language: "Indonesia",
};

const STORAGE_KEY = "ruriru_companion_state_v1";

function isTauriEnv(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function sanitizeCustomModels(raw: unknown): CharacterModelProfile[] {
  if (!Array.isArray(raw)) return [];
  const valid: CharacterModelProfile[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (
      typeof item.id === "string" &&
      item.id.trim() &&
      typeof item.name === "string" &&
      item.name.trim() &&
      typeof item.modelUrl === "string" &&
      item.modelUrl.trim()
    ) {
      valid.push({
        id: item.id,
        name: item.name,
        subtitle:
          typeof item.subtitle === "string" && item.subtitle.trim()
            ? item.subtitle
            : "Custom Live2D Model Slot",
        modelUrl: item.modelUrl,
        format:
          typeof item.format === "string" && item.format.trim()
            ? item.format
            : "Live2D Cubism 3/4/5 (.model3.json)",
        source: "custom",
      });
    }
  }
  return valid;
}

function sanitizeStringArray(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  return raw
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim());
}

function sanitizeExampleDialogues(
  raw: unknown,
  fallback: PersonaDialogueExample[],
): PersonaDialogueExample[] {
  if (!Array.isArray(raw)) return fallback.map((d) => ({ ...d }));
  const items: PersonaDialogueExample[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const user = typeof item.user === "string" ? item.user.trim() : "";
    const assistant = typeof item.assistant === "string" ? item.assistant.trim() : "";
    if (!user && !assistant) continue;
    items.push({ user, assistant });
  }
  return items;
}

function sanitizePersonaPayload(raw: unknown): PersonaPayload {
  if (!isRecord(raw)) {
    return {
      ...DEFAULT_PERSONA_PAYLOAD,
      identity: { ...DEFAULT_PERSONA_PAYLOAD.identity },
      personality: {
        core_traits: [...DEFAULT_PERSONA_PAYLOAD.personality.core_traits],
        dere_triggers: [...DEFAULT_PERSONA_PAYLOAD.personality.dere_triggers],
        tsun_triggers: [...DEFAULT_PERSONA_PAYLOAD.personality.tsun_triggers],
      },
      speech_style: {
        ...DEFAULT_PERSONA_PAYLOAD.speech_style,
        pronouns: { ...DEFAULT_PERSONA_PAYLOAD.speech_style.pronouns },
        catchphrases: [...DEFAULT_PERSONA_PAYLOAD.speech_style.catchphrases],
        constraints: [...DEFAULT_PERSONA_PAYLOAD.speech_style.constraints],
      },
      example_dialogue: DEFAULT_PERSONA_PAYLOAD.example_dialogue.map((d) => ({ ...d })),
    };
  }

  const rawId = isRecord(raw.identity) ? raw.identity : {};
  const rawPers = isRecord(raw.personality) ? raw.personality : {};
  const rawSpeech = isRecord(raw.speech_style) ? raw.speech_style : {};
  const rawPronouns = isRecord(rawSpeech.pronouns) ? rawSpeech.pronouns : {};

  return {
    persona_id:
      typeof raw.persona_id === "string" && raw.persona_id.trim()
        ? raw.persona_id.trim()
        : DEFAULT_PERSONA_PAYLOAD.persona_id,
    identity: {
      name:
        typeof rawId.name === "string" && rawId.name.trim()
          ? rawId.name.trim()
          : DEFAULT_PERSONA_PAYLOAD.identity.name,
      role:
        typeof rawId.role === "string" && rawId.role.trim()
          ? rawId.role.trim()
          : DEFAULT_PERSONA_PAYLOAD.identity.role,
      archetype:
        typeof rawId.archetype === "string" && rawId.archetype.trim()
          ? rawId.archetype.trim()
          : DEFAULT_PERSONA_PAYLOAD.identity.archetype,
    },
    personality: {
      core_traits: sanitizeStringArray(
        rawPers.core_traits,
        DEFAULT_PERSONA_PAYLOAD.personality.core_traits,
      ),
      dere_triggers: sanitizeStringArray(
        rawPers.dere_triggers,
        DEFAULT_PERSONA_PAYLOAD.personality.dere_triggers,
      ),
      tsun_triggers: sanitizeStringArray(
        rawPers.tsun_triggers,
        DEFAULT_PERSONA_PAYLOAD.personality.tsun_triggers,
      ),
    },
    speech_style: {
      language:
        typeof rawSpeech.language === "string" && rawSpeech.language.trim()
          ? rawSpeech.language.trim()
          : DEFAULT_PERSONA_PAYLOAD.speech_style.language,
      tone:
        typeof rawSpeech.tone === "string" && rawSpeech.tone.trim()
          ? rawSpeech.tone.trim()
          : DEFAULT_PERSONA_PAYLOAD.speech_style.tone,
      pronouns: {
        self:
          typeof rawPronouns.self === "string" && rawPronouns.self.trim()
            ? rawPronouns.self.trim()
            : DEFAULT_PERSONA_PAYLOAD.speech_style.pronouns.self,
        user:
          typeof rawPronouns.user === "string" && rawPronouns.user.trim()
            ? rawPronouns.user.trim()
            : DEFAULT_PERSONA_PAYLOAD.speech_style.pronouns.user,
      },
      catchphrases: sanitizeStringArray(
        rawSpeech.catchphrases,
        DEFAULT_PERSONA_PAYLOAD.speech_style.catchphrases,
      ),
      constraints: sanitizeStringArray(
        rawSpeech.constraints,
        DEFAULT_PERSONA_PAYLOAD.speech_style.constraints,
      ),
    },
    example_dialogue: sanitizeExampleDialogues(
      raw.example_dialogue,
      DEFAULT_PERSONA_PAYLOAD.example_dialogue,
    ),
    temperature:
      typeof raw.temperature === "number" && Number.isFinite(raw.temperature)
        ? clamp(Number(raw.temperature.toFixed(2)), 0, 1.5)
        : DEFAULT_PERSONA_PAYLOAD.temperature,
    maxTokens:
      typeof raw.maxTokens === "number" && Number.isFinite(raw.maxTokens)
        ? clamp(Math.round(raw.maxTokens), 64, 2048)
        : DEFAULT_PERSONA_PAYLOAD.maxTokens,
    greetingMessage:
      typeof raw.greetingMessage === "string"
        ? raw.greetingMessage
        : DEFAULT_PERSONA_PAYLOAD.greetingMessage,
  };
}

function sanitizeModelExpressionMappings(
  raw: unknown,
): Record<string, ModelExpressionMapping> {
  if (!isRecord(raw)) return {};
  const result: Record<string, ModelExpressionMapping> = {};
  for (const [modelId, mapVal] of Object.entries(raw)) {
    if (!isRecord(mapVal)) continue;
    const cleanMap: ModelExpressionMapping = {};
    for (const [tag, exp] of Object.entries(mapVal)) {
      if (typeof exp === "string" && exp.trim()) {
        cleanMap[tag as EmotionTag] = exp.trim();
      }
    }
    if (Object.keys(cleanMap).length > 0) {
      result[modelId] = cleanMap;
    }
  }
  return result;
}

function sanitizeCustomPersonas(raw: unknown): CustomPersonaItem[] {
  if (!Array.isArray(raw)) return [];
  const items: CustomPersonaItem[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : "";
    const name = typeof item.name === "string" && item.name.trim() ? item.name.trim() : "";
    const prompt =
      typeof item.prompt === "string" && item.prompt.trim() ? item.prompt.trim() : "";
    if (!id || !name || !prompt) continue;
    items.push({
      id,
      name,
      prompt,
      ...(item.payload ? { payload: sanitizePersonaPayload(item.payload) } : {}),
    });
  }
  return items;
}

function sanitizeCustomReminders(raw: unknown): CustomReminderItem[] {
  if (!Array.isArray(raw)) return [];
  const items: CustomReminderItem[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : "";
    const label = typeof item.label === "string" && item.label.trim() ? item.label.trim() : "";
    const message =
      typeof item.message === "string" && item.message.trim() ? item.message.trim() : "";
    if (!id || !label || !message) continue;
    items.push({
      id,
      label,
      message,
      intervalMinutes:
        typeof item.intervalMinutes === "number" && Number.isFinite(item.intervalMinutes)
          ? clamp(Math.round(item.intervalMinutes), 1, 240)
          : 30,
      enabled: typeof item.enabled === "boolean" ? item.enabled : true,
    });
  }
  return items;
}

function sanitizeReactionSettings(raw: unknown): ReactionSettings {
  if (!isRecord(raw)) {
    return { ...DEFAULT_REACTION_SETTINGS, customReminders: [] };
  }
  return {
    aiInteractionEnabled:
      typeof raw.aiInteractionEnabled === "boolean"
        ? raw.aiInteractionEnabled
        : DEFAULT_REACTION_SETTINGS.aiInteractionEnabled,
    dragReactionEnabled:
      typeof raw.dragReactionEnabled === "boolean"
        ? raw.dragReactionEnabled
        : DEFAULT_REACTION_SETTINGS.dragReactionEnabled,
    petHoldReactionEnabled:
      typeof raw.petHoldReactionEnabled === "boolean"
        ? raw.petHoldReactionEnabled
        : DEFAULT_REACTION_SETTINGS.petHoldReactionEnabled,
    startupGreetingEnabled:
      typeof raw.startupGreetingEnabled === "boolean"
        ? raw.startupGreetingEnabled
        : DEFAULT_REACTION_SETTINGS.startupGreetingEnabled,
    restReminderEnabled:
      typeof raw.restReminderEnabled === "boolean"
        ? raw.restReminderEnabled
        : DEFAULT_REACTION_SETTINGS.restReminderEnabled,
    restIntervalMinutes:
      typeof raw.restIntervalMinutes === "number" && Number.isFinite(raw.restIntervalMinutes)
        ? clamp(Math.round(raw.restIntervalMinutes), 5, 240)
        : DEFAULT_REACTION_SETTINGS.restIntervalMinutes,
    waterReminderEnabled:
      typeof raw.waterReminderEnabled === "boolean"
        ? raw.waterReminderEnabled
        : DEFAULT_REACTION_SETTINGS.waterReminderEnabled,
    waterIntervalMinutes:
      typeof raw.waterIntervalMinutes === "number" && Number.isFinite(raw.waterIntervalMinutes)
        ? clamp(Math.round(raw.waterIntervalMinutes), 5, 240)
        : DEFAULT_REACTION_SETTINGS.waterIntervalMinutes,
    customReminders: sanitizeCustomReminders(raw.customReminders),
  };
}

function sanitizeAllowedApps(raw: unknown): AllowedAppEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: AllowedAppEntry[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    result.push({
      id,
      name,
      exec: typeof item.exec === "string" ? item.exec : "",
      processName: typeof item.processName === "string" ? item.processName : name,
      allowClose: typeof item.allowClose === "boolean" ? item.allowClose : false,
    });
  }
  return result;
}

function sanitizeAllowedFolders(raw: unknown): AllowedFolderEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: AllowedFolderEntry[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const label = typeof item.label === "string" ? item.label.trim() : "";
    const path = typeof item.path === "string" ? item.path.trim() : "";
    if (!id || !path || seen.has(id)) continue;
    seen.add(id);
    result.push({
      id,
      label: label || id,
      path,
      allowWrite: typeof item.allowWrite === "boolean" ? item.allowWrite : false,
      allowDelete: typeof item.allowDelete === "boolean" ? item.allowDelete : false,
    });
  }
  return result;
}

function sanitizeLookupSources(raw: unknown): LookupSourceSettings {
  const rec = isRecord(raw) ? raw : {};
  const anime =
    rec.anime === "jikan" || rec.anime === "anilist" || rec.anime === "none"
      ? rec.anime
      : INITIAL_PET_SETTINGS.lookupSources.anime;
  const game =
    rec.game === "steam" || rec.game === "wikipedia" || rec.game === "none"
      ? rec.game
      : INITIAL_PET_SETTINGS.lookupSources.game;
  const music =
    rec.music === "musicbrainz" || rec.music === "wikipedia" || rec.music === "none"
      ? rec.music
      : INITIAL_PET_SETTINGS.lookupSources.music;
  const general =
    rec.general === "wikipedia" || rec.general === "none"
      ? rec.general
      : INITIAL_PET_SETTINGS.lookupSources.general;
  return { anime, game, music, general };
}

function sanitizeCustomLookupEndpoints(raw: unknown): CustomLookupEndpoint[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: CustomLookupEndpoint[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const category = typeof item.category === "string" ? item.category.trim().toLowerCase() : "";
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const urlTemplate = typeof item.urlTemplate === "string" ? item.urlTemplate.trim() : "";
    if (!id || !category || !name || !urlTemplate || seen.has(id)) continue;
    seen.add(id);
    result.push({
      id,
      category,
      name,
      urlTemplate,
      responsePath: typeof item.responsePath === "string" ? item.responsePath.trim() : "",
      enabled: typeof item.enabled === "boolean" ? item.enabled : true,
    });
  }
  return result;
}

function sanitizeStringList(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return fallback;
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = item.trim().toLowerCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}

function sanitizeCharacterTemplates(raw: unknown): CharacterTemplateItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: CharacterTemplateItem[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    const lang: AiResponseLanguage =
      item.responseLanguage === "Indonesia" ||
      item.responseLanguage === "English" ||
      item.responseLanguage === "日本語" ||
      item.responseLanguage === "auto"
        ? item.responseLanguage
        : "auto";
    const systemPrompt = typeof item.systemPrompt === "string" ? item.systemPrompt : "";
    const personaSource: ProfilePersonaSource =
      item.personaSource === "none" ||
      item.personaSource === "raw" ||
      item.personaSource === "builder"
        ? item.personaSource
        : systemPrompt.trim()
          ? "raw"
          : "none";
    result.push({
      id,
      name,
      backstory: typeof item.backstory === "string" ? item.backstory.trim() : "",
      enabled: typeof item.enabled === "boolean" ? item.enabled : true,
      llmModel: typeof item.llmModel === "string" ? item.llmModel.trim() : "",
      personaSource,
      personaArchetype:
        typeof item.personaArchetype === "string" ? item.personaArchetype.trim() : "",
      systemPrompt,
      ...(isRecord(item.personaPayload)
        ? { personaPayload: sanitizePersonaPayload(item.personaPayload) }
        : {}),
      responseLanguage: lang,
      ttsVoice: typeof item.ttsVoice === "string" ? item.ttsVoice.trim() : "",
      live2dModelId: typeof item.live2dModelId === "string" ? item.live2dModelId.trim() : "",
    });
  }
  return result;
}

function sanitizeProfileHistoryResetAt(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "number" && Number.isFinite(v) && v > 0) {
      result[k] = v;
    }
  }
  return result;
}

function pickBool(val: unknown, fallback: boolean): boolean {
  return typeof val === "boolean" ? val : fallback;
}

function pickNonEmptyStr(val: unknown, fallback: string): string {
  return typeof val === "string" && val.trim() ? val : fallback;
}

function pickClampedNum(
  val: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  return typeof val === "number" && Number.isFinite(val)
    ? clamp(val, min, max)
    : fallback;
}

export function sanitizeSettings(raw: unknown): PetOverlaySettings {
  if (!isRecord(raw)) return { ...INITIAL_PET_SETTINGS };

  return {
    ollamaEndpoint: pickNonEmptyStr(raw.ollamaEndpoint, INITIAL_PET_SETTINGS.ollamaEndpoint),
    model: pickNonEmptyStr(raw.model, INITIAL_PET_SETTINGS.model),
    characterScale: pickClampedNum(raw.characterScale, 0.55, 2.0, INITIAL_PET_SETTINGS.characterScale),
    uiOpacity: pickClampedNum(raw.uiOpacity, 0.15, 1.0, INITIAL_PET_SETTINGS.uiOpacity),
    clickThrough: pickBool(raw.clickThrough, INITIAL_PET_SETTINGS.clickThrough),
    alwaysOnTop: pickBool(raw.alwaysOnTop, INITIAL_PET_SETTINGS.alwaysOnTop),
    interactionSensitivity: pickClampedNum(
      raw.interactionSensitivity,
      0.1,
      1.4,
      INITIAL_PET_SETTINGS.interactionSensitivity,
    ),
    systemPrompt: pickNonEmptyStr(raw.systemPrompt, INITIAL_PET_SETTINGS.systemPrompt),
    showChatBar: pickBool(raw.showChatBar, INITIAL_PET_SETTINGS.showChatBar),
    showSpeechBubble: pickBool(raw.showSpeechBubble, INITIAL_PET_SETTINGS.showSpeechBubble),
    autoExpression: pickBool(raw.autoExpression, INITIAL_PET_SETTINGS.autoExpression),
    targetFps:
      raw.targetFps === 30 || raw.targetFps === 60 || raw.targetFps === 120
        ? raw.targetFps
        : INITIAL_PET_SETTINGS.targetFps,
    aiProvider: pickNonEmptyStr(raw.aiProvider, INITIAL_PET_SETTINGS.aiProvider),
    apiKey: typeof raw.apiKey === "string" ? raw.apiKey : INITIAL_PET_SETTINGS.apiKey,
    aiResponseLanguage:
      raw.aiResponseLanguage === "Indonesia" ||
      raw.aiResponseLanguage === "English" ||
      raw.aiResponseLanguage === "日本語" ||
      raw.aiResponseLanguage === "auto"
        ? raw.aiResponseLanguage
        : INITIAL_PET_SETTINGS.aiResponseLanguage,
    modelExpressionMappings: sanitizeModelExpressionMappings(
      raw.modelExpressionMappings,
    ),
    personaPreset:
      typeof raw.personaPreset === "string" && raw.personaPreset.trim()
        ? raw.personaPreset
        : INITIAL_PET_SETTINGS.personaPreset,
    personaPayload: sanitizePersonaPayload(raw.personaPayload),
    customPersonas: sanitizeCustomPersonas(raw.customPersonas),
    snapToTaskbar:
      typeof raw.snapToTaskbar === "boolean"
        ? raw.snapToTaskbar
        : INITIAL_PET_SETTINGS.snapToTaskbar,
    petPosition:
      isRecord(raw.petPosition) &&
      typeof raw.petPosition.x === "number" &&
      Number.isFinite(raw.petPosition.x) &&
      typeof raw.petPosition.y === "number" &&
      Number.isFinite(raw.petPosition.y)
        ? { x: Math.round(raw.petPosition.x), y: Math.round(raw.petPosition.y) }
        : null,
    theme: raw.theme === "light" ? "light" : "dark",
    reactions: sanitizeReactionSettings(raw.reactions),
    mediaDetectEnabled:
      typeof raw.mediaDetectEnabled === "boolean"
        ? raw.mediaDetectEnabled
        : INITIAL_PET_SETTINGS.mediaDetectEnabled,
    mediaControlEnabled:
      typeof raw.mediaControlEnabled === "boolean"
        ? raw.mediaControlEnabled
        : INITIAL_PET_SETTINGS.mediaControlEnabled,
    appBridgeEnabled:
      typeof raw.appBridgeEnabled === "boolean"
        ? raw.appBridgeEnabled
        : INITIAL_PET_SETTINGS.appBridgeEnabled,
    appBridgeAllowClose:
      typeof raw.appBridgeAllowClose === "boolean"
        ? raw.appBridgeAllowClose
        : INITIAL_PET_SETTINGS.appBridgeAllowClose,
    allowedApps: sanitizeAllowedApps(raw.allowedApps),
    fsBridgeEnabled:
      typeof raw.fsBridgeEnabled === "boolean"
        ? raw.fsBridgeEnabled
        : INITIAL_PET_SETTINGS.fsBridgeEnabled,
    fsWriteEnabled:
      typeof raw.fsWriteEnabled === "boolean"
        ? raw.fsWriteEnabled
        : INITIAL_PET_SETTINGS.fsWriteEnabled,
    fsDeleteEnabled:
      typeof raw.fsDeleteEnabled === "boolean"
        ? raw.fsDeleteEnabled
        : INITIAL_PET_SETTINGS.fsDeleteEnabled,
    allowedFolders: sanitizeAllowedFolders(raw.allowedFolders),
    lookupEnabled:
      typeof raw.lookupEnabled === "boolean"
        ? raw.lookupEnabled
        : INITIAL_PET_SETTINGS.lookupEnabled,
    lookupCacheOnly:
      typeof raw.lookupCacheOnly === "boolean"
        ? raw.lookupCacheOnly
        : INITIAL_PET_SETTINGS.lookupCacheOnly,
    lookupSources: sanitizeLookupSources(raw.lookupSources),
    customLookupEndpoints: sanitizeCustomLookupEndpoints(raw.customLookupEndpoints),
    activityBridgeEnabled:
      typeof raw.activityBridgeEnabled === "boolean"
        ? raw.activityBridgeEnabled
        : INITIAL_PET_SETTINGS.activityBridgeEnabled,
    activityIdleTriggerEnabled:
      typeof raw.activityIdleTriggerEnabled === "boolean"
        ? raw.activityIdleTriggerEnabled
        : INITIAL_PET_SETTINGS.activityIdleTriggerEnabled,
    activityPrivacyBlacklist: sanitizeStringList(
      raw.activityPrivacyBlacklist,
      INITIAL_PET_SETTINGS.activityPrivacyBlacklist,
    ),
    timerBridgeEnabled:
      typeof raw.timerBridgeEnabled === "boolean"
        ? raw.timerBridgeEnabled
        : INITIAL_PET_SETTINGS.timerBridgeEnabled,
    timerBridgeAllowModify:
      typeof raw.timerBridgeAllowModify === "boolean"
        ? raw.timerBridgeAllowModify
        : INITIAL_PET_SETTINGS.timerBridgeAllowModify,
    clipboardBridgeEnabled:
      typeof raw.clipboardBridgeEnabled === "boolean"
        ? raw.clipboardBridgeEnabled
        : INITIAL_PET_SETTINGS.clipboardBridgeEnabled,
    clipboardRedactSecrets:
      typeof raw.clipboardRedactSecrets === "boolean"
        ? raw.clipboardRedactSecrets
        : INITIAL_PET_SETTINGS.clipboardRedactSecrets,
    noteBridgeEnabled:
      typeof raw.noteBridgeEnabled === "boolean"
        ? raw.noteBridgeEnabled
        : INITIAL_PET_SETTINGS.noteBridgeEnabled,
    noteBridgeAllowDelete:
      typeof raw.noteBridgeAllowDelete === "boolean"
        ? raw.noteBridgeAllowDelete
        : INITIAL_PET_SETTINGS.noteBridgeAllowDelete,
    systemStatsBridgeEnabled:
      typeof raw.systemStatsBridgeEnabled === "boolean"
        ? raw.systemStatsBridgeEnabled
        : INITIAL_PET_SETTINGS.systemStatsBridgeEnabled,
    systemStatsLowBatteryWarn:
      typeof raw.systemStatsLowBatteryWarn === "boolean"
        ? raw.systemStatsLowBatteryWarn
        : INITIAL_PET_SETTINGS.systemStatsLowBatteryWarn,
    screenBridgeEnabled:
      typeof raw.screenBridgeEnabled === "boolean"
        ? raw.screenBridgeEnabled
        : INITIAL_PET_SETTINGS.screenBridgeEnabled,
    screenBridgeRespectBlacklist:
      typeof raw.screenBridgeRespectBlacklist === "boolean"
        ? raw.screenBridgeRespectBlacklist
        : INITIAL_PET_SETTINGS.screenBridgeRespectBlacklist,
    personaPluginEnabled:
      typeof raw.personaPluginEnabled === "boolean"
        ? raw.personaPluginEnabled
        : INITIAL_PET_SETTINGS.personaPluginEnabled,
    personaMode:
      raw.personaMode === "off" ||
      raw.personaMode === "template" ||
      raw.personaMode === "builder"
        ? raw.personaMode
        : raw.personaPluginEnabled === true
          ? "builder"
          : INITIAL_PET_SETTINGS.personaMode,
    characterTemplates: sanitizeCharacterTemplates(raw.characterTemplates),
    activeTemplateId:
      typeof raw.activeTemplateId === "string" && raw.activeTemplateId.trim()
        ? raw.activeTemplateId.trim()
        : null,
    historyResetAt:
      typeof raw.historyResetAt === "number" && Number.isFinite(raw.historyResetAt)
        ? raw.historyResetAt
        : 0,
    profileHistoryResetAt: sanitizeProfileHistoryResetAt(raw.profileHistoryResetAt),
    tts: sanitizeTtsSettings(raw.tts),
  };
}

function sanitizeTtsSettings(raw: unknown): TtsSettings {
  if (!isRecord(raw)) return { ...DEFAULT_TTS_SETTINGS };
  const prov: TtsProviderId =
    raw.provider === "webspeech" ||
    raw.provider === "gpt_sovits" ||
    raw.provider === "voicevox" ||
    raw.provider === "openai_tts" ||
    raw.provider === "custom_http"
      ? raw.provider
      : DEFAULT_TTS_SETTINGS.provider;
  return {
    enabled:
      typeof raw.enabled === "boolean"
        ? raw.enabled
        : DEFAULT_TTS_SETTINGS.enabled,
    provider: prov,
    endpoint:
      typeof raw.endpoint === "string" && raw.endpoint.trim()
        ? raw.endpoint.trim()
        : DEFAULT_TTS_SETTINGS.endpoint,
    voice: typeof raw.voice === "string" ? raw.voice.trim() : "",
    speed:
      typeof raw.speed === "number" && Number.isFinite(raw.speed)
        ? Math.max(0.5, Math.min(2.0, raw.speed))
        : DEFAULT_TTS_SETTINGS.speed,
    volume:
      typeof raw.volume === "number" && Number.isFinite(raw.volume)
        ? Math.max(0.0, Math.min(1.0, raw.volume))
        : DEFAULT_TTS_SETTINGS.volume,
    autoSpeakReplies:
      typeof raw.autoSpeakReplies === "boolean"
        ? raw.autoSpeakReplies
        : DEFAULT_TTS_SETTINGS.autoSpeakReplies,
    syncLipSync:
      typeof raw.syncLipSync === "boolean"
        ? raw.syncLipSync
        : DEFAULT_TTS_SETTINGS.syncLipSync,
  };
}

export function sanitizePersistedState(
  rawState: unknown,
  overrideCustomModels?: unknown,
): PersistedAppState {
  const parsed = isRecord(rawState) ? rawState : {};
  return {
    settings: sanitizeSettings(parsed.settings),
    selectedModelId:
      typeof parsed.selectedModelId === "string" && parsed.selectedModelId.trim()
        ? parsed.selectedModelId
        : DEFAULT_MODEL_ID,
    customModels: sanitizeCustomModels(
      overrideCustomModels !== undefined ? overrideCustomModels : parsed.customModels,
    ),
    activeExpression:
      typeof parsed.activeExpression === "string" && parsed.activeExpression.trim()
        ? parsed.activeExpression
        : null,
    chatCollapsed:
      typeof parsed.chatCollapsed === "boolean"
        ? parsed.chatCollapsed
        : INITIAL_PERSISTED_STATE.chatCollapsed,
    language:
      typeof parsed.language === "string" && parsed.language.trim()
        ? parsed.language
        : INITIAL_PERSISTED_STATE.language,
  };
}

export function normalizeChatMessages(
  rows: DatabaseSnapshot["chatMessages"],
): StoredChatMessage[] {
  return rows.map((row) => ({
    id: row.id,
    modelId: row.modelId,
    templateId: row.templateId ?? "",
    sender: row.sender === "user" ? "user" : "pet",
    text: row.text,
    createdAt: row.createdAt,
  }));
}

/**
 * Synchronous local cache read for instant initial render before SQLite hydration resolves.
 */
export function loadPersistedState(): PersistedAppState {
  if (typeof window === "undefined") {
    return {
      ...INITIAL_PERSISTED_STATE,
      settings: { ...INITIAL_PET_SETTINGS },
      customModels: [],
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...INITIAL_PERSISTED_STATE,
        settings: { ...INITIAL_PET_SETTINGS },
        customModels: [],
      };
    }
    return sanitizePersistedState(JSON.parse(raw));
  } catch {
    return {
      ...INITIAL_PERSISTED_STATE,
      settings: { ...INITIAL_PET_SETTINGS },
      customModels: [],
    };
  }
}

let pendingDbSaveTimer: number | null = null;
let inMemoryState: PersistedAppState | null = null;

export function syncInMemoryPersistedState(state: PersistedAppState): void {
  inMemoryState = state;
}

function mirrorToLocalCache(state: PersistedAppState): void {
  if (typeof window === "undefined") return;
  try {
    // Never store raw API keys in WebView localStorage when running under Tauri;
    // SQLite stores them encrypted with AES-256-GCM.
    const sanitizedForCache: PersistedAppState = isTauriEnv()
      ? {
          ...state,
          settings: {
            ...state.settings,
            apiKey: "",
          },
        }
      : state;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizedForCache));
  } catch {
    // Ignore
  }
}

/**
 * Persists app settings, AI configuration, and custom models to SQLite (`ruriru.db`)
 * in Tauri mode (with debounced writes to keep slider dragging silky-smooth),
 * and mirrors to localStorage for fast boot and browser preview fallback.
 */
export function savePersistedState(patch: Partial<PersistedAppState>): void {
  if (typeof window === "undefined") return;
  const current = inMemoryState ?? loadPersistedState();
  const next: PersistedAppState = {
    settings: patch.settings
      ? sanitizeSettings({ ...current.settings, ...patch.settings })
      : current.settings,
    selectedModelId:
      typeof patch.selectedModelId === "string" && patch.selectedModelId.trim()
        ? patch.selectedModelId
        : current.selectedModelId,
    customModels: patch.customModels
      ? sanitizeCustomModels(patch.customModels)
      : current.customModels,
    activeExpression:
      patch.activeExpression !== undefined
        ? patch.activeExpression
        : current.activeExpression,
    chatCollapsed:
      typeof patch.chatCollapsed === "boolean"
        ? patch.chatCollapsed
        : current.chatCollapsed,
    language:
      typeof patch.language === "string" && patch.language.trim()
        ? patch.language
        : current.language,
  };

  inMemoryState = next;
  mirrorToLocalCache(next);

  if (isTauriEnv()) {
    if (pendingDbSaveTimer !== null) {
      window.clearTimeout(pendingDbSaveTimer);
    }
    pendingDbSaveTimer = window.setTimeout(() => {
      pendingDbSaveTimer = null;
      const latest = inMemoryState ?? next;
      void invoke("db_save_state", {
        payload: {
          stateJson: {
            settings: latest.settings,
            selectedModelId: latest.selectedModelId,
            activeExpression: latest.activeExpression,
            chatCollapsed: latest.chatCollapsed,
            language: latest.language,
          },
          customModels: latest.customModels,
        },
      }).catch((err) => {
        console.error("[SQLite] db_save_state failed:", err);
      });
    }, 100);
  }
}

/**
 * Hydrates state, custom models, chat history, and DB metadata from SQLite (`ruriru.db`).
 * Automatically migrates legacy localStorage settings into SQLite on first run.
 */
export async function hydrateFromSQLite(): Promise<{
  state: PersistedAppState;
  chatMessages: StoredChatMessage[];
  meta: DatabaseMeta | null;
}> {
  const cached = loadPersistedState();
  if (!isTauriEnv()) {
    return { state: cached, chatMessages: [], meta: null };
  }

  try {
    const snap = await invoke<DatabaseSnapshot>("db_load_state");
    const meta: DatabaseMeta = {
      dbPath: snap.dbPath,
      dbSizeBytes: snap.dbSizeBytes,
    };

    if (!snap.hasSavedState) {
      inMemoryState = cached;
      // First SQLite boot: migrate any existing localStorage data cleanly into ruriru.db
      await invoke("db_save_state", {
        payload: {
          stateJson: {
            settings: cached.settings,
            selectedModelId: cached.selectedModelId,
            activeExpression: cached.activeExpression,
            chatCollapsed: cached.chatCollapsed,
            language: cached.language,
          },
          customModels: cached.customModels,
        },
      });
      return {
        state: cached,
        chatMessages: normalizeChatMessages(snap.chatMessages),
        meta,
      };
    }

    const restored = sanitizePersistedState(snap.stateJson, snap.customModels);
    inMemoryState = restored;
    mirrorToLocalCache(restored);
    return {
      state: restored,
      chatMessages: normalizeChatMessages(snap.chatMessages),
      meta,
    };
  } catch (err) {
    console.error("[SQLite] db_load_state failed, using local fallback:", err);
    return { state: cached, chatMessages: [], meta: null };
  }
}

export async function appendChatMessageSQLite(
  id: string,
  modelId: string,
  sender: "user" | "pet",
  text: string,
  templateId?: string | null,
): Promise<void> {
  if (!isTauriEnv()) return;
  try {
    await invoke("db_append_chat_message", {
      id,
      modelId,
      templateId: templateId ?? "",
      sender,
      text,
    });
  } catch (err) {
    console.error("[SQLite] db_append_chat_message failed:", err);
  }
}

export async function clearChatMessagesSQLite(): Promise<void> {
  if (!isTauriEnv()) return;
  try {
    await invoke("db_clear_chat_messages");
  } catch (err) {
    console.error("[SQLite] db_clear_chat_messages failed:", err);
  }
}

export async function clearTemplateChatMessagesSQLite(templateId: string): Promise<void> {
  if (!isTauriEnv()) return;
  try {
    await invoke("db_clear_chat_messages_for_template", { templateId });
  } catch (err) {
    console.error("[SQLite] db_clear_chat_messages_for_template failed:", err);
  }
}

export function clearPersistedState(): void {
  inMemoryState = null;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  if (isTauriEnv()) {
    void invoke("db_reset_settings").catch(() => {});
  }
}

export async function exportDatabaseBackup(): Promise<string | null> {
  if (!isTauriEnv()) return null;
  return invoke<string | null>("db_backup_export");
}

export async function importDatabaseBackup(): Promise<DatabaseSnapshot | null> {
  if (!isTauriEnv()) return null;
  return invoke<DatabaseSnapshot | null>("db_backup_import");
}
