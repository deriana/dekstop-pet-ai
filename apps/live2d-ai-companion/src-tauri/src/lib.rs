mod crypto;
mod db;
mod models;

use std::{
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc,
    },
    thread,
    time::Duration,
};
use serde::Serialize;
#[cfg(not(target_os = "linux"))]
use tauri::LogicalPosition;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, State, WebviewWindowBuilder, WindowEvent,
};

const BASE_WINDOW_WIDTH: f64 = 265.0;
const BASE_WINDOW_HEIGHT: f64 = 485.0;

struct SharedInteractionState {
    click_through: AtomicBool,
    current_ignore: AtomicBool,
    resize_seq: AtomicU64,
    /// Last requested pet scale (f64 bits) so it can be re-applied after hide/show or recreate.
    pet_scale_bits: AtomicU64,
}

#[derive(Clone, Serialize)]
struct GlobalCursorPayload {
    nx: f64,
    ny: f64,
    lx: f64,
    ly: f64,
    #[serde(rename = "inWindow")]
    in_window: bool,
    lw: f64,
    lh: f64,
}

#[cfg(target_os = "linux")]
fn hyprland_ipc_request(socket_path: &str, cmd: &str) -> Option<String> {
    use std::io::{Read, Write};
    use std::os::unix::net::UnixStream;

    let mut stream = UnixStream::connect(socket_path).ok()?;
    stream.set_read_timeout(Some(Duration::from_millis(40))).ok()?;
    stream.set_write_timeout(Some(Duration::from_millis(40))).ok()?;
    stream.write_all(cmd.as_bytes()).ok()?;
    let mut out = String::new();
    stream.read_to_string(&mut out).ok()?;
    Some(out)
}

#[cfg(target_os = "linux")]
fn query_hyprland_cursor() -> Option<(String, f64, f64)> {
    let runtime_dir = std::env::var("XDG_RUNTIME_DIR").ok()?;
    let sig = std::env::var("HYPRLAND_INSTANCE_SIGNATURE").ok()?;
    let socket_path = format!("{runtime_dir}/hypr/{sig}/.socket.sock");
    let cursor_raw = hyprland_ipc_request(&socket_path, "cursorpos")?;
    let mut parts = cursor_raw.trim().split(',');
    let cx: f64 = parts.next()?.trim().parse().ok()?;
    let cy: f64 = parts.next()?.trim().parse().ok()?;
    Some((socket_path, cx, cy))
}

#[cfg(target_os = "linux")]
fn query_hyprland_pet_rect(socket_path: &str) -> Option<(f64, f64, f64, f64)> {
    let clients_raw = hyprland_ipc_request(socket_path, "j/clients")?;
    let clients: serde_json::Value = serde_json::from_str(&clients_raw).ok()?;
    let arr = clients.as_array()?;
    let pet = arr.iter().find(|c| {
        c.get("class")
            .and_then(|v| v.as_str())
            .is_some_and(|v| v.eq_ignore_ascii_case("live2d-ai-companion"))
            && matches!(
                c.get("title").and_then(|v| v.as_str()),
                Some("Ruriru Companion — Pet Overlay") | Some("Live2D Pet Overlay")
            )
    })?;

    let at = pet.get("at")?.as_array()?;
    let size = pet.get("size")?.as_array()?;
    let wx = at.first()?.as_f64()?;
    let wy = at.get(1)?.as_f64()?;
    let ww = size.first()?.as_f64()?.max(1.0);
    let wh = size.get(1)?.as_f64()?.max(1.0);
    Some((wx, wy, ww, wh))
}

#[cfg(target_os = "linux")]
static PET_IGNORE: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
#[cfg(target_os = "linux")]
static PET_HOOKED_WIN_PTR: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);

#[cfg(target_os = "linux")]
fn apply_toplevel_input_shape(gtk_win: &gtk::ApplicationWindow, ignore: bool) {
    use gtk::glib::translate::ToGlibPtr;
    use gtk::prelude::*;
    let Some(gdk_win) = gtk_win.window() else {
        return;
    };
    if ignore {
        let tiny = cairo::Region::create_rectangle(&cairo::RectangleInt::new(0, 0, 1, 1));
        gdk_win.input_shape_combine_region(&tiny, 0, 0);
    } else {
        // NULL removes the input shape entirely (restores normal input handling).
        unsafe {
            gtk::gdk::ffi::gdk_window_input_shape_combine_region(
                gdk_win.to_glib_none().0,
                std::ptr::null(),
                0,
                0,
            );
        }
    }
}

