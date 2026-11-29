use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, State, Window,
};

struct ClickThroughState(AtomicBool);

/// Enables or disables OS-level click-through on the companion window.
///
/// Platform notes:
/// - Windows: Supported natively via Win32 `WS_EX_TRANSPARENT`. When `ignore = true`,
///   all pointer events pass through the window rectangle until disabled via the system tray.
/// - macOS: Supported via `NSWindow.ignoresMouseEvents`.
/// - Linux (X11/Wayland): Supported on X11; Wayland compositors vary in input-region support.
#[tauri::command]
fn set_ignore_cursor(
    window: Window,
    state: State<'_, ClickThroughState>,
    ignore: bool,
) -> Result<(), String> {
    window
        .set_ignore_cursor_events(ignore)
        .map_err(|err| format!("Failed to update ignore cursor state: {err}"))?;
    state.0.store(ignore, Ordering::SeqCst);
    let _ = window.emit("click-through-changed", ignore);
    Ok(())
}

/// Toggles window always-on-top state with explicit error handling.
#[tauri::command]
fn set_always_on_top(window: Window, always_on_top: bool) -> Result<(), String> {
    window
        .set_always_on_top(always_on_top)
        .map_err(|err| format!("Failed to update always-on-top state: {err}"))
}

/// Starts native OS dragging for the companion window.
#[tauri::command]
fn start_window_drag(window: Window) -> Result<(), String> {
    window
        .start_dragging()
        .map_err(|err| format!("Failed to start window dragging: {err}"))
}

/// Minimizes the companion window so it can be restored from the taskbar or system tray.
#[tauri::command]
fn minimize_companion(window: Window) -> Result<(), String> {
    window
        .minimize()
        .map_err(|err| format!("Failed to minimize window: {err}"))
}

/// Gracefully exits the companion application.
#[tauri::command]
fn exit_companion(app: AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ClickThroughState(AtomicBool::new(false)))
        .setup(|app| {
            // Ensure main window always starts interactive (never locked in click-through)
            if let Some(main_window) = app.get_webview_window("main") {
                let _ = main_window.set_ignore_cursor_events(false);
            }

            // Build System Tray menu so the user can ALWAYS recover from click-through mode
            let toggle_ct = MenuItem::with_id(
                app,
                "toggle_click_through",
                "Toggle Click-Through (Unlock)",
                true,
                None::<&str>,
            )?;
            let show_item = MenuItem::with_id(
                app,
                "show_companion",
                "Show / Focus Companion",
                true,
                None::<&str>,
            )?;
            let quit_item = MenuItem::with_id(app, "quit", "Exit Companion", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&toggle_ct, &show_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Live2D AI Companion")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "toggle_click_through" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let state = app.state::<ClickThroughState>();
                            let next = !state.0.load(Ordering::SeqCst);
                            if win.set_ignore_cursor_events(next).is_ok() {
                                state.0.store(next, Ordering::SeqCst);
                                let _ = win.emit("click-through-changed", next);
                            }
                        }
                    }
                    "show_companion" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.unminimize();
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }

            let _ = tray_builder.build(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_ignore_cursor,
            set_always_on_top,
            start_window_drag,
            minimize_companion,
            exit_companion
        ])
        .run(tauri::generate_context!())
        .expect("error while running Live2D AI Companion");
}
