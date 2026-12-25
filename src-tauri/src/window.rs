//! The window: how it opens, what it remembers, and full screen. The page draws the title bar and
//! calls the commands here; dragging and the double click are Tauri's `data-tauri-drag-region`.

use crate::settings::Settings;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow, WindowEvent};

const NORMAL: (f64, f64) = (1440.0, 880.0);
/// As `minWidth` and `minHeight` in tauri.conf.json.
const SMALLEST: (f64, f64) = (960.0, 600.0);

/// Physical pixels; the place is that of the frame, the size that of the content.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Rect {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
struct Place {
    normal: Option<Rect>,
    maximized: bool,
}

/// What the title bar shows.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
pub struct WindowState {
    maximized: bool,
    fullscreen: bool,
    focused: bool,
}

#[derive(Default)]
struct Memory {
    place: Place,
    last: WindowState,
    /// Maximized when full screen began, so leaving it goes back there.
    was_maximized: bool,
}

pub struct Keeper {
    file: Option<PathBuf>,
    memory: Mutex<Memory>,
}

impl Keeper {
    pub fn open(config_dir: Option<PathBuf>) -> Self {
        let file = config_dir.map(|d| d.join("window.json"));
        let place = file
            .as_ref()
            .and_then(|f| std::fs::read_to_string(f).ok())
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default();
        Self {
            file,
            memory: Mutex::new(Memory {
                place,
                ..Memory::default()
            }),
        }
    }

    fn memory(&self) -> MutexGuard<'_, Memory> {
        self.memory.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// Losing the window's place is no reason to bother anyone, so errors stay here.
    fn save(&self) {
        if let Some(file) = &self.file {
            if let Some(dir) = file.parent() {
                let _ = std::fs::create_dir_all(dir);
            }
            if let Ok(text) = serde_json::to_string(&self.memory().place) {
                let _ = std::fs::write(file, text);
            }
        }
    }
}

/// Where the window goes when it does not fill the screen: where it was, if a screen is still
/// there, else 1440 x 880 in the middle of the main screen, at most 85 % of it
/// unless that is less than the window can be.
fn normal_rect(saved: Option<Rect>, screens: &[Rect], main: Rect, scale: f64) -> Rect {
    if let Some(r) = saved {
        // Enough of the title bar must be on a screen to grab it.
        let reachable = |s: &Rect| {
            let left = r.x.max(s.x);
            let right = (r.x + r.width as i32).min(s.x + s.width as i32);
            right - left >= 200 && r.y >= s.y - 10 && r.y + 40 <= s.y + s.height as i32
        };
        if screens.iter().any(reachable) {
            return r;
        }
    }
    let side = |wanted: f64, smallest: f64, space: u32| {
        let space = f64::from(space);
        let most = (space * 0.85).max((smallest * scale).min(space));
        (wanted * scale).min(most).round() as u32
    };
    let (width, height) = (
        side(NORMAL.0, SMALLEST.0, main.width),
        side(NORMAL.1, SMALLEST.1, main.height),
    );
    Rect {
        x: main.x + (main.width.saturating_sub(width) / 2) as i32,
        y: main.y + (main.height.saturating_sub(height) / 2) as i32,
        width,
        height,
    }
}

/// Puts the hidden first window where it belongs, in the colours of the theme, and shows it.
pub fn open(app: &AppHandle, settings: &Settings) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    apply(app, settings, None);
    let area = |m: &tauri::Monitor| {
        let a = m.work_area();
        Rect {
            x: a.position.x,
            y: a.position.y,
            width: a.size.width,
            height: a.size.height,
        }
    };
    let screens = window.available_monitors().unwrap_or_default();
    let main = window
        .primary_monitor()
        .ok()
        .flatten()
        .or_else(|| screens.first().cloned());
    let place = app.state::<Keeper>().memory().place;
    if let Some(main) = main {
        let all: Vec<Rect> = screens.iter().map(area).collect();
        let r = normal_rect(place.normal, &all, area(&main), main.scale_factor());
        let _ = window.set_position(PhysicalPosition::new(r.x, r.y));
        let _ = window.set_size(PhysicalSize::new(r.width, r.height));
        app.state::<Keeper>().memory().place.normal = Some(r);
    }
    if settings.fill_screen || place.maximized {
        let _ = window.maximize();
    }
    let _ = window.show();
    let _ = window.set_focus();
}

/// Brings the settings that belong to the window into effect, all of them or those that changed.
pub fn apply(app: &AppHandle, now: &Settings, before: Option<&Settings>) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    if before.is_none_or(|b| b.own_title_bar != now.own_title_bar) {
        let _ = window.set_decorations(!now.own_title_bar);
    }
    if before.is_none_or(|b| b.interface_size != now.interface_size) {
        let _ = window.set_zoom(f64::from(now.interface_size) / 100.0);
    }
    if before.is_none_or(|b| b.theme != now.theme) {
        // The theme first: "system" asks Windows again, and its own title bar follows it.
        let _ = window.set_theme(
            now.dark()
                .map(|dark| if dark { tauri::Theme::Dark } else { tauri::Theme::Light }),
        );
        let system_dark = !matches!(window.theme(), Ok(tauri::Theme::Light));
        let [r, g, b] = now.ground(system_dark);
        let _ = window.set_background_color(Some(tauri::window::Color(r, g, b, 255)));
    }
}

