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

export const EMOTION_PROMPT_INSTRUCTION =
  `Akhiri setiap balasan dengan tepat satu tag emosi berikut: ${EMOTION_TAGS.map((t) => `[${t}]`).join(", ")}. Contoh: "Hmph, bukan berarti aku peduli! [SHY]"`;

const EMOTION_TAG_REGEX =
  /\[(NEUTRAL|HAPPY|SHY|SAD|ANGRY|CURIOUS|SURPRISED)\]/gi;

export interface ParsedEmotionReply {
  cleanText: string;
  emotionTag: EmotionTag;
  mood: CompanionMood;
  tts: TtsEmotionTuning;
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
  const cleanText = rawText
    .replace(EMOTION_TAG_REGEX, (_match, rawTag: string) => {
      const upper = rawTag.toUpperCase() as EmotionTag;
      if (upper in EMOTION_STATES) {
        detected = upper;
      }
      return "";
    })
    .replace(/\s{2,}/g, " ")
    .trim();

  const tag = detected ?? moodToFallbackTag(fallbackMood);
  const config = EMOTION_STATES[tag];

  return {
    cleanText: cleanText || rawText.trim(),
    emotionTag: tag,
    mood: config.mood,
    tts: config.tts,
  };
}
