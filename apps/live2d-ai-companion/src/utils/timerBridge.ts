import type { CustomReminderItem, PetOverlaySettings } from "./storage";

export interface TimerSummaryItem {
  id: string;
  kind: "rest" | "water" | "custom";
  label: string;
  message: string;
  intervalMinutes: number;
  enabled: boolean;
}

export type TimerBridgeAction =
  | { action: "list" }
  | { action: "add"; label: string; message?: string; intervalMinutes: number }
  | { action: "toggle"; id: string; enabled: boolean }
  | { action: "remove"; id: string };

export interface TimerBridgeResult {
  ok: boolean;
  error?: string;
  timers?: TimerSummaryItem[];
  timer?: TimerSummaryItem;
  patch?: Partial<PetOverlaySettings>;
}

const MAX_CUSTOM_TIMERS = 20;

export function canReadTimers(
  settings: Pick<PetOverlaySettings, "timerBridgeEnabled">,
): boolean {
  return settings.timerBridgeEnabled === true;
}

export function canModifyTimers(
  settings: Pick<
    PetOverlaySettings,
    "timerBridgeEnabled" | "timerBridgeAllowModify"
  >,
): boolean {
  return (
    settings.timerBridgeEnabled === true &&
    settings.timerBridgeAllowModify === true
  );
}

export function listTimers(
  settings: Pick<PetOverlaySettings, "reactions">,
): TimerSummaryItem[] {
  const r = settings.reactions;
  const items: TimerSummaryItem[] = [
    {
      id: "rest",
      kind: "rest",
      label: "Rest Reminder",
      message: "Istirahat sebentar",
      intervalMinutes: r.restIntervalMinutes,
      enabled: r.restReminderEnabled,
    },
    {
      id: "water",
      kind: "water",
      label: "Water Reminder",
      message: "Minum air putih",
      intervalMinutes: r.waterIntervalMinutes,
      enabled: r.waterReminderEnabled,
    },
  ];
  for (const c of r.customReminders) {
    items.push({
      id: c.id,
      kind: "custom",
      label: c.label,
      message: c.message,
      intervalMinutes: c.intervalMinutes,
      enabled: c.enabled,
    });
  }
  return items;
}

export function executeTimerCommand(
  settings: Pick<
    PetOverlaySettings,
    "timerBridgeEnabled" | "timerBridgeAllowModify" | "reactions"
  >,
  cmd: TimerBridgeAction,
): TimerBridgeResult {
  if (!canReadTimers(settings)) {
    return { ok: false, error: "permission_denied" };
  }

  if (cmd.action === "list") {
    return { ok: true, timers: listTimers(settings) };
  }

  if (!canModifyTimers(settings)) {
    return { ok: false, error: "modify_not_allowed" };
  }

  const r = settings.reactions;

  if (cmd.action === "add") {
    if (r.customReminders.length >= MAX_CUSTOM_TIMERS) {
      return { ok: false, error: "max_custom_timers_reached" };
    }
    const label = cmd.label.trim().slice(0, 60);
    if (!label) return { ok: false, error: "invalid_label" };
    const intervalMinutes = Math.min(720, Math.max(1, Math.round(cmd.intervalMinutes || 15)));
    const message = (cmd.message || label).trim().slice(0, 160);
    const id = `custom_${Date.now().toString(36)}`;
    const nextItem: CustomReminderItem = {
      id,
      label,
      message,
      intervalMinutes,
      enabled: true,
    };
    return {
      ok: true,
      timer: { ...nextItem, kind: "custom" },
      patch: {
        reactions: {
          ...r,
          customReminders: [...r.customReminders, nextItem],
        },
      },
    };
  }

  if (cmd.action === "toggle") {
    if (cmd.id === "rest") {
      return {
        ok: true,
        patch: { reactions: { ...r, restReminderEnabled: cmd.enabled } },
      };
    }
    if (cmd.id === "water") {
      return {
        ok: true,
        patch: { reactions: { ...r, waterReminderEnabled: cmd.enabled } },
      };
    }
    const found = r.customReminders.some((c) => c.id === cmd.id);
    if (!found) return { ok: false, error: "timer_not_found" };
    return {
      ok: true,
      patch: {
        reactions: {
          ...r,
          customReminders: r.customReminders.map((c) =>
            c.id === cmd.id ? { ...c, enabled: cmd.enabled } : c,
          ),
        },
      },
    };
  }

  if (cmd.action === "remove") {
    if (cmd.id === "rest" || cmd.id === "water") {
      return { ok: false, error: "cannot_remove_builtin_timer" };
    }
    const nextList = r.customReminders.filter((c) => c.id !== cmd.id);
    if (nextList.length === r.customReminders.length) {
      return { ok: false, error: "timer_not_found" };
    }
    return {
      ok: true,
      patch: { reactions: { ...r, customReminders: nextList } },
    };
  }

  return { ok: false, error: "command_not_allowed" };
}
