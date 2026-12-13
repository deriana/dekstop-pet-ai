import { describe, expect, it } from "vitest";
import {
  parseEmotionFromReply,
  resolveExpressionForEmotion,
  stripLeadingEmotionForStream,
} from "../utils/emotions";

describe("emotions", () => {
  it("parses leading emotion tag and strips it from cleanText", () => {
    const parsed = parseEmotionFromReply("[SHY] Hmph, bukan berarti aku peduli!");
    expect(parsed.emotionTag).toBe("SHY");
    expect(parsed.cleanText).toBe("Hmph, bukan berarti aku peduli!");
  });

  it("falls back to trailing emotion tag when leading tag is absent", () => {
    const parsed = parseEmotionFromReply("Seneng banget hari ini! [HAPPY]");
    expect(parsed.emotionTag).toBe("HAPPY");
    expect(parsed.cleanText).toBe("Seneng banget hari ini!");
  });

  it("uses fallbackTag when no valid emotion tag is present", () => {
    const parsed = parseEmotionFromReply("Halo apa kabar?", "CURIOUS");
    expect(parsed.emotionTag).toBe("CURIOUS");
    expect(parsed.cleanText).toBe("Halo apa kabar?");
  });

  it("strips leading emotion tag during streaming and hides incomplete prefix", () => {
    expect(stripLeadingEmotionForStream("[HAP")).toEqual({
      emotionTag: null,
      displayText: "",
    });
    expect(stripLeadingEmotionForStream("[HAPPY] Hai kamu!")).toEqual({
      emotionTag: "HAPPY",
      displayText: "Hai kamu!",
    });
  });

  it("resolves expressions with customMap > modelDefaults > keywords", () => {
    const avail = ["StarEyes", "HeartEyes", "Cry", "Angry"];
    expect(
      resolveExpressionForEmotion(
        "HAPPY",
        avail,
        { HAPPY: "HeartEyes" },
        { HAPPY: "StarEyes" },
      ),
    ).toBe("HeartEyes");

    expect(
      resolveExpressionForEmotion("HAPPY", avail, undefined, { HAPPY: "StarEyes" }),
    ).toBe("StarEyes");

    expect(resolveExpressionForEmotion("SAD", avail)).toBe("Cry");
    expect(resolveExpressionForEmotion("NEUTRAL", avail)).toBe("__reset__");
  });
});