fn apply_cursor_ignore(pet: &tauri::WebviewWindow, ignore: bool) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    {
        let pet_clone = pet.clone();
        pet.run_on_main_thread(move || {
            use gtk::glib::object::{ObjectExt as _, ObjectType as _};
            use gtk::prelude::WidgetExt as _;
            if let Ok(gtk_win) = pet_clone.gtk_window() {
                PET_IGNORE.store(ignore, Ordering::SeqCst);
                apply_toplevel_input_shape(&gtk_win, ignore);
                // tao calls `gtk_window_set_titlebar()` on a realized window, switching GTK into
                // CSD mode where GTK resets the toplevel wl_surface input region on every 60fps
                // WebKit/WebGL paint! Re-asserting the 1x1 GdkWindow shape in `after-paint`
                // (plus `size-allocate` and a 100ms idle fallback) overrides GTK before commit.
                let win_ptr = gtk_win.as_ptr() as usize;
                if PET_HOOKED_WIN_PTR.swap(win_ptr, Ordering::SeqCst) != win_ptr {
                    if let Some(gdk_win) = gtk_win.window() {
                        if let Some(clock) = gdk_win.frame_clock() {
                            let weak_paint = gtk_win.downgrade();
                            clock.connect_after_paint(move |_| {
                                if let Some(win) = weak_paint.upgrade() {
                                    if PET_IGNORE.load(Ordering::SeqCst) {
                                        apply_toplevel_input_shape(&win, true);
                                    }
                                }
                            });
                        }
                    }

                    let weak_alloc = gtk_win.downgrade();
                    gtk_win.connect_size_allocate(move |_, _| {
                        let weak = weak_alloc.clone();
                        gtk::glib::idle_add_local_once(move || {
                            if let Some(win) = weak.upgrade() {
                                if PET_IGNORE.load(Ordering::SeqCst) {
                                    apply_toplevel_input_shape(&win, true);
                                }
                            }
                        });
                    });

                    let weak_timer = gtk_win.downgrade();
                    gtk::glib::timeout_add_local(Duration::from_millis(100), move || {
                        let Some(win) = weak_timer.upgrade() else {
                            return gtk::glib::ControlFlow::Break;
                        };
                        if win.is_visible() && PET_IGNORE.load(Ordering::SeqCst) {
                            apply_toplevel_input_shape(&win, true);
                        }
                        gtk::glib::ControlFlow::Continue
                    });
                }
                if let Some(gdk_win) = gtk_win.window() {
                    gdk_win.display().flush();
                }
            }
        })
        .map_err(|err| format!("Failed to schedule Linux input passthrough: {err}"))?;
        Ok(())
    }

    #[cfg(not(target_os = "linux"))]
    {
        pet.set_ignore_cursor_events(ignore)
            .map_err(|err| format!("Failed to update ignore cursor state: {err}"))?;
        Ok(())
    }
}

/// Enables or disables automatic transparent-region click-through while manual
/// Click-Through lock is off.
#[tauri::command]
fn set_hover_passthrough(
    app: AppHandle,
    state: State<'_, Arc<SharedInteractionState>>,
    passthrough: bool,
) -> Result<(), String> {
    if state.click_through.load(Ordering::SeqCst) {
        return Ok(());
    }
    if let Some(pet) = app.get_webview_window("main") {
        if passthrough != state.current_ignore.load(Ordering::SeqCst) {
            apply_cursor_ignore(&pet, passthrough)?;
            state.current_ignore.store(passthrough, Ordering::SeqCst);
        }
    }
    Ok(())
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
        apply_cursor_ignore(&pet, ignore)?;
        state.current_ignore.store(ignore, Ordering::SeqCst);
    }
    let _ = app.emit("click-through-changed", ignore);
    Ok(())
}

#[cfg(target_os = "linux")]
fn hyprland_resize_pet_window(target_w: u32, target_h: u32) -> bool {
    let Ok(runtime_dir) = std::env::var("XDG_RUNTIME_DIR") else {
        return false;
    };
    let Ok(sig) = std::env::var("HYPRLAND_INSTANCE_SIGNATURE") else {
        return false;
    };
    let socket_path = format!("{runtime_dir}/hypr/{sig}/.socket.sock");

    let Some(clients_raw) = hyprland_ipc_request(&socket_path, "j/clients") else {
        return false;
    };
    let Ok(clients) = serde_json::from_str::<serde_json::Value>(&clients_raw) else {
        return false;
    };
    let Some(arr) = clients.as_array() else {
        return false;
    };
    let Some(pet) = arr.iter().find(|c| {
        c.get("class")
            .and_then(|v| v.as_str())
            .is_some_and(|v| v.eq_ignore_ascii_case("live2d-ai-companion"))
            && matches!(
                c.get("title").and_then(|v| v.as_str()),
                Some("Ruriru Companion — Pet Overlay") | Some("Live2D Pet Overlay")
            )
    }) else {
        return false;
    };
    let Some(addr) = pet.get("address").and_then(|v| v.as_str()) else {
        return false;
    };

    // Hyprland 0.57+ (Lua IPC): hl.dsp.window.resize({ x, y, relative = false, window = "address:..." })
    let lua_cmd = format!(
        "dispatch hl.dsp.window.resize({{ x = {target_w}, y = {target_h}, relative = false, window = \"address:{addr}\" }})"
    );
    if let Some(resp) = hyprland_ipc_request(&socket_path, &lua_cmd) {
        if resp.trim() == "ok" {
            return true;
        }
    }

    // Legacy Hyprland IPC fallback
    let legacy_cmd = format!("dispatch resizewindowpixel exact {target_w} {target_h},address:{addr}");
    hyprland_ipc_request(&socket_path, &legacy_cmd)
        .map(|resp| resp.trim() == "ok")
        .unwrap_or(false)
}

