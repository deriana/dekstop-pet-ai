import type { CompanionMood, CompanionSettings } from "../types/character";

export const MODEL_URL = "/models/huohuo/huohuo.model3.json";

export const DEFAULT_SYSTEM_PROMPT =
  "You are a cheerful anime-style desktop companion. You speak naturally in Indonesian, have a warm and expressive personality, and respond like a friendly virtual character. Keep responses concise and engaging (1-3 short sentences). You may occasionally use light anime-style expressions, but avoid excessive roleplay.";

export const DEFAULT_SETTINGS: CompanionSettings = {
  ollamaEndpoint: "http://localhost:11434",
  model: "qwen2.5:3b",
  characterScale: 1.0,
  uiOpacity: 0.88,
  clickThrough: false,
  alwaysOnTop: true,
  interactionSensitivity: 0.75,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
};

export const AVAILABLE_MODELS = [
  "qwen2.5:3b",
  "qwen2.5:7b",
  "llama3.2:3b",
  "gemma2:2b",
] as const;

export const MAX_HISTORY_MESSAGES = 14;
export const OLLAMA_REQUEST_TIMEOUT_MS = 45_000;
export const OLLAMA_HEALTH_TIMEOUT_MS = 4_000;
export const DRAG_THRESHOLD_PX = 6;
export const SPEECH_BUBBLE_AUTO_HIDE_MS = 14_000;

/**
 * Candidate expression names per semantic mood.
 * Includes both standard generic names and Kamiyahakuko's registered expressions
 * so any Live2D model gracefully resolves the first matching expression.
 */
export const EXPRESSION_MAP: Record<CompanionMood, readonly string[]> = {
  neutral: ["Neutral", "Default", "Glasses"],
  happy: ["Happy", "Smile", "PhotoPose", "CatFilter"],
  blush: ["Blush", "Happy", "CatFilter", "TapReact"],
  curious: ["Curious", "Think", "HoldPen", "Glasses"],
  surprised: ["Surprised", "Shock", "CatEyesShake", "BlankCat"],
  talking: ["Talking", "Happy", "TapReact"],
};

export const TAP_REACTIONS: Record<string, readonly string[]> = {
  head: [
    "Eh, jangan dielus terus dong~ hehe!",
    "Nyaa~ kepala aku geli tau!",
    "Hehe, makasih ya udah nyapa aku~",
  ],
  body: [
    "Halo! Ada yang bisa aku bantu hari ini?",
    "Eh, kaget aku! Mau ngobrol apa nih?",
    "Aku selalu standby nemenin kamu di desktop~",
  ],
  default: [
    "Hai hai! Lagi sibuk apa nih?",
    "Klik-klik terus nih, lagi bosen ya? Hehe~",
    "Aku di sini! Tulis aja di kolom chat bawah kalau mau ngobrol!",
  ],
};

export const OFFLINE_FALLBACK_REPLIES: readonly string[] = [
  "Hmm, koneksi ke AI sedang belum aktif nih. Cek endpoint atau pastikan layanan AI sudah berjalan ya!",
  "Ups, belum bisa terhubung ke provider AI saat ini~ Sementara aku mode offline dulu ya, tapi aku tetap nemenin kamu di sini!",
  "Aku belum bisa menghubungi layanan AI. Coba cek pengaturan di tab Chat -> API Key ya!",
];

export const GREETING_MESSAGE =
  "Halo! Aku companion desktop kamu~ Klik aku atau ketik pesan di bawah buat ngobrol ya!";

export const DRAG_REACTIONS: Record<"up" | "down" | "left" | "right", readonly string[]> = {
  up: [
    "Kyaa!? Aku diangkat ke atas! Tinggi banget~",
    "Waaah! Jangan angkat tinggi-tinggi dong, pusing!",
  ],
  down: [
    "Hup! Diturunin pelan-pelan ya~",
    "Eh eh, mau ditaruh di bawah ya? Oke siap!",
  ],
  left: [
    "Wuuush~ geser ke kiri! Pegangan dulu!",
    "Ehh? Mau pindah ke sebelah kiri layar ya?",
  ],
  right: [
    "Wuuush~ pindah ke kanan! Seru juga digeser-geser~",
    "Kyaa! Geser ke kanan nih, hati-hati ya~",
  ],
};

