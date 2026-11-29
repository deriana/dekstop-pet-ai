import { useCallback, useState } from "react";
import { FloatingToolbar } from "./components/FloatingToolbar";
import { Live2DCanvas } from "./components/Live2DCanvas";
import { SettingsPanel } from "./components/SettingsPanel";
import { useLive2D } from "./hooks/useLive2D";
import { isTauriRuntime, useWindowInteraction } from "./hooks/useWindowInteraction";
import type { CompanionSettings } from "./types/character";
import { DEFAULT_SETTINGS } from "./utils/constants";

/**
 * Pure Live2D Desktop Pet Mode (AI / Ollama intentionally disabled for initial desktop render phase).
 * AI service & chat components remain available in src/services/ollama.ts and src/hooks/useChat.ts
 * when ready to enable conversational mode.
 */
export function App() {
  const [settings, setSettings] = useState<CompanionSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  const updateSettings = useCallback((patch: Partial<CompanionSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const inTauri = isTauriRuntime();

  const live2d = useLive2D({
    // In Tauri desktop mode, the transparent window itself resizes with characterScale
    // so the character fills the canvas without ever getting clipped at the edges.
    scale: inTauri ? 1.0 : settings.characterScale,
    sensitivity: settings.interactionSensitivity,
    isSpeaking: false,
    mood: "neutral",
  });

  const handleCharacterClick = useCallback(
    (localX: number, localY: number) => {
      live2d.triggerTap(localX, localY);
    },
    [live2d],
  );

  const handleClickThroughSync = useCallback((enabled: boolean) => {
    setSettings((prev) =>
      prev.clickThrough === enabled ? prev : { ...prev, clickThrough: enabled },
    );
  }, []);

  const windowInteraction = useWindowInteraction({
    clickThrough: settings.clickThrough,
    alwaysOnTop: settings.alwaysOnTop,
    settingsOpen,
    characterScale: settings.characterScale,
    onClickThroughSync: handleClickThroughSync,
    onGlobalCursorMove: live2d.setPointerNormalized,
    onCharacterClick: handleCharacterClick,
    isPointInsideCharacter: live2d.isPointInsideCharacter,
  });

  return (
    <main className="companion-root">
      <Live2DCanvas
        containerRef={live2d.containerRef}
        loadState={live2d.loadState}
        errorCode={live2d.errorCode}
        errorMessage={live2d.errorMessage}
        clickThrough={settings.clickThrough}
        onPointerDown={windowInteraction.handleCanvasPointerDown}
        onPointerMove={windowInteraction.handleCanvasPointerMove}
        onPointerUp={windowInteraction.handleCanvasPointerUp}
        onPointerCancel={windowInteraction.handleCanvasPointerCancel}
        onRetry={live2d.reloadModel}
      />

      <FloatingToolbar
        clickThrough={settings.clickThrough}
        alwaysOnTop={settings.alwaysOnTop}
        settingsOpen={settingsOpen}
        opacity={settings.uiOpacity}
        onToggleClickThrough={() =>
          updateSettings({ clickThrough: !settings.clickThrough })
        }
        onToggleAlwaysOnTop={() =>
          updateSettings({ alwaysOnTop: !settings.alwaysOnTop })
        }
        onToggleSettings={() => setSettingsOpen((prev) => !prev)}
        onMinimize={windowInteraction.minimizeWindow}
        onExit={windowInteraction.exitApplication}
      />

      {settings.clickThrough && !settingsOpen && (
        <div className="click-through-badge">
          Click-Through Aktif • Hover toolbar kanan atas untuk nonaktifkan
        </div>
      )}

      <SettingsPanel
        open={settingsOpen}
        settings={settings}
        availableExpressions={live2d.availableExpressions}
        onTriggerExpression={live2d.triggerExpression}
        onUpdate={updateSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </main>
  );
}
