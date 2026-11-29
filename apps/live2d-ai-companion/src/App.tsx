import { useCallback, useState } from "react";
import { ChatInput } from "./components/ChatInput";
import { FloatingToolbar } from "./components/FloatingToolbar";
import { Live2DCanvas } from "./components/Live2DCanvas";
import { SettingsPanel } from "./components/SettingsPanel";
import { SpeechBubble } from "./components/SpeechBubble";
import { useChat } from "./hooks/useChat";
import { useLive2D } from "./hooks/useLive2D";
import { useWindowInteraction } from "./hooks/useWindowInteraction";
import type { CompanionSettings } from "./types/character";
import { DEFAULT_SETTINGS } from "./utils/constants";

export function App() {
  const [settings, setSettings] = useState<CompanionSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  const updateSettings = useCallback((patch: Partial<CompanionSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const chat = useChat({
    ollamaEndpoint: settings.ollamaEndpoint,
    model: settings.model,
    systemPrompt: settings.systemPrompt,
  });

  const live2d = useLive2D({
    scale: settings.characterScale,
    sensitivity: settings.interactionSensitivity,
    isSpeaking: chat.isSpeaking,
    mood: chat.mood,
  });

  const handleCharacterClick = useCallback(
    (localX: number, localY: number) => {
      const event = live2d.triggerTap(localX, localY);
      if (event) {
        chat.showCompanionSpeech(
          event.reactionText,
          event.hitArea === "head" ? "blush" : "happy",
        );
      }
    },
    [chat, live2d],
  );

  const handleClickThroughSync = useCallback((enabled: boolean) => {
    setSettings((prev) =>
      prev.clickThrough === enabled ? prev : { ...prev, clickThrough: enabled },
    );
  }, []);

  const windowInteraction = useWindowInteraction({
    clickThrough: settings.clickThrough,
    alwaysOnTop: settings.alwaysOnTop,
    onClickThroughSync: handleClickThroughSync,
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

      {settings.clickThrough && (
        <div className="click-through-badge">
          Click-Through Aktif • Klik ikon Tray untuk membuka kunci
        </div>
      )}

      <SpeechBubble
        text={chat.bubbleText}
        visible={chat.bubbleVisible && !settingsOpen}
        isLoading={chat.isLoading}
        isFallback={chat.isFallbackReply}
        opacity={settings.uiOpacity}
        onDismiss={chat.dismissBubble}
      />

      <ChatInput
        isLoading={chat.isLoading}
        connectionStatus={chat.connectionStatus}
        opacity={settings.uiOpacity}
        disabled={settings.clickThrough}
        onSend={chat.sendMessage}
        onCancel={chat.cancelRequest}
      />

      <SettingsPanel
        open={settingsOpen}
        settings={settings}
        connectionStatus={chat.connectionStatus}
        onUpdate={updateSettings}
        onRecheckConnection={chat.recheckConnection}
        onClose={() => setSettingsOpen(false)}
      />
    </main>
  );
}