export const PET_HEAD_REACTIONS: readonly string[] = [
  "Nyaa~ enak banget dielus kepalanya~",
  "Hehe~ jangan berhenti ngelusnya dong!",
  "Uwaa~ rambut aku jadi berantakan, tapi suka sih~",
];

export const HOLD_REACTIONS: readonly string[] = [
  "Eh? Kenapa aku dipegangin terus nih~?",
  "Tunggu... kok diem aja sambil megangin aku? Malu tau!",
  "H-halo? Mau mindahin aku atau cuma megangin doang nih~?",
];

export const MOCK_COMPANION_REPLIES: readonly string[] = [
  "Kyaa!? Tunggu, jangan tiba-tiba nyapa begitu dong! Bikin kaget aja~",
  "Hehe, aku selalu standby nemenin kamu di desktop kok! Lagi ngerjain apa nih?",
  "Wah menarik banget~ (Mode Mock UI aktif, nanti kalau AI sudah dinyalakan aku bakal jawab lebih pintar lagi!)",
  "Ehh? Mau ganti ekspresi atau ukuran aku? Buka aja Control Center ya!",
  "Nyaa~ makasih udah ngajak aku ngobrol! Semangat ya hari ini~",
];

export const PET_EVENTS = {
  SETTINGS_PATCH: "pet:settings-patch",
  SWITCH_MODEL: "pet:switch-model",
  RELOAD_MODEL: "pet:reload-model",
  TRIGGER_EXPRESSION: "pet:trigger-expression",
  RESET_EXPRESSION: "pet:reset-expression",
  TRIGGER_MOTION: "pet:trigger-motion",
  SET_PARAMETER: "pet:set-parameter",
  RESET_PARAMETERS: "pet:reset-parameters",
  MOCK_USER_SEND: "pet:mock-user-send",
  MOCK_SPEAK: "pet:mock-speak",
  TEST_REMINDER: "pet:test-reminder",
  FPS_UPDATE: "pet:fps-update",
  LANGUAGE_CHANGE: "pet:language-change",
  DEV_LOG: "pet:dev-log",
  STATE_SYNC: "pet:state-sync",
  REQUEST_STATE: "pet:request-state",
} as const;

export type PetBubbleLang = "Indonesia" | "English" | "日本語";

export function resolvePetBubbleLanguage(
  aiResponseLanguage: string | undefined,
  uiLanguage: string,
): PetBubbleLang {
  const candidate =
    aiResponseLanguage && aiResponseLanguage !== "auto"
      ? aiResponseLanguage
      : uiLanguage;
  if (candidate === "English" || candidate === "日本語") return candidate;
  return "Indonesia";
}

export interface LocalizedPetReactions {
  greeting: string;
  drag: Record<"up" | "down" | "left" | "right", readonly string[]>;
  petHead: readonly string[];
  hold: readonly string[];
  tap: Record<"head" | "body" | "default", readonly string[]>;
  restReminderLabel: string;
  restReminderMessage: (minutes: number) => string;
  waterReminderLabel: string;
  waterReminderMessage: string;
}