/// Locks WebView zoom level to 1.0 (disables native WebKitGTK pinch-to-zoom & zoom hotkeys).
fn lock_webview_zoom(win: &tauri::WebviewWindow) {
    let _ = win.set_zoom(1.0);
    #[cfg(target_os = "linux")]
    {
        let _ = win.with_webview(|wv| {
            use webkit2gtk::WebViewExt;
            let view = wv.inner();
            view.set_zoom_level(1.0);
            view.connect_zoom_level_notify(|v| {
                if (v.zoom_level() - 1.0).abs() > 0.001 {
                    v.set_zoom_level(1.0);
                }
            });
        });
    }
}

/// Dynamically resizes the transparent pet overlay window proportionally to character scale
/// while keeping mouse edge-resizing locked off afterwards.
#[tauri::command]
fn set_window_scale(
    app: AppHandle,
    state: State<'_, Arc<SharedInteractionState>>,
    scale: f64,
) -> Result<(), String> {
    apply_window_scale(&app, state.inner(), scale)
}

/// Re-applies the last requested pet scale after the window is shown again or recreated.
/// Hyprland re-evaluates window rules (e.g. a fixed default `size`) every time the window is
/// mapped, which otherwise snaps the pet back to the default size.
fn reapply_pet_scale_later(app: &AppHandle) {
    let app = app.clone();
    thread::spawn(move || {
        for delay_ms in [250u64, 700, 1500] {
            thread::sleep(Duration::from_millis(delay_ms));
            let state = app.state::<Arc<SharedInteractionState>>();
            let scale = f64::from_bits(state.pet_scale_bits.load(Ordering::SeqCst));
            if (scale - 1.0).abs() > 0.001 {
                let _ = apply_window_scale(&app, state.inner(), scale);
            }
        }
    });
}

