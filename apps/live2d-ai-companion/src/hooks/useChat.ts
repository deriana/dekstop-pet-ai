import { useCallback, useEffect, useRef, useState } from "react";
import {
  checkOllamaConnection,
  inferMoodFromText,
  sendOllamaChatStream,
} from "../services/ollama";
import type { CompanionMood } from "../types/character";
import type {
  ChatMessage,
  OllamaApiMessage,
  OllamaConnectionStatus,
} from "../types/chat";
import {
  GREETING_MESSAGE,
  MAX_HISTORY_MESSAGES,
  SPEECH_BUBBLE_AUTO_HIDE_MS,
} from "../utils/constants";

export interface UseChatOptions {
  ollamaEndpoint: string;
  model: string;
  systemPrompt: string;
}

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useChat({ ollamaEndpoint, model, systemPrompt }: UseChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [connectionStatus, setConnectionStatus] =
    useState<OllamaConnectionStatus>("checking");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [bubbleText, setBubbleText] = useState<string>(GREETING_MESSAGE);
  const [bubbleVisible, setBubbleVisible] = useState<boolean>(true);
  const [isFallbackReply, setIsFallbackReply] = useState<boolean>(false);
  const [mood, setMood] = useState<CompanionMood>("happy");

  const abortControllerRef = useRef<AbortController | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;

  const clearTimers = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (speakTimerRef.current !== null) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
  }, []);

  const scheduleBubbleAutoHide = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setBubbleVisible(false);
      setMood("neutral");
    }, SPEECH_BUBBLE_AUTO_HIDE_MS);
  }, []);

  const recheckConnection = useCallback(async () => {
    setConnectionStatus("checking");
    const result = await checkOllamaConnection(ollamaEndpoint);
    setConnectionStatus(result.ok ? "connected" : "offline");
    return result.ok;
  }, [ollamaEndpoint]);

  // Verify local Ollama availability on mount and endpoint change
  useEffect(() => {
    let active = true;
    setConnectionStatus("checking");
    checkOllamaConnection(ollamaEndpoint).then((res) => {
      if (!active) return;
      setConnectionStatus(res.ok ? "connected" : "offline");
    });
    return () => {
      active = false;
    };
  }, [ollamaEndpoint]);

  // Initial greeting speech auto-hide
  useEffect(() => {
    scheduleBubbleAutoHide();
    return () => {
      clearTimers();
      abortControllerRef.current?.abort();
    };
  }, [clearTimers, scheduleBubbleAutoHide]);

  const showCompanionSpeech = useCallback(
    (text: string, targetMood: CompanionMood = "happy") => {
      clearTimers();
      setBubbleText(text);
      setBubbleVisible(true);
      setIsFallbackReply(false);
      setMood(targetMood);
      setIsSpeaking(true);

      // Estimate brief natural speaking animation duration proportional to text length
      const durationMs = Math.min(Math.max(text.length * 42, 1100), 3400);
      speakTimerRef.current = window.setTimeout(() => {
        setIsSpeaking(false);
      }, durationMs);

      scheduleBubbleAutoHide();
    },
    [clearTimers, scheduleBubbleAutoHide],
  );

  const cancelRequest = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setIsSpeaking(false);
  }, []);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const content = rawText.trim();
      if (!content || isLoading) return;

      clearTimers();

      const userMsg: ChatMessage = {
        id: createId(),
        role: "user",
        content,
        timestamp: Date.now(),
      };

      const nextHistory = [...messagesRef.current, userMsg].slice(-MAX_HISTORY_MESSAGES);
      setMessages(nextHistory);

      const apiMessages: OllamaApiMessage[] = [
        { role: "system", content: systemPrompt },
        ...nextHistory.map((m) => ({ role: m.role, content: m.content })),
      ];

      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsLoading(true);
      setIsFallbackReply(false);
      setBubbleVisible(true);
      setBubbleText("...");
      setMood("curious");

      let startedTalking = false;

      const result = await sendOllamaChatStream({
        endpoint: ollamaEndpoint,
        model,
        messages: apiMessages,
        callbacks: {
          signal: controller.signal,
          onToken: (_token, accumulated) => {
            if (!startedTalking) {
              startedTalking = true;
              setIsSpeaking(true);
              setMood("talking");
            }
            setBubbleText(accumulated);
            setBubbleVisible(true);
          },
        },
      });

      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }

      setIsLoading(false);

      if (result.errorReason === "aborted" && !result.content) {
        setIsSpeaking(false);
        setMood("neutral");
        setBubbleText("Oke, aku berhenti dulu ya~");
        scheduleBubbleAutoHide();
        return;
      }

      const finalText = result.content;
      setBubbleText(finalText);
      setBubbleVisible(true);
      setIsFallbackReply(result.isFallback);
      setConnectionStatus(result.isFallback ? "offline" : "connected");

      const assistantMsg: ChatMessage = {
        id: createId(),
        role: "assistant",
        content: finalText,
        timestamp: Date.now(),
        isFallback: result.isFallback,
      };

      setMessages((prev) => [...prev, assistantMsg].slice(-MAX_HISTORY_MESSAGES));

      const finalMood = inferMoodFromText(content, result.isFallback);
      setMood(finalMood);

      if (!startedTalking) {
        // Fallback / non-streamed reply: run brief natural mouth animation
        setIsSpeaking(true);
        const speakMs = Math.min(Math.max(finalText.length * 36, 1200), 3200);
        speakTimerRef.current = window.setTimeout(() => {
          setIsSpeaking(false);
        }, speakMs);
      } else {
        // Smooth tail-off after last streamed token
        speakTimerRef.current = window.setTimeout(() => {
          setIsSpeaking(false);
        }, 450);
      }

      scheduleBubbleAutoHide();
    },
    [clearTimers, isLoading, model, ollamaEndpoint, scheduleBubbleAutoHide, systemPrompt],
  );

  const dismissBubble = useCallback(() => {
    setBubbleVisible(false);
  }, []);

  return {
    messages,
    connectionStatus,
    isLoading,
    isSpeaking,
    bubbleText,
    bubbleVisible,
    isFallbackReply,
    mood,
    sendMessage,
    cancelRequest,
    recheckConnection,
    showCompanionSpeech,
    dismissBubble,
  };
}