const PET_REACTIONS_BY_LANG: Record<PetBubbleLang, LocalizedPetReactions> = {
  Indonesia: {
    greeting: GREETING_MESSAGE,
    drag: DRAG_REACTIONS,
    petHead: PET_HEAD_REACTIONS,
    hold: HOLD_REACTIONS,
    tap: {
      head: TAP_REACTIONS.head,
      body: TAP_REACTIONS.body,
      default: TAP_REACTIONS.default,
    },
    restReminderLabel: "Istirahat & Peregangan",
    restReminderMessage: (m) =>
      `Sudah ${m} menit nih~ Yuk istirahat sebentar, lemaskan bahu dan mata kamu!`,
    waterReminderLabel: "Minum Air",
    waterReminderMessage:
      "Waktunya minum air putih dulu ya~ Biar tetap fokus dan nggak dehidrasi!",
  },
  English: {
    greeting:
      "Hey! I'm all set on your desktop~ Click me or drop a message below whenever you wanna chat!",
    drag: {
      up: [
        "Whoa!? You're lifting me up so high!",
        "Heyy! Don't dangle me up here, I'm getting dizzy!",
      ],
      down: [
        "Hup! Setting me down gently, okay~",
        "Oh, putting me down lower? Gotcha!",
      ],
      left: [
        "Whoosh~ sliding to the left! Hold on!",
        "Ooh, moving me to the left side of the screen?",
      ],
      right: [
        "Whoosh~ moving right! Kinda fun being dragged around~",
        "Whoa! Sliding to the right, careful there~",
      ],
    },
    petHead: [
      "Nyaa~ headpats feel so nice~",
      "Hehe~ don't stop petting me yet!",
      "Wah~ you're messing up my hair, but I like it~",
    ],
    hold: [
      "Huh? Why are you holding onto me like this~?",
      "Wait... why are you just holding me still? That's kinda embarrassing!",
      "H-hello? Are you gonna move me or just hold me here~?",
    ],
    tap: {
      head: [
        "Hey, quit patting my head so much~ hehe!",
        "Nyaa~ that tickles my head!",
        "Hehe, thanks for saying hi~",
      ],
      body: [
        "Hey! Anything I can help with today?",
        "Whoa, startled me! What's up?",
        "I'm always chillin' here on your desktop~",
      ],
      default: [
        "Hey hey! Whatcha working on?",
        "Keep poking me, huh? Bored? Hehe~",
        "I'm right here! Type in the chat bar below if you wanna talk!",
      ],
    },
    restReminderLabel: "Rest & Stretch",
    restReminderMessage: (m) =>
      `It's been ${m} minutes~ Take a quick breather, stretch your shoulders and rest your eyes!`,
    waterReminderLabel: "Drink Water",
    waterReminderMessage:
      "Time for a sip of water~ Stay hydrated and keep your focus sharp!",
  },
  日本語: {
    greeting:
      "やっほー！デスクトップで待機してるよ〜！話したいときはクリックするか下のチャットに書いてね！",
    drag: {
      up: [
        "きゃっ！？そんな高いところまで持ち上げないでよ〜！",
        "うわっ！高すぎて目が回っちゃうってば！",
      ],
      down: [
        "よっと！そーっと降ろしてね〜",
        "ん？下に移動するの？りょうかーい！",
      ],
      left: [
        "わっ〜左にスライド！落ちないように捕まってよっと！",
        "えっ、画面の左側に引っ越し？",
      ],
      right: [
        "うぉっ〜右へ移動！こうやって動かされるのも楽しいかも〜",
        "きゃっ！右に動かしてるの？気をつけてよね〜",
      ],
    },
    petHead: [
      "にゃ〜、頭なでなで気持ちいい〜",
      "へへ〜、もっとなでていいんだよ！",
      "うわっ〜髪がぐしゃぐしゃになるけど…嫌じゃないかも〜",
    ],
    hold: [
      "えっ？なんでずっと掴んだままなの〜？",
      "ちょっと…じっと持たれてると恥ずかしいんだけど！",
      "も、もしもし？動かすの？それともこのまま掴んでるだけ〜？",
    ],
    tap: {
      head: [
        "ちょっ、そんな頭ばっかりなでないでよ〜へへ！",
        "にゃっ〜くすぐったいってば！",
        "へへ、声かけてくれてありがと〜",
      ],
      body: [
        "やっほー！今日は何か用事ある？",
        "わっ、びっくりした！どうしたの？",
        "いつでもデスクトップで待機してるからね〜",
      ],
      default: [
        "やっほー！今なにしてるの？",
        "つついてばっかりで暇なの？へへ〜",
        "ここにいるよ！話したいことがあったら下のチャットに書いてね！",
      ],
    },
    restReminderLabel: "休憩＆ストレッチ",
    restReminderMessage: (m) =>
      `もう${m}分経ったよ〜！少し肩を回して目も休ませよっか！`,
    waterReminderLabel: "水分補給",
    waterReminderMessage:
      "そろそろお水飲もうよ〜！ちゃんと水分とって集中力キープしよ！",
  },
};

export function getLocalizedPetReactions(lang: PetBubbleLang): LocalizedPetReactions {
  return PET_REACTIONS_BY_LANG[lang];
}