fn apply_window_scale(
    app: &AppHandle,
    state: &Arc<SharedInteractionState>,
    scale: f64,
) -> Result<(), String> {
    let Some(pet) = app.get_webview_window("main") else {
        return Ok(());
    };
    let clamped = scale.clamp(0.55, 2.0);
    state.pet_scale_bits.store(clamped.to_bits(), Ordering::SeqCst);
    let target_w = (BASE_WINDOW_WIDTH * clamped).round();
    let target_h = (BASE_WINDOW_HEIGHT * clamped).round();

    let seq = state.resize_seq.fetch_add(1, Ordering::SeqCst) + 1;
    let tw_i32 = target_w as i32;
    let th_i32 = target_h as i32;

    #[cfg(target_os = "linux")]
    {
        let pet_gtk = pet.clone();
        let _ = pet.run_on_main_thread(move || {
            use gtk::prelude::{GtkWindowExt, WidgetExt};
            if let Ok(gtk_win) = pet_gtk.gtk_window() {
                gtk_win.set_resizable(true);
                gtk_win.set_size_request(tw_i32, th_i32);
                gtk_win.set_default_size(tw_i32, th_i32);
                gtk_win.resize(tw_i32, th_i32);
            }
        });
    }

    #[cfg(not(target_os = "linux"))]
    {
        let _ = (tw_i32, th_i32);
        let _ = pet.set_resizable(true);
        let scale_factor = pet.scale_factor().unwrap_or(1.0);
        let old_pos = pet.outer_position().ok();
        let old_size = pet.outer_size().ok();

        let _ = pet.set_size(tauri::LogicalSize::new(target_w, target_h));

        if let (Some(pos), Some(size)) = (old_pos, old_size) {
            let old_lx = pos.x as f64 / scale_factor;
            let old_ly = pos.y as f64 / scale_factor;
            let old_lw = size.width as f64 / scale_factor;
            let old_lh = size.height as f64 / scale_factor;

            let new_x = old_lx + (old_lw - target_w) * 0.5;
            let new_y = old_ly + (old_lh - target_h) * 0.5;
            let _ = pet.set_position(LogicalPosition::new(new_x.round(), new_y.round()));
        }
    }

    // On Hyprland Wayland, wait briefly for GTK to update size_request/default_size,
    // dispatch exact resize via Hyprland Lua IPC, then re-lock `resizable(false)`
    // (preserving the new size_request so GTK never snaps small scales back to default).
    let pet_clone = pet.clone();
    let state_clone = state.clone();
    let tw_u32 = target_w as u32;
    let th_u32 = target_h as u32;
    thread::spawn(move || {
        #[cfg(target_os = "linux")]
        {
            thread::sleep(Duration::from_millis(30));
            if state_clone.resize_seq.load(Ordering::SeqCst) == seq {
                let _ = hyprland_resize_pet_window(tw_u32, th_u32);
            }
            thread::sleep(Duration::from_millis(200));
            if state_clone.resize_seq.load(Ordering::SeqCst) == seq {
                let pet_lock = pet_clone.clone();
                let _ = pet_clone.run_on_main_thread(move || {
                    use gtk::prelude::{GtkWindowExt, WidgetExt};
                    if let Ok(gtk_win) = pet_lock.gtk_window() {
                        gtk_win.set_size_request(tw_i32, th_i32);
                        gtk_win.set_default_size(tw_i32, th_i32);
                        gtk_win.set_resizable(false);
                    }
                });
            }
        }
        #[cfg(not(target_os = "linux"))]
        {
            let _ = (tw_u32, th_u32);
            thread::sleep(Duration::from_millis(200));
            if state_clone.resize_seq.load(Ordering::SeqCst) == seq {
                let _ = pet_clone.set_resizable(false);
            }
        }
    });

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

/// Returns the pet overlay window (`main`), recreating it from Tauri config if it was destroyed.
fn ensure_pet_window(app: &AppHandle) -> Result<tauri::WebviewWindow, String> {
    if let Some(pet) = app.get_webview_window("main") {
        return Ok(pet);
    }
    let cfg = app
        .config()
        .app
        .windows
        .iter()
        .find(|w| w.label == "main")
        .cloned()
        .ok_or_else(|| "Pet window configuration ('main') not found".to_string())?;
    let pet = WebviewWindowBuilder::from_config(app, &cfg)
        .map_err(|e| format!("Failed to prepare pet window builder: {e}"))?
        .build()
        .map_err(|e| format!("Failed to recreate pet window: {e}"))?;
    lock_webview_zoom(&pet);
    Ok(pet)
}

/// Returns whether the pet overlay window (`main`) currently exists and is visible.
#[tauri::command]
fn is_pet_visible(app: AppHandle) -> bool {
    app.get_webview_window("main")
        .and_then(|pet| pet.is_visible().ok())
        .unwrap_or(false)
}

fn show_pet_window(app: &AppHandle) -> Result<(), String> {
    let pet = ensure_pet_window(app)?;
    let _ = pet.unminimize();
    pet.show().map_err(|e| format!("Failed to show pet: {e}"))?;
    reapply_pet_scale_later(app);
    let _ = app.emit("pet-visibility-changed", true);
    Ok(())
}

/// Shows or hides the transparent pet overlay window (`main`), recreating it if closed.
#[tauri::command]
fn set_pet_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    if visible {
        show_pet_window(&app)?;
    } else if let Some(pet) = app.get_webview_window("main") {
        pet.hide().map_err(|e| format!("Failed to hide pet: {e}"))?;
        let _ = app.emit("pet-visibility-changed", false);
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
        return Ok(());
    }

    let dash = WebviewWindowBuilder::new(
        &app,
        "dashboard",
        tauri::WebviewUrl::App("/?window=dashboard".into()),
    )
    .title("Ruriru Companion — Control Center")
    .inner_size(960.0, 640.0)
    .min_inner_size(780.0, 520.0)
    .resizable(true)
    .center()
    .build()
    .map_err(|err| format!("Failed to recreate dashboard: {err}"))?;
    lock_webview_zoom(&dash);

    Ok(())
}

/// Starts native OS dragging for the transparent pet overlay window (`main`).
#[cfg(target_os = "linux")]
static HYPR_DRAG_SEQ: AtomicU64 = AtomicU64::new(0);