fn read_state(window: &WebviewWindow) -> WindowState {
    WindowState {
        maximized: window.is_maximized().unwrap_or(false),
        fullscreen: window.is_fullscreen().unwrap_or(false),
        focused: window.is_focused().unwrap_or(true),
    }
}

/// Remembers the place while the window has one of its own, and tells the title bar what changed.
pub fn on_event(window: &tauri::Window, event: &WindowEvent) {
    let app = window.app_handle();
    let (Some(window), Some(keeper)) = (app.get_webview_window(window.label()), app.try_state::<Keeper>()) else {
        return;
    };
    match event {
        WindowEvent::Moved(_) | WindowEvent::Resized(_) | WindowEvent::Focused(_) => {
            // A hidden window is still being placed; a minimized one is nowhere.
            if !window.is_visible().unwrap_or(false) || window.is_minimized().unwrap_or(false) {
                return;
            }
            let state = read_state(&window);
            let changed = {
                let mut memory = keeper.memory();
                if !state.fullscreen {
                    memory.place.maximized = state.maximized;
                    if !state.maximized {
                        if let (Ok(p), Ok(s)) = (window.outer_position(), window.inner_size()) {
                            memory.place.normal = Some(Rect {
                                x: p.x,
                                y: p.y,
                                width: s.width,
                                height: s.height,
                            });
                        }
                    }
                }
                std::mem::replace(&mut memory.last, state) != state
            };
            if changed {
                let _ = app.emit("window-state", state);
            }
        }
        WindowEvent::CloseRequested { .. } => remember(app),
        _ => {}
    }
}

/// The one way into and out of full screen. A maximized window without a frame keeps the taskbar's
/// strip free even in full screen, so it stops being maximized first and becomes it again after.
fn set_fullscreen(window: &WebviewWindow, on: bool) {
    let keeper = window.state::<Keeper>();
    if on {
        let maximized = window.is_maximized().unwrap_or(false);
        keeper.memory().was_maximized = maximized;
        if maximized {
            let _ = window.unmaximize();
        }
        let _ = window.set_fullscreen(true);
    } else {
        let _ = window.set_fullscreen(false);
        let maximized = keeper.memory().was_maximized;
        if maximized {
            let _ = window.maximize();
        }
    }
}

#[tauri::command]
pub fn window_state(window: WebviewWindow) -> WindowState {
    read_state(&window)
}

#[tauri::command]
pub async fn window_action(window: WebviewWindow, action: String) {
    let fullscreen = window.is_fullscreen().unwrap_or(false);
    let _ = match action.as_str() {
        "minimize" => window.minimize(),
        "maximize" if fullscreen => {
            set_fullscreen(&window, false);
            Ok(())
        }
        "maximize" if window.is_maximized().unwrap_or(false) => window.unmaximize(),
        "maximize" => window.maximize(),
        "fullscreen" => {
            set_fullscreen(&window, !fullscreen);
            Ok(())
        }
        "close" => window.close(),
        _ => Ok(()),
    };
}

/// Keeps the window's place when the program ends without the window being closed.
pub fn remember(app: &AppHandle) {
    let keeper = app.state::<Keeper>();
    {
        let mut memory = keeper.memory();
        if memory.last.fullscreen {
            memory.place.maximized = memory.was_maximized;
        }
    }
    keeper.save();
}

#[cfg(test)]
mod tests {
    use super::*;

    const MAIN: Rect = Rect {
        x: 0,
        y: 0,
        width: 1920,
        height: 1040,
    };

    #[test]
    fn the_first_window_is_centred_and_fits_small_screens() {
        let r = normal_rect(None, &[MAIN], MAIN, 1.0);
        assert_eq!((r.x, r.y, r.width, r.height), (240, 80, 1440, 880));
        let small = Rect {
            width: 1280,
            height: 680,
            ..MAIN
        };
        let r = normal_rect(None, &[small], small, 1.0);
        assert_eq!((r.width, r.height), (1088, 600));
    }

    #[test]
    fn the_last_place_is_used_only_while_a_screen_is_there() {
        let second = Rect { x: 1920, ..MAIN };
        let saved = Rect {
            x: 2100,
            y: 100,
            width: 1000,
            height: 700,
        };
        assert_eq!(normal_rect(Some(saved), &[MAIN, second], MAIN, 1.0), saved);
        assert_eq!(normal_rect(Some(saved), &[MAIN], MAIN, 1.0).x, 240);
        let minimized = Rect {
            x: -32000,
            y: -32000,
            ..saved
        };
        assert_eq!(normal_rect(Some(minimized), &[MAIN], MAIN, 1.0).x, 240);
    }
}
