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
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, State, WindowEvent,
};

const BASE_WINDOW_WIDTH: f64 = 460.0;
const BASE_WINDOW_HEIGHT: f64 = 580.0;

struct SharedInteractionState {
    click_through: AtomicBool,
    current_ignore: AtomicBool,
}

#[derive(Clone, Serialize)]
struct GlobalCursorPayload {
    nx: f64,
    ny: f64,
}

/// Enables or disables Click-Through mode on the transparent pet overlay window (`main`).
/// The Control Center (`dashboard`) is a separate window and System Tray is always active,
/// so the user can never get locked out.
#[tauri::command]
fn set_ignore_cursor(
    app: AppHandle,
    state: State<'_, Arc<SharedInteractionState>>,
    ignore: bool,
) -> Result<(), String> {
    state.click_through.store(ignore, Ordering::SeqCst);
    if let Some(pet) = app.get_webview_window("main") {
        pet.set_ignore_cursor_events(ignore)
            .map_err(|err| format!("Failed to update ignore cursor state: {err}"))?;
        state.current_ignore.store(ignore, Ordering::SeqCst);
    }
    let _ = app.emit("click-through-changed", ignore);
    Ok(())
}

/// Dynamically resizes the transparent pet overlay window proportionally to character scale
/// while keeping the character centered at the same screen coordinates.
#[tauri::command]
fn set_window_scale(app: AppHandle, scale: f64) -> Result<(), String> {
    let Some(pet) = app.get_webview_window("main") else {
        return Ok(());
    };
    let clamped = scale.clamp(0.55, 1.8);
    let target_w = (BASE_WINDOW_WIDTH * clamped).round();
    let target_h = (BASE_WINDOW_HEIGHT * clamped).round();

    let scale_factor = pet.scale_factor().unwrap_or(1.0);
    let old_pos = pet.outer_position().ok();
    let old_size = pet.outer_size().ok();

    pet.set_size(LogicalSize::new(target_w, target_h))
        .map_err(|err| format!("Failed to resize pet window: {err}"))?;

    if let (Some(pos), Some(size)) = (old_pos, old_size) {
        let old_lx = pos.x as f64 / scale_factor;
        let old_ly = pos.y as f64 / scale_factor;
        let old_lw = size.width as f64 / scale_factor;
        let old_lh = size.height as f64 / scale_factor;

        let new_x = old_lx + (old_lw - target_w) * 0.5;
        let new_y = old_ly + (old_lh - target_h) * 0.5;
        let _ = pet.set_position(LogicalPosition::new(new_x.round(), new_y.round()));
    }

    Ok(())
}

/// Toggles always-on-top on the transparent pet overlay window (`main`).
#[tauri::command]
fn set_always_on_top(app: AppHandle, always_on_top: bool) -> Result<(), String> {
    if let Some(pet) = app.get_webview_window("main") {
        pet.set_always_on_top(always_on_top)
            .map_err(|err| format!("Failed to update always-on-top state: {err}"))?;
    }
    let _ = app.emit("always-on-top-changed", always_on_top);
    Ok(())
}

/// Shows or hides the transparent pet overlay window (`main`).
#[tauri::command]
fn set_pet_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    if let Some(pet) = app.get_webview_window("main") {
        if visible {
            pet.show().map_err(|e| format!("Failed to show pet: {e}"))?;
        } else {
            pet.hide().map_err(|e| format!("Failed to hide pet: {e}"))?;
        }
    }
    Ok(())
}

/// Opens and focuses the dedicated Control Center (`dashboard`) window.
#[tauri::command]
fn open_dashboard(app: AppHandle) -> Result<(), String> {
    if let Some(dash) = app.get_webview_window("dashboard") {
        let _ = dash.unminimize();
        dash.show()
            .map_err(|err| format!("Failed to show dashboard: {err}"))?;
        let _ = dash.set_focus();
    }
    Ok(())
}

/// Starts native OS dragging for the transparent pet overlay window (`main`).
#[tauri::command]
fn start_window_drag(app: AppHandle) -> Result<(), String> {
    if let Some(pet) = app.get_webview_window("main") {
        pet.start_dragging()
            .map_err(|err| format!("Failed to start window dragging: {err}"))?;
    }
    Ok(())
}

/// Minimizes or hides the pet overlay window.
#[tauri::command]
fn minimize_companion(app: AppHandle) -> Result<(), String> {
    if let Some(pet) = app.get_webview_window("main") {
        pet.hide()
            .map_err(|err| format!("Failed to hide pet window: {err}"))?;
    }
    Ok(())
}

