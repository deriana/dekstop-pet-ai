import type { CompanionMood } from "../types/character";

export type EmotionTag =
  | "NEUTRAL"
  | "HAPPY"
  | "SHY"
  | "SAD"
  | "ANGRY"
  | "CURIOUS"
  | "SURPRISED";

export interface TtsEmotionTuning {
  pitch: number;
  speed: number;
  energy: number;
}

export interface EmotionStateConfig {
  tag: EmotionTag;
  mood: CompanionMood;
  tts: TtsEmotionTuning;
}

/**
 * Master emotion state table for Live2D mood + future TTS voice tuning.
 * Adjust pitch/speed/energy here when tuning VOICEVOX / AivisSpeech / Edge TTS.
 */
export const EMOTION_STATES: Record<EmotionTag, EmotionStateConfig> = {
  NEUTRAL: {
    tag: "NEUTRAL",
    mood: "neutral",
    tts: { pitch: 1.0, speed: 1.0, energy: 1.0 },
  },
  HAPPY: {
    tag: "HAPPY",
    mood: "happy",
    tts: { pitch: 1.08, speed: 1.05, energy: 1.15 },
  },
  SHY: {
    tag: "SHY",
    mood: "blush",
    tts: { pitch: 1.04, speed: 0.94, energy: 0.85 },
  },
  SAD: {
    tag: "SAD",
    mood: "neutral",
    tts: { pitch: 0.92, speed: 0.88, energy: 0.75 },
  },
  ANGRY: {
    tag: "ANGRY",
    mood: "surprised",
    tts: { pitch: 1.06, speed: 1.1, energy: 1.2 },
  },
  CURIOUS: {
    tag: "CURIOUS",
    mood: "curious",
    tts: { pitch: 1.05, speed: 1.0, energy: 1.0 },
  },
  SURPRISED: {
    tag: "SURPRISED",
    mood: "surprised",
    tts: { pitch: 1.12, speed: 1.08, energy: 1.2 },
  },
};

export const EMOTION_TAGS = Object.keys(EMOTION_STATES) as EmotionTag[];

export type VocalCueTag = "BREATH" | "PAUSE" | "GIGGLE" | "SIGH" | "WHISPER";

export interface VocalCueConfig {
  tag: VocalCueTag;
  pauseMs: number;
  pitchScale: number;
  speedScale: number;
  volumeScale: number;
  textFallback: string;
}

/**
 * Vocal / prosody cue table for natural TTS pacing & intonation
 * (breath, pauses, giggles, sighs, whispers) instead of flat reading.
 */
export const PROSODY_CUES: Record<VocalCueTag, VocalCueConfig> = {
  BREATH: {
    tag: "BREATH",
    pauseMs: 220,
    pitchScale: 0.98,
    speedScale: 0.95,
    volumeScale: 0.85,
    textFallback: "",
  },
  PAUSE: {
    tag: "PAUSE",
    pauseMs: 380,
    pitchScale: 1.0,
    speedScale: 1.0,
    volumeScale: 1.0,
    textFallback: "...",
  },
  GIGGLE: {
    tag: "GIGGLE",
    pauseMs: 120,
    pitchScale: 1.12,
    speedScale: 1.08,
    volumeScale: 1.05,
    textFallback: "hehe~",
  },
  SIGH: {
    tag: "SIGH",
    pauseMs: 300,
    pitchScale: 0.9,
    speedScale: 0.86,
    volumeScale: 0.8,
    textFallback: "haaah...",
  },
  WHISPER: {
    tag: "WHISPER",
    pauseMs: 160,
    pitchScale: 0.96,
    speedScale: 0.9,
    volumeScale: 0.65,
    textFallback: "",
  },
};

export const VOCAL_CUE_TAGS = Object.keys(PROSODY_CUES) as VocalCueTag[];

export const EMOTION_PROMPT_INSTRUCTION =
  `Gunakan bahasa sehari-hari yang santai dan natural (hindari gaya kaku seperti customer service). Kamu boleh menyisipkan cue vokal (${VOCAL_CUE_TAGS.map((c) => `[${c}]`).join(", ")}) di sela kalimat, lalu akhiri setiap balasan dengan tepat satu tag emosi: ${EMOTION_TAGS.map((t) => `[${t}]`).join(", ")}. Contoh: "Hmph, [BREATH] bukan berarti aku peduli ya! [SHY]"`;