/// Manual window drag through Hyprland IPC. Native `begin_move_drag` does not work for
/// XWayland windows under Hyprland (only the Super+LMB compositor bind moves them).
#[cfg(target_os = "linux")]
fn hyprland_drag_start() -> bool {
    let (Ok(runtime_dir), Ok(sig)) = (
        std::env::var("XDG_RUNTIME_DIR"),
        std::env::var("HYPRLAND_INSTANCE_SIGNATURE"),
    ) else {
        return false;
    };
    let socket_path = format!("{runtime_dir}/hypr/{sig}/.socket.sock");

    let Some(clients_raw) = hyprland_ipc_request(&socket_path, "j/clients") else {
        return false;
    };
    let Ok(clients) = serde_json::from_str::<serde_json::Value>(&clients_raw) else {
        return false;
    };
    let Some(pet) = clients.as_array().and_then(|arr| {
        arr.iter().find(|c| {
            c.get("class")
                .and_then(|v| v.as_str())
                .is_some_and(|v| v.eq_ignore_ascii_case("live2d-ai-companion"))
                && matches!(
                    c.get("title").and_then(|v| v.as_str()),
                    Some("Ruriru Companion — Pet Overlay") | Some("Live2D Pet Overlay")
                )
        })
    }) else {
        return false;
    };
    let Some(addr) = pet.get("address").and_then(|v| v.as_str()).map(str::to_owned) else {
        return false;
    };
    let (Some(wx), Some(wy)) = (
        pet.get("at").and_then(|a| a.get(0)).and_then(|v| v.as_f64()),
        pet.get("at").and_then(|a| a.get(1)).and_then(|v| v.as_f64()),
    ) else {
        return false;
    };
    let read_cursor = |sp: &str| -> Option<(f64, f64)> {
        let raw = hyprland_ipc_request(sp, "cursorpos")?;
        let mut parts = raw.trim().split(',');
        Some((parts.next()?.trim().parse().ok()?, parts.next()?.trim().parse().ok()?))
    };
    let Some((cx0, cy0)) = read_cursor(&socket_path) else {
        return false;
    };

    let seq = HYPR_DRAG_SEQ.fetch_add(1, Ordering::SeqCst) + 1;
    thread::spawn(move || {
        let started = std::time::Instant::now();
        let mut use_lua = true;
        let (mut last_x, mut last_y) = (i64::MIN, i64::MIN);
        while HYPR_DRAG_SEQ.load(Ordering::SeqCst) == seq
            && started.elapsed() < Duration::from_secs(120)
        {
            if let Some((cx, cy)) = read_cursor(&socket_path) {
                let x = (wx + cx - cx0).round() as i64;
                let y = (wy + cy - cy0).round() as i64;
                if x != last_x || y != last_y {
                    last_x = x;
                    last_y = y;
                    let lua = format!(
                        "dispatch hl.dsp.window.move({{ x = {x}, y = {y}, relative = false, window = \"address:{addr}\" }})"
                    );
                    let legacy = format!("dispatch movewindowpixel exact {x} {y},address:{addr}");
                    let ok = |r: Option<String>| r.is_some_and(|r| r.trim() == "ok");
                    if use_lua {
                        if !ok(hyprland_ipc_request(&socket_path, &lua)) {
                            use_lua = false;
                            let _ = hyprland_ipc_request(&socket_path, &legacy);
                        }
                    } else {
                        let _ = hyprland_ipc_request(&socket_path, &legacy);
                    }
                }
            }
            thread::sleep(Duration::from_millis(8));
        }
    });
    true
}

#[tauri::command]
fn stop_window_drag() {
    #[cfg(target_os = "linux")]
    HYPR_DRAG_SEQ.fetch_add(1, Ordering::SeqCst);
}

#[tauri::command]
fn start_window_drag(app: AppHandle) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    if hyprland_drag_start() {
        return Ok(());
    }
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
        let _ = app.emit("pet-visibility-changed", false);
    }
    Ok(())
}

/// Gracefully exits the entire application.
#[tauri::command]
fn get_pet_position(app: AppHandle) -> Option<(f64, f64)> {
    #[cfg(not(target_os = "linux"))]
    {
        let pet = app.get_webview_window("main")?;
        let scale = pet.scale_factor().unwrap_or(1.0);
        let pos = pet.outer_position().ok()?;
        return Some((
            (pos.x as f64 / scale).round(),
            (pos.y as f64 / scale).round(),
        ));
    }
    #[cfg(target_os = "linux")]
    {
        let _ = app;
        None
    }
}

#[tauri::command]
fn set_pet_position(app: AppHandle, x: f64, y: f64) -> Result<(), String> {
    #[cfg(not(target_os = "linux"))]
    {
        let Some(pet) = app.get_webview_window("main") else {
            return Ok(());
        };
        let scale = pet.scale_factor().unwrap_or(1.0);
        let size = pet.outer_size().ok();
        let monitor = pet
            .current_monitor()
            .ok()
            .flatten()
            .or_else(|| pet.primary_monitor().ok().flatten());

        let (mut target_x, mut target_y) = (x, y);
        if let (Some(mon), Some(win_size)) = (monitor, size) {
            let work = mon.work_area();
            let min_x = work.position.x as f64 / scale;
            let min_y = work.position.y as f64 / scale;
            let max_x = ((work.position.x + work.size.width as i32) as f64 - win_size.width as f64) / scale;
            let max_y = ((work.position.y + work.size.height as i32) as f64 - win_size.height as f64) / scale;
            if max_x >= min_x {
                target_x = target_x.clamp(min_x, max_x);
            }
            if max_y >= min_y {
                target_y = target_y.clamp(min_y, max_y);
            }
        }

        pet.set_position(LogicalPosition::new(target_x.round(), target_y.round()))
            .map_err(|e| format!("Gagal mengatur posisi pet: {e}"))?;
    }
    #[cfg(target_os = "linux")]
    {
        let _ = (app, x, y);
    }
    Ok(())
}

