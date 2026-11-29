use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    thread,
    time::Duration,
};
use serde::Serialize;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, State, Window,
};

const BASE_WINDOW_WIDTH: f64 = 480.0;
const BASE_WINDOW_HEIGHT: f64 = 600.0;

struct SharedInteractionState {
    click_through: AtomicBool,
    settings_open: AtomicBool,
    current_ignore: AtomicBool,
}

#[derive(Clone, Serialize)]
struct GlobalCursorPayload {
    nx: f64,
    ny: f64,
}

/// Enables or disables Click-Through mode.
/// Even when enabled, hovering over the top-right toolbar zone automatically
/// restores pointer input so the user is never locked out of controls.
#[tauri::command]
fn set_ignore_cursor(
    window: Window,
    state: State<'_, Arc<SharedInteractionState>>,
    ignore: bool,
) -> Result<(), String> {
    state.click_through.store(ignore, Ordering::SeqCst);

    // If settings panel is currently open, defer OS click-through until it closes
    let effective_ignore = if state.settings_open.load(Ordering::SeqCst) {
        false
    } else {
        ignore
    };

    window
        .set_ignore_cursor_events(effective_ignore)
        .map_err(|err| format!("Failed to update ignore cursor state: {err}"))?;
    state
        .current_ignore
        .store(effective_ignore, Ordering::SeqCst);
    let _ = window.emit("click-through-changed", ignore);
    Ok(())
}

/// Informs the native hover poller whether the Settings modal is open so it never locks.
#[tauri::command]
fn set_settings_open(
    window: Window,
    state: State<'_, Arc<SharedInteractionState>>,
    open: bool,
) -> Result<(), String> {
    state.settings_open.store(open, Ordering::SeqCst);
    if open {
        let _ = window.set_ignore_cursor_events(false);
        state.current_ignore.store(false, Ordering::SeqCst);
    }
    Ok(())
}

/// Dynamically resizes the transparent window proportionally to the character scale
/// while keeping the window anchored around its current screen center so the model never clips.
#[tauri::command]
fn set_window_scale(window: Window, scale: f64) -> Result<(), String> {
    let clamped = scale.clamp(0.5, 1.8);
    let target_w = (BASE_WINDOW_WIDTH * clamped).round();
    let target_h = (BASE_WINDOW_HEIGHT * clamped).round();

    let scale_factor = window.scale_factor().unwrap_or(1.0);
    let old_pos = window.outer_position().ok();
    let old_size = window.outer_size().ok();

    window
        .set_size(LogicalSize::new(target_w, target_h))
        .map_err(|err| format!("Failed to resize companion window: {err}"))?;

    if let (Some(pos), Some(size)) = (old_pos, old_size) {
        let old_logical_x = pos.x as f64 / scale_factor;
        let old_logical_y = pos.y as f64 / scale_factor;
        let old_logical_w = size.width as f64 / scale_factor;
        let old_logical_h = size.height as f64 / scale_factor;

        let new_x = old_logical_x + (old_logical_w - target_w) * 0.5;
        let new_y = old_logical_y + (old_logical_h - target_h) * 0.5;
        let _ = window.set_position(LogicalPosition::new(new_x.round(), new_y.round()));
    }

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
    let shared_state = Arc::new(SharedInteractionState {
        click_through: AtomicBool::new(false),
        settings_open: AtomicBool::new(false),
        current_ignore: AtomicBool::new(false),
    });

    tauri::Builder::default()
        .manage(shared_state.clone())
        .setup(move |app| {
            // Ensure main window always starts interactive
            if let Some(main_window) = app.get_webview_window("main") {
                let _ = main_window.set_ignore_cursor_events(false);

                // Lightweight 20Hz OS cursor monitor:
                // 1) Keeps top-right toolbar hoverable even in Click-Through mode (never locked!)
                // 2) Passes empty transparent margins through in normal mode
                // 3) Streams normalized global cursor position so Live2D eyes track across the whole desktop
                let win_handle = main_window.clone();
                let poller_state = shared_state.clone();
                thread::spawn(move || {
                    let mut last_cx = f64::NAN;
                    let mut last_cy = f64::NAN;

                    loop {
                        thread::sleep(Duration::from_millis(50));

                        if win_handle.is_minimized().unwrap_or(false) {
                            continue;
                        }

                        let (Ok(cursor), Ok(pos), Ok(size), Ok(sf)) = (
                            win_handle.cursor_position(),
                            win_handle.outer_position(),
                            win_handle.outer_size(),
                            win_handle.scale_factor(),
                        ) else {
                            continue;
                        };

                        let lw = (size.width as f64 / sf).max(1.0);
                        let lh = (size.height as f64 / sf).max(1.0);
                        let lx = (cursor.x - pos.x as f64) / sf;
                        let ly = (cursor.y - pos.y as f64) / sf;

                        let settings_open = poller_state.settings_open.load(Ordering::SeqCst);
                        let click_through = poller_state.click_through.load(Ordering::SeqCst);

                        // Top-right toolbar hover zone (generous hit padding so it is easy to reach)
                        let in_toolbar =
                            lx >= (lw - 185.0) && lx <= lw && ly >= 0.0 && ly <= 54.0;
                        // Central character interaction zone
                        let in_character = lx >= lw * 0.12
                            && lx <= lw * 0.88
                            && ly >= lh * 0.05
                            && ly <= lh * 0.98;
                        let in_window = lx >= 0.0 && lx <= lw && ly >= 0.0 && ly <= lh;

                        let should_ignore = if settings_open {
                            false
                        } else if click_through {
                            // In click-through mode, everything passes through EXCEPT hovering the toolbar
                            !in_toolbar
                        } else {
                            // In normal mode, transparent outer corners pass clicks to desktop
                            in_window && !in_toolbar && !in_character
                        };

                        if should_ignore != poller_state.current_ignore.load(Ordering::SeqCst) {
                            if win_handle.set_ignore_cursor_events(should_ignore).is_ok() {
                                poller_state
                                    .current_ignore
                                    .store(should_ignore, Ordering::SeqCst);
                            }
                        }

                        // Emit normalized global cursor position when pointer moves
                        if (cursor.x - last_cx).abs() > 1.5 || (cursor.y - last_cy).abs() > 1.5 {
                            last_cx = cursor.x;
                            last_cy = cursor.y;
                            let nx = ((lx / lw) * 2.0 - 1.0).clamp(-1.0, 1.0);
                            let ny = ((ly / lh) * 2.0 - 1.0).clamp(-1.0, 1.0);
                            let _ = win_handle.emit("global-cursor-move", GlobalCursorPayload { nx, ny });
                        }
                    }
                });
            }

            // Build System Tray menu as an additional control shortcut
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
                            let state = app.state::<Arc<SharedInteractionState>>();
                            let next = !state.click_through.load(Ordering::SeqCst);
                            state.click_through.store(next, Ordering::SeqCst);
                            if !next {
                                let _ = win.set_ignore_cursor_events(false);
                                state.current_ignore.store(false, Ordering::SeqCst);
                            }
                            let _ = win.emit("click-through-changed", next);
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
            set_settings_open,
            set_window_scale,
            set_always_on_top,
            start_window_drag,
            minimize_companion,
            exit_companion
        ])
        .run(tauri::generate_context!())
        .expect("error while running Live2D AI Companion");
}
