import { emit } from "@tauri-apps/api/event";
import { PET_EVENTS } from "./constants";

export type DevLogLevel = "info" | "warn" | "error";
export type DevLogCategory = "model" | "api" | "tts" | "db" | "system";
export type DevLogSource = "pet" | "dashboard";

export interface DevLogEntry {
  id: string;
  timestamp: string;
  source: DevLogSource;
  level: DevLogLevel;
  category: DevLogCategory;
  message: string;
  detail?: string;
  count?: number;
}

const MAX_DEV_LOGS = 300;
const DEDUP_WINDOW_MS = 1500;
const logBuffer: DevLogEntry[] = [];
const logTimestamps = new Map<string, number>();
const listeners = new Set<(entries: DevLogEntry[]) => void>();
let currentLogLanguage = "Indonesia";

try {
  if (typeof window !== "undefined" && window.localStorage) {
    const raw = window.localStorage.getItem("ruriru_companion_state_v1");
    if (raw) {
      const parsed = JSON.parse(raw) as { language?: unknown };
      if (typeof parsed.language === "string" && parsed.language) {
        currentLogLanguage = parsed.language;
      }
    }
  }
} catch {
  // Ignore boot cache read errors
}

export function setDevLogLanguage(language: string): void {
  if (language) currentLogLanguage = language;
}

export function logText(id: string, en: string, jp?: string): string {
  if (currentLogLanguage === "English") return en;
  if (currentLogLanguage === "日本語") return jp ?? en;
  return id;
}

function isTauriEnv(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function detectWindowSource(): DevLogSource {
  if (typeof window === "undefined") return "dashboard";
  const params = new URLSearchParams(window.location.search);
  return params.get("window") === "dashboard" ? "dashboard" : "pet";
}

function formatTimeNow(): string {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

function notifyListeners(): void {
  const snapshot = [...logBuffer];
  for (const fn of listeners) {
    fn(snapshot);
  }
}

export function appendDevLogEntry(entry: DevLogEntry): void {
  if (logBuffer.some((item) => item.id === entry.id)) return;

  const now = Date.now();
  const last = logBuffer[logBuffer.length - 1];
  if (
    last &&
    last.source === entry.source &&
    last.level === entry.level &&
    last.category === entry.category &&
    last.message === entry.message &&
    (last.detail ?? "") === (entry.detail ?? "")
  ) {
    const lastMs = logTimestamps.get(last.id) ?? 0;
    if (now - lastMs <= DEDUP_WINDOW_MS) {
      last.count = (last.count ?? 1) + 1;
      last.timestamp = entry.timestamp;
      logTimestamps.set(last.id, now);
      notifyListeners();
      return;
    }
  }

  logBuffer.push(entry);
  logTimestamps.set(entry.id, now);
  if (logBuffer.length > MAX_DEV_LOGS) {
    const removed = logBuffer.splice(0, logBuffer.length - MAX_DEV_LOGS);
    for (const r of removed) logTimestamps.delete(r.id);
  }
  notifyListeners();
}

/**
 * Records a structured diagnostic log entry and broadcasts it across Tauri windows
 * so the Developer Terminal in Control Center captures Pet & Dashboard events alike.
 */
export function pushDevLog(
  category: DevLogCategory,
  level: DevLogLevel,
  message: string,
  detail?: string,
): void {
  const entry: DevLogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: formatTimeNow(),
    source: detectWindowSource(),
    level,
    category,
    message,
    ...(detail ? { detail } : {}),
  };

  appendDevLogEntry(entry);

  if (isTauriEnv()) {
    void emit(PET_EVENTS.DEV_LOG, entry).catch(() => {});
  }
}

export function getDevLogs(): DevLogEntry[] {
  return [...logBuffer];
}

export function clearDevLogs(): void {
  logBuffer.length = 0;
  logTimestamps.clear();
  notifyListeners();
}

export function subscribeDevLogs(listener: (entries: DevLogEntry[]) => void): () => void {
  listeners.add(listener);
  listener([...logBuffer]);
  return () => {
    listeners.delete(listener);
  };
}