#[tauri::command]
fn snap_pet_to_taskbar(app: AppHandle) -> Result<Option<(f64, f64)>, String> {
    #[cfg(not(target_os = "linux"))]
    {
        let Some(pet) = app.get_webview_window("main") else {
            return Ok(None);
        };
        let scale = pet.scale_factor().unwrap_or(1.0);
        let Some(monitor) = pet
            .current_monitor()
            .ok()
            .flatten()
            .or_else(|| pet.primary_monitor().ok().flatten())
        else {
            return Ok(None);
        };
        let Ok(win_size) = pet.outer_size() else {
            return Ok(None);
        };
        let work = monitor.work_area();
        let min_x = work.position.x as f64 / scale;
        let max_x = ((work.position.x + work.size.width as i32) as f64 - win_size.width as f64) / scale;
        let cur_x = pet
            .outer_position()
            .map(|p| p.x as f64 / scale)
            .unwrap_or(max_x);
        let target_x = if max_x >= min_x {
            cur_x.clamp(min_x, max_x).round()
        } else {
            cur_x.round()
        };
        let target_y = (((work.position.y + work.size.height as i32) as f64 - win_size.height as f64) / scale).round();

        pet.set_position(LogicalPosition::new(target_x, target_y))
            .map_err(|e| format!("Gagal snap pet ke taskbar: {e}"))?;
        return Ok(Some((target_x, target_y)));
    }
    #[cfg(target_os = "linux")]
    {
        let _ = app;
        Ok(None)
    }
}

#[tauri::command]
fn get_autostart_enabled() -> bool {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let Ok(out) = std::process::Command::new("reg")
            .args([
                "query",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                "/v",
                "RuriruCompanion",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        else {
            return false;
        };
        return out.status.success();
    }
    #[cfg(target_os = "linux")]
    {
        if let Ok(home) = std::env::var("HOME") {
            let desktop = std::path::PathBuf::from(home)
                .join(".config/autostart/ruriru-companion.desktop");
            return desktop.is_file();
        }
        false
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        false
    }
}

#[tauri::command]
fn set_autostart_enabled(enabled: bool) -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        if enabled {
            let exe = std::env::current_exe()
                .map_err(|e| format!("Gagal mendapatkan path executable: {e}"))?;
            let quoted = format!("\"{}\"", exe.display());
            let out = std::process::Command::new("reg")
                .args([
                    "add",
                    r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                    "/v",
                    "RuriruCompanion",
                    "/t",
                    "REG_SZ",
                    "/d",
                    &quoted,
                    "/f",
                ])
                .creation_flags(CREATE_NO_WINDOW)
                .output()
                .map_err(|e| format!("Gagal menjalankan reg add: {e}"))?;
            if !out.status.success() {
                return Err("Gagal mendaftarkan autostart di Windows Registry".to_string());
            }
            return Ok(true);
        } else {
            let _ = std::process::Command::new("reg")
                .args([
                    "delete",
                    r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                    "/v",
                    "RuriruCompanion",
                    "/f",
                ])
                .creation_flags(CREATE_NO_WINDOW)
                .output();
            return Ok(false);
        }
    }
    #[cfg(target_os = "linux")]
    {
        let home = std::env::var("HOME")
            .map_err(|_| "Variabel HOME tidak ditemukan".to_string())?;
        let dir = std::path::PathBuf::from(home).join(".config/autostart");
        let desktop = dir.join("ruriru-companion.desktop");
        if enabled {
            let exe = std::env::current_exe()
                .map_err(|e| format!("Gagal mendapatkan path executable: {e}"))?;
            std::fs::create_dir_all(&dir)
                .map_err(|e| format!("Gagal membuat direktori autostart: {e}"))?;
            let content = format!(
                "[Desktop Entry]\nType=Application\nName=Ruriru Companion\nExec=\"{}\"\nX-GNOME-Autostart-enabled=true\n",
                exe.display()
            );
            std::fs::write(&desktop, content)
                .map_err(|e| format!("Gagal menulis file autostart: {e}"))?;
            return Ok(true);
        } else {
            let _ = std::fs::remove_file(&desktop);
            return Ok(false);
        }
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        let _ = enabled;
        Ok(false)
    }
}

#[tauri::command]
fn exit_companion(app: AppHandle) {
    app.exit(0);
}

#[derive(serde::Serialize, serde::Deserialize)]
struct OllamaChatMsg {
    role: String,
    content: String,
}

#[derive(serde::Deserialize)]
struct OllamaTagsResponse {
    models: Option<Vec<OllamaTagModel>>,
}

#[derive(serde::Deserialize)]
struct OllamaTagModel {
    name: Option<String>,
}