export function getEmotionPromptInstruction(
  lang: "auto" | "Indonesia" | "English" | "日本語" = "auto",
): string {
  switch (lang) {
    case "English":
      return `Use casual everyday spoken English (never stiff or robotic customer-service phrasing). You may sprinkle vocal cues (${VOCAL_CUE_TAGS.map((c) => `[${c}]`).join(", ")}) and MUST end every reply with exactly ONE emotion tag from: ${EMOTION_TAGS.map((t) => `[${t}]`).join(", ")}. Example: "Hmph, [BREATH] it's not like I'm waiting for you or anything! [SHY]"`;
    case "日本語":
      return `自然なタメ口・日常会話の日本語で話してください（です・ます調や硬いAI口調は禁止）。必要なら (${VOCAL_CUE_TAGS.map((c) => `[${c}]`).join(", ")}) を入れて、最後は必ず次の感情タグ1つだけで終わってください: ${EMOTION_TAGS.map((t) => `[${t}]`).join(", ")}。例: "ふんっ、[BREATH] 別に気にしてるわけじゃないし！ [SHY]"`;
    default:
      return EMOTION_PROMPT_INSTRUCTION;
  }
}

const EMOTION_TAG_REGEX =
  /\[(NEUTRAL|HAPPY|SHY|SAD|ANGRY|CURIOUS|SURPRISED|SMILE|BLUSH|LAUGH|CRY|MAD|SHOCK|THINK)\]/gi;
const ANY_HALLUCINATED_TAG_REGEX = /\s*\[[A-Z][A-Z0-9_]{1,19}\]\s*/g;
const VOCAL_CUE_REGEX = /\[(BREATH|PAUSE|GIGGLE|SIGH|WHISPER)\]/gi;

const TAG_ALIASES: Record<string, EmotionTag> = {
  SMILE: "HAPPY",
  LAUGH: "HAPPY",
  BLUSH: "SHY",
  CRY: "SAD",
  MAD: "ANGRY",
  SHOCK: "SURPRISED",
  THINK: "CURIOUS",
};

export interface ParsedEmotionReply {
  cleanText: string;
  emotionTag: EmotionTag;
  mood: CompanionMood;
  tts: TtsEmotionTuning;
  vocalCues: VocalCueTag[];
}

function moodToFallbackTag(mood: CompanionMood): EmotionTag {
  switch (mood) {
    case "happy":
      return "HAPPY";
    case "blush":
      return "SHY";
    case "curious":
      return "CURIOUS";
    case "surprised":
      return "SURPRISED";
    default:
      return "NEUTRAL";
  }
}

export function parseEmotionFromReply(
  rawText: string,
  fallbackMood: CompanionMood = "happy",
): ParsedEmotionReply {
  let detected: EmotionTag | null = null;
  const vocalCues: VocalCueTag[] = [];

  const cleanText = rawText
    .replace(EMOTION_TAG_REGEX, (_match, rawTag: string) => {
      const upper = rawTag.toUpperCase();
      if (upper in EMOTION_STATES) {
        detected = upper as EmotionTag;
      } else if (upper in TAG_ALIASES) {
        detected = TAG_ALIASES[upper];
      }
      return "";
    })
    .replace(VOCAL_CUE_REGEX, (_match, rawCue: string) => {
      const upper = rawCue.toUpperCase() as VocalCueTag;
      if (upper in PROSODY_CUES) {
        vocalCues.push(upper);
        return PROSODY_CUES[upper].textFallback;
      }
      return "";
    })
    .replace(ANY_HALLUCINATED_TAG_REGEX, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  const tag = detected ?? moodToFallbackTag(fallbackMood);
  const config = EMOTION_STATES[tag];

  return {
    cleanText: cleanText || rawText.trim(),
    emotionTag: tag,
    mood: config.mood,
    tts: config.tts,
    vocalCues,
  };
}

export const EMOTION_EXPRESSION_KEYWORDS: Record<EmotionTag, readonly string[]> = {
  NEUTRAL: ["neutral", "default", "normal"],
  HAPPY: ["happy", "smile", "joy", "laugh", "star", "qizi1", "photopose", "catfilter"],
  SHY: ["shy", "blush", "baozhen", "embarrass", "tapreact"],
  SAD: ["sad", "cry", "tear", "weeping", "qizi2", "blankcat"],
  ANGRY: ["angry", "mad", "annoyed", "furious"],
  CURIOUS: ["curious", "think", "wonder", "holdpen", "glasses"],
  SURPRISED: ["surprised", "shock", "white eyes", "cateyesshake"],
};

export function resolveExpressionForEmotion(
  tag: EmotionTag,
  availableExpressions: readonly string[],
  customMap?: Partial<Record<EmotionTag, string>>,
): string | "__reset__" | null {
  if (availableExpressions.length === 0) return null;

  const manual = customMap?.[tag];
  if (manual === "__reset__") return "__reset__";
  if (manual) {
    const exact = availableExpressions.find(
      (e) => e.toLowerCase() === manual.toLowerCase(),
    );
    if (exact) return exact;
  }

  const keywords = EMOTION_EXPRESSION_KEYWORDS[tag] ?? [];
  for (const kw of keywords) {
    const lowerKw = kw.toLowerCase();
    const matched = availableExpressions.find((exp) =>
      exp.toLowerCase().includes(lowerKw),
    );
    if (matched) return matched;
  }

  return tag === "NEUTRAL" ? "__reset__" : null;
}
