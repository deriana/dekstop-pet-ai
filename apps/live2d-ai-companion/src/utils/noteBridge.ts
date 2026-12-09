import { invoke } from "@tauri-apps/api/core";
import type { PetOverlaySettings } from "./storage";

export interface NoteEntry {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export type NoteBridgeCommand =
  | { action: "list" }
  | { action: "add"; title: string; content: string }
  | { action: "delete"; id: string };

export interface NoteBridgeResult {
  ok: boolean;
  error?: string;
  notes?: NoteEntry[];
  note?: NoteEntry;
}

export function canAccessNotes(
  settings: Pick<PetOverlaySettings, "noteBridgeEnabled">,
): boolean {
  return settings.noteBridgeEnabled === true;
}

export function canDeleteNotes(
  settings: Pick<
    PetOverlaySettings,
    "noteBridgeEnabled" | "noteBridgeAllowDelete"
  >,
): boolean {
  return (
    settings.noteBridgeEnabled === true &&
    settings.noteBridgeAllowDelete === true
  );
}

export async function executeNoteCommand(
  settings: Pick<
    PetOverlaySettings,
    "noteBridgeEnabled" | "noteBridgeAllowDelete"
  >,
  cmd: NoteBridgeCommand,
): Promise<NoteBridgeResult> {
  if (!canAccessNotes(settings)) {
    return { ok: false, error: "permission_denied" };
  }
  if (cmd.action === "delete" && !canDeleteNotes(settings)) {
    return { ok: false, error: "delete_not_allowed" };
  }

  try {
    if (cmd.action === "list") {
      const notes = await invoke<NoteEntry[]>("db_notes_list");
      return { ok: true, notes };
    }
    if (cmd.action === "add") {
      const note = await invoke<NoteEntry>("db_notes_add", {
        title: cmd.title,
        content: cmd.content,
      });
      return { ok: true, note };
    }
    if (cmd.action === "delete") {
      await invoke("db_notes_delete", { id: cmd.id });
      return { ok: true };
    }
    return { ok: false, error: "command_not_allowed" };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
