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
  "Hmm, koneksi ke AI lokal (Ollama) lagi belum aktif nih. Jalankan `ollama serve` dulu ya biar aku bisa jawab lebih pintar!",
  "Ups, Ollama belum nyala di localhost:11434~ Sementara aku mode offline dulu ya, tapi aku tetap nemenin kamu di sini!",
  "Aku belum bisa menghubungi otak lokal aku di Ollama. Coba jalankan `ollama pull qwen2.5:3b` lalu `ollama serve` ya!",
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