#[derive(serde::Deserialize)]
struct OllamaChatResponse {
    message: Option<OllamaChatMsg>,
    error: Option<String>,
}

fn normalize_http_endpoint(raw: &str) -> String {
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else {
        "http://localhost:11434".to_string()
    }
}

#[tauri::command]
async fn ollama_tags(endpoint: String) -> Result<Vec<String>, String> {
    let base = normalize_http_endpoint(&endpoint);
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(4))
        .build()
        .map_err(|e| e.to_string())?;

    let resp = client
        .get(format!("{base}/api/tags"))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status()));
    }

    let data: OllamaTagsResponse = resp.json().await.map_err(|e| e.to_string())?;
    let models = data
        .models
        .unwrap_or_default()
        .into_iter()
        .filter_map(|m| m.name)
        .collect();
    Ok(models)
}

#[tauri::command]
async fn ollama_chat(
    endpoint: String,
    model: String,
    messages: Vec<OllamaChatMsg>,
) -> Result<String, String> {
    let base = normalize_http_endpoint(&endpoint);
    let clean_model = if model.trim().is_empty() {
        "qwen2.5:3b".to_string()
    } else {
        model.trim().to_string()
    };

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;

    let payload = serde_json::json!({
        "model": clean_model,
        "messages": messages,
        "stream": false,
        "options": {
            "temperature": 0.75,
            "num_predict": 220
        }
    });

    let resp = client
        .post(format!("{base}/api/chat"))
        .json(&payload)
        .send()
        .await
        .map_err(|e| {
            if e.is_timeout() {
                "timeout".to_string()
            } else {
                e.to_string()
            }
        })?;

    let status = resp.status();
    if !status.is_success() {
        let body = resp.text().await.unwrap_or_default();
        if status.as_u16() == 404 || body.to_lowercase().contains("not found") {
            return Err("model_missing".to_string());
        }
        return Err(format!("http_{}: {body}", status.as_u16()));
    }

    let data: OllamaChatResponse = resp.json().await.map_err(|e| e.to_string())?;
    if let Some(err) = data.error {
        return Err(err);
    }
    let content = data
        .message
        .map(|m| m.content.trim().to_string())
        .unwrap_or_default();
    if content.is_empty() {
        return Err("empty_response".to_string());
    }
    Ok(content)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let shared_state = Arc::new(SharedInteractionState {
        click_through: AtomicBool::new(false),
        current_ignore: AtomicBool::new(false),
        resize_seq: AtomicU64::new(0),
        pet_scale_bits: AtomicU64::new(1.0f64.to_bits()),
    });

    tauri::Builder::default()
        .register_uri_scheme_protocol("ruriru-model", models::handle_model_protocol)
        .manage(shared_state.clone())
        .on_window_event(|window, event| {
            // Closing Pet hides it so it can be restored from Dashboard or System Tray;
            // closing Control Center destroys its WebView process to free ~80-150 MB RAM.
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                    let _ = window.app_handle().emit("pet-visibility-changed", false);
                }
            }
        })
        .setup(move |app| {
            let db_state = db::init_database(app.handle())
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
            app.manage(db_state);

            if let Some(dash_window) = app.get_webview_window("dashboard") {
                lock_webview_zoom(&dash_window);
            }

            if let Some(pet_window) = app.get_webview_window("main") {
                lock_webview_zoom(&pet_window);
                let _ = pet_window.set_ignore_cursor_events(false);

                // Lightweight 30Hz OS cursor monitor on the pet overlay:
                // 1) Streams global & window-local cursor coordinates (native on X11/Win/Mac,
                //    Hyprland IPC socket fallback on Wayland with cached j/clients rect)
                // 2) Frontend hit-tests exact character alpha + interactive DOM elements and
                //    toggles `set_hover_passthrough` so empty areas pass clicks through
                let win_handle = pet_window.clone();
                let cursor_app_handle = app.handle().clone();
                thread::spawn(move || {
                    let mut last_cursor: Option<(f64, f64)> = None;
                    #[cfg(target_os = "linux")]
                    let mut cached_rect: Option<((f64, f64, f64, f64), std::time::Instant)> = None;

                    loop {
                        if !win_handle.is_visible().unwrap_or(true) {
                            thread::sleep(Duration::from_millis(250));
                            continue;
                        }
                        thread::sleep(Duration::from_millis(33));

                        #[cfg(target_os = "linux")]
                        let coords: Option<(f64, f64, f64, f64, f64, f64)> = {
                            if let Some((socket_path, cx, cy)) = query_hyprland_cursor() {
                                let moved = match last_cursor {
                                    None => true,
                                    Some((px, py)) => {
                                        (cx - px).abs() > 1.5 || (cy - py).abs() > 1.5
                                    }
                                };
                                if !moved {
                                    continue;
                                }
                                let now = std::time::Instant::now();
                                let rect = match cached_rect {
                                    Some((r, at)) if now.duration_since(at) < Duration::from_millis(250) => {
                                        Some(r)
                                    }
                                    _ => query_hyprland_pet_rect(&socket_path).map(|r| {
                                        cached_rect = Some((r, now));
                                        r
                                    }),
                                };
                                rect.map(|(wx, wy, ww, wh)| {
                                    (cx, cy, cx - wx, cy - wy, ww, wh)
                                })
                            } else {
                                None
                            }
                        };
                        #[cfg(not(target_os = "linux"))]
                        let coords: Option<(f64, f64, f64, f64, f64, f64)> = None;

                        let coords: Option<(f64, f64, f64, f64, f64, f64)> = if coords.is_some() {
                            coords
                        } else if let (Ok(cursor), Ok(pos), Ok(size), Ok(sf)) = (
                            win_handle.cursor_position(),
                            win_handle.outer_position(),
                            win_handle.outer_size(),
                            win_handle.scale_factor(),
                        ) {
                            let lw = (size.width as f64 / sf).max(1.0);
                            let lh = (size.height as f64 / sf).max(1.0);
                            let lx = (cursor.x - pos.x as f64) / sf;
                            let ly = (cursor.y - pos.y as f64) / sf;
                            Some((cursor.x, cursor.y, lx, ly, lw, lh))
                        } else {
                            None
                        };

                        let Some((cx, cy, lx, ly, lw, lh)) = coords else {
                            continue;
                        };

                        let moved = match last_cursor {
                            None => true,
                            Some((px, py)) => (cx - px).abs() > 1.5 || (cy - py).abs() > 1.5,
                        };
                        if moved {
                            last_cursor = Some((cx, cy));
                            let in_window = lx >= 0.0 && lx <= lw && ly >= 0.0 && ly <= lh;
                            let nx = ((lx / lw) * 2.0 - 1.0).clamp(-1.0, 1.0);
                            let ny = ((ly / lh) * 2.0 - 1.0).clamp(-1.0, 1.0);
                            let _ = cursor_app_handle.emit_to(
                                "main",
                                "global-cursor-move",
                                GlobalCursorPayload {
                                    nx,
                                    ny,
                                    lx,
                                    ly,
                                    in_window,
                                    lw,
                                    lh,
                                },
                            );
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
            let show_pet = MenuItem::with_id(
                app,
                "show_pet",
                "Tampilkan Karakter",
                true,
                None::<&str>,
            )?;
            let hide_pet = MenuItem::with_id(
                app,
                "hide_pet",
                "Sembunyikan Karakter",
                true,
                None::<&str>,
            )?;
            let reload_model = MenuItem::with_id(
                app,
                "reload_model",
                "Muat Ulang Model",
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
            let quit_item = MenuItem::with_id(app, "quit", "Keluar Aplikasi", true, None::<&str>)?;
            let menu = Menu::with_items(
                app,
                &[
                    &open_dash,
                    &show_pet,
                    &hide_pet,
                    &reload_model,
                    &toggle_ct,
                    &quit_item,
                ],
            )?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Ruriru Companion")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open_dashboard" => {
                        let _ = open_dashboard(app.clone());
                    }
                    "show_pet" => {
                        let _ = show_pet_window(app);
                    }
                    "hide_pet" => {
                        if let Some(pet) = app.get_webview_window("main") {
                            let _ = pet.hide();
                        }
                        let _ = app.emit("pet-visibility-changed", false);
                    }
                    "reload_model" => {
                        let _ = show_pet_window(app);
                        let _ = app.emit("pet:reload-model", ());
                    }
                    "toggle_click_through" => {
                        if let Some(pet) = app.get_webview_window("main") {
                            let state = app.state::<Arc<SharedInteractionState>>();
                            let next = !state.click_through.load(Ordering::SeqCst);
                            state.click_through.store(next, Ordering::SeqCst);
                            let _ = apply_cursor_ignore(&pet, next);
                            state.current_ignore.store(next, Ordering::SeqCst);
                            let _ = app.emit("click-through-changed", next);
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
            set_hover_passthrough,
            set_window_scale,
            set_always_on_top,
            is_pet_visible,
            set_pet_visible,
            open_dashboard,
            start_window_drag,
            stop_window_drag,
            get_pet_position,
            set_pet_position,
            snap_pet_to_taskbar,
            get_autostart_enabled,
            set_autostart_enabled,
            minimize_companion,
            exit_companion,
            models::import_model_zip,
            models::import_model_folder,
            models::delete_custom_model,
            db::db_load_state,
            db::db_save_state,
            db::db_append_chat_message,
            db::db_clear_chat_messages,
            db::db_reset_settings,
            db::db_backup_export,
            db::db_backup_import,
            ollama_tags,
            ollama_chat
        ])
        .run(tauri::generate_context!())
        .expect("error while running Ruriru Companion");
}
