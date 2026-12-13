import type { CharacterModelProfile } from "../types/character";

export const DEFAULT_MODEL_ID = "witch";

export const BUNDLED_MODELS: readonly CharacterModelProfile[] = [
  {
    id: "witch",
    name: "Witch (魔女)",
    subtitle: "Live2D Cubism 5 • 12 Ekspresi • Idle Motion",
    modelUrl: "/models/character/character.model3.json",
    format: "Live2D Cubism 5 (.moc3)",
    source: "bundled",
    expressionLabels: {
      StarEyes: "Mata Bintang",
      HeartEyes: "Mata Hati",
      Angry: "Marah",
      Cry: "Menangis",
      DarkFace: "Wajah Gelap",
      HatToggle: "Toggle Topi",
      GlassesToggle: "Toggle Kacamata",
      RibbonToggle: "Toggle Pita",
      GhostToggle: "Toggle Hantu Kecil",
      StaffSummon: "Panggil Tongkat",
      GamingPose: "Pose Gaming",
      MicPose: "Pose Mikrofon",
    },
    motionLabels: {
      "Scene1.motion3.json": "Idle",
    },
    emotionDefaults: {
      NEUTRAL: "__reset__",
      HAPPY: "StarEyes",
      SHY: "HeartEyes",
      SAD: "Cry",
      ANGRY: "Angry",
      CURIOUS: "GlassesToggle",
      SURPRISED: "DarkFace",
    },
  },
  {
    id: "huohuo",
    name: "Huohuo (霍霍)",
    subtitle: "Live2D Cubism 4/5 • 6 Ekspresi • 7 Motions",
    modelUrl: "/models/huohuo/huohuo.model3.json",
    format: "Live2D Cubism 4/5 (.moc3)",
    source: "bundled",
    expressionLabels: {
      HugPillow: "Bawa Bantal",
      Flag1: "Tongkat Bendera 1",
      Flag2: "Tongkat Bendera 2",
      Angry: "Marah",
      Cry: "Menangis",
      WhiteEyes: "Kaget",
    },
    motionLabels: {
      "Scene1.motion3.json": "Idle Ekor",
      "haoqi.motion3.json": "Penasaran",
      "yaotou.motion3.json": "Geleng Kepala",
      "qizi.motion3.json": "Ayun Tongkat",
      "keshui.motion3.json": "Mengantuk",
      "linghun.motion3.json": "Roh Keluar",
      "zhentou.motion3.json": "Peluk Bantal",
    },
    emotionDefaults: {
      NEUTRAL: "__reset__",
      HAPPY: "Flag1",
      SHY: "HugPillow",
      SAD: "Cry",
      ANGRY: "Angry",
      CURIOUS: "Flag2",
      SURPRISED: "WhiteEyes",
    },
  },
];

export function getAllModels(
  customModels: readonly CharacterModelProfile[],
): CharacterModelProfile[] {
  const seen = new Set<string>(BUNDLED_MODELS.map((m) => m.id));
  const filteredCustom = customModels.filter((m) => !seen.has(m.id));
  return [...BUNDLED_MODELS, ...filteredCustom];
}

export function resolveActiveModel(
  allModels: readonly CharacterModelProfile[],
  selectedModelId: string,
): CharacterModelProfile {
  return (
    allModels.find((m) => m.id === selectedModelId) ??
    allModels[0] ??
    BUNDLED_MODELS[0]
  );
}

export function createCustomModelProfile(
  rawName: string,
  rawUrl: string,
): CharacterModelProfile | null {
  const name = rawName.trim();
  let modelUrl = rawUrl.trim();
  if (!name || !modelUrl) return null;

  // Allow relative public/ path like "models/foo/foo.model3.json"
  if (
    !modelUrl.startsWith("/") &&
    !modelUrl.startsWith("http://") &&
    !modelUrl.startsWith("https://")
  ) {
    modelUrl = `/${modelUrl}`;
  }

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return {
    id: `custom-${slug || "model"}-${Date.now().toString(36)}`,
    name,
    subtitle: "Custom Live2D Model Slot",
    modelUrl,
    format: "Live2D Cubism 3/4/5 (.model3.json)",
    source: "custom",
  };
}