/// Gracefully exits the entire application.
#[tauri::command]
fn exit_companion(app: AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let shared_state = Arc::new(SharedInteractionState {
        click_through: AtomicBool::new(false),
        current_ignore: AtomicBool::new(false),
    });

    tauri::Builder::default()
        .manage(shared_state.clone())
        .on_window_event(|window, event| {
            // Closing the Control Center hides it to tray instead of killing the desktop pet
            if window.label() == "dashboard" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(move |app| {
            if let Some(pet_window) = app.get_webview_window("main") {
                let _ = pet_window.set_ignore_cursor_events(false);

                // Lightweight 20Hz OS cursor monitor on the pet overlay:
                // 1) In normal mode, empty transparent corners pass clicks straight to desktop
                // 2) In click-through mode, full pet overlay passes clicks through
                // 3) Streams normalized global cursor position so Live2D eyes track across the whole desktop
                let win_handle = pet_window.clone();
                let poller_state = shared_state.clone();
                thread::spawn(move || {
                    let mut last_cx = f64::NAN;
                    let mut last_cy = f64::NAN;

                    loop {
                        thread::sleep(Duration::from_millis(50));

                        if !win_handle.is_visible().unwrap_or(true) {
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

                        let click_through = poller_state.click_through.load(Ordering::SeqCst);
                        let in_window = lx >= 0.0 && lx <= lw && ly >= 0.0 && ly <= lh;

                        // Interactive core: central character + compact bottom chat bar + subtle top controls
                        let in_interactive_core = lx >= lw * 0.14
                            && lx <= lw * 0.86
                            && ly >= lh * 0.06
                            && ly <= lh * 0.99;

                        let should_ignore = if click_through {
                            true
                        } else {
                            in_window && !in_interactive_core
                        };

                        if should_ignore != poller_state.current_ignore.load(Ordering::SeqCst) {
                            if win_handle.set_ignore_cursor_events(should_ignore).is_ok() {
                                poller_state
                                    .current_ignore
                                    .store(should_ignore, Ordering::SeqCst);
                            }
                        }

                        if (cursor.x - last_cx).abs() > 1.5 || (cursor.y - last_cy).abs() > 1.5 {
                            last_cx = cursor.x;
                            last_cy = cursor.y;
                            let nx = ((lx / lw) * 2.0 - 1.0).clamp(-1.0, 1.0);
                            let ny = ((ly / lh) * 2.0 - 1.0).clamp(-1.0, 1.0);
                            let _ = win_handle
                                .emit("global-cursor-move", GlobalCursorPayload { nx, ny });
                        }
                    }
                });
            }

            // System Tray menu for instant access to Control Center, Pet, Click-Through & Exit
            let open_dash = MenuItem::with_id(
                app,
                "open_dashboard",
                "Buka Control Center",
                true,
                None::<&str>,
            )?;
            let toggle_ct = MenuItem::with_id(
                app,
                "toggle_click_through",
                "Toggle Click-Through",
                true,
                None::<&str>,
            )?;
            let toggle_pet = MenuItem::with_id(
                app,
                "toggle_pet",
                "Tampilkan / Sembunyikan Pet",
                true,
                None::<&str>,
            )?;
            let quit_item = MenuItem::with_id(app, "quit", "Keluar Aplikasi", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_dash, &toggle_ct, &toggle_pet, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Live2D AI Companion")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open_dashboard" => {
                        if let Some(dash) = app.get_webview_window("dashboard") {
                            let _ = dash.unminimize();
                            let _ = dash.show();
                            let _ = dash.set_focus();
                        }
                    }
                    "toggle_click_through" => {
                        if let Some(pet) = app.get_webview_window("main") {
                            let state = app.state::<Arc<SharedInteractionState>>();
                            let next = !state.click_through.load(Ordering::SeqCst);
                            state.click_through.store(next, Ordering::SeqCst);
                            let _ = pet.set_ignore_cursor_events(next);
                            state.current_ignore.store(next, Ordering::SeqCst);
                            let _ = app.emit("click-through-changed", next);
                        }
                    }
                    "toggle_pet" => {
                        if let Some(pet) = app.get_webview_window("main") {
                            if pet.is_visible().unwrap_or(true) {
                                let _ = pet.hide();
                            } else {
                                let _ = pet.show();
                            }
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
            set_window_scale,
            set_always_on_top,
            set_pet_visible,
            open_dashboard,
            start_window_drag,
            minimize_companion,
            exit_companion
        ])
        .run(tauri::generate_context!())
        .expect("error while running Live2D AI Companion");
}
