export type EmotionTag =
  | "NEUTRAL"
  | "HAPPY"
  | "SHY"
  | "SAD"
  | "ANGRY"
  | "CURIOUS"
  | "SURPRISED";

export const EMOTION_TAGS: readonly EmotionTag[] = [
  "NEUTRAL",
  "HAPPY",
  "SHY",
  "SAD",
  "ANGRY",
  "CURIOUS",
  "SURPRISED",
];

const EMOTION_TAG_SET = new Set<string>(EMOTION_TAGS);

export function getEmotionPromptInstruction(
  lang: "auto" | "Indonesia" | "English" | "日本語" = "auto",
): string {
  const tagList = EMOTION_TAGS.map((t) => `[${t}]`).join(", ");
  switch (lang) {
    case "English":
      return `Start every reply with exactly ONE emotion tag from ${tagList} followed by a space, then your reply in casual spoken English. Example: "[SHY] Hmph, it's not like I was waiting for you or anything!"`;
    case "日本語":
      return `返信は必ず先頭に次の感情タグを1つだけ付けてから、自然なタメ口の日本語で話してください: ${tagList}。例: "[SHY] ふんっ、別に待ってたわけじゃないし！"`;
    default:
      return `Awali setiap balasan dengan tepat SATU tag emosi dari ${tagList} diikuti spasi, lalu balasanmu dalam bahasa santai sehari-hari. Contoh: "[SHY] Hmph, bukan berarti aku nungguin kamu ya!"`;
  }
}

const LEADING_EMOTION_REGEX =
  /^\s*\[(NEUTRAL|HAPPY|SHY|SAD|ANGRY|CURIOUS|SURPRISED)\]\s*/i;
const ANY_EMOTION_TAG_REGEX =
  /\[(NEUTRAL|HAPPY|SHY|SAD|ANGRY|CURIOUS|SURPRISED)\]/gi;
const ANY_STRAY_TAG_REGEX = /\s*\[[A-Z][A-Z0-9_]{1,19}\]\s*/g;

export interface ParsedEmotionReply {
  cleanText: string;
  emotionTag: EmotionTag;
}

/**
 * Extracts the leading `[EMOTION]` tag during streaming so the UI can
 * trigger the expression on the first token and hide the raw tag.
 */
export function stripLeadingEmotionForStream(accumulated: string): {
  emotionTag: EmotionTag | null;
  displayText: string;
} {
  const match = accumulated.match(LEADING_EMOTION_REGEX);
  if (match) {
    const upper = match[1].toUpperCase();
    return {
      emotionTag: EMOTION_TAG_SET.has(upper) ? (upper as EmotionTag) : null,
      displayText: accumulated.slice(match[0].length).trimStart(),
    };
  }
  // Hide incomplete opening tag prefix while the first token is still arriving
  const trimmed = accumulated.trimStart();
  if (trimmed.startsWith("[") && !trimmed.includes("]") && trimmed.length <= 12) {
    return { emotionTag: null, displayText: "" };
  }
  return { emotionTag: null, displayText: accumulated };
}

export function parseEmotionFromReply(
  rawText: string,
  fallbackTag: EmotionTag = "NEUTRAL",
): ParsedEmotionReply {
  let detected: EmotionTag | null = null;
  let working = rawText.trim();

  const leading = working.match(LEADING_EMOTION_REGEX);
  if (leading) {
    const upper = leading[1].toUpperCase();
    if (EMOTION_TAG_SET.has(upper)) {
      detected = upper as EmotionTag;
    }
    working = working.slice(leading[0].length);
  }

  const cleanText = working
    .replace(ANY_EMOTION_TAG_REGEX, (_match, rawTag: string) => {
      if (!detected) {
        const upper = rawTag.toUpperCase();
        if (EMOTION_TAG_SET.has(upper)) {
          detected = upper as EmotionTag;
        }
      }
      return "";
    })
    .replace(ANY_STRAY_TAG_REGEX, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  return {
    cleanText: cleanText || rawText.trim(),
    emotionTag: detected ?? fallbackTag,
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
  modelDefaults?: Partial<Record<EmotionTag, string>>,
): string | "__reset__" | null {
  if (availableExpressions.length === 0) return null;

  const pickExplicit = (candidate?: string): string | "__reset__" | null => {
    if (!candidate) return null;
    if (candidate === "__reset__") return "__reset__";
    const exact = availableExpressions.find(
      (e) => e.toLowerCase() === candidate.toLowerCase(),
    );
    return exact ?? null;
  };

  const manual = pickExplicit(customMap?.[tag]);
  if (manual) return manual;

  const modelDefault = pickExplicit(modelDefaults?.[tag]);
  if (modelDefault) return modelDefault;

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
