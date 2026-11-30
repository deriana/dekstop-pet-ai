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
}

const MAX_DEV_LOGS = 300;
const logBuffer: DevLogEntry[] = [];
const listeners = new Set<(entries: DevLogEntry[]) => void>();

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
  logBuffer.push(entry);
  if (logBuffer.length > MAX_DEV_LOGS) {
    logBuffer.splice(0, logBuffer.length - MAX_DEV_LOGS);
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
  notifyListeners();
}

export function subscribeDevLogs(listener: (entries: DevLogEntry[]) => void): () => void {
  listeners.add(listener);
  listener([...logBuffer]);
  return () => {
    listeners.delete(listener);
  };
}
