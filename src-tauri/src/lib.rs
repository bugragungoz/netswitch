//! The netSwitch window: a monitor thread that measures once a second, and the commands the
//! window calls. All counting lives in `netswitch-core`; this crate only wires it to Tauri.

mod commands;
mod monitor;
mod settings;
mod update;
mod window;

use std::sync::Arc;
use tauri::Manager;

pub fn run() {
    let args: Vec<String> = std::env::args().collect();
    let update::Start::Window { failed } = update::at_start(&args) else {
        return;
    };
    let context = tauri::generate_context!();
    #[cfg(windows)]
    if netswitch_core::windows::instance::running_copy_hangs(&context.config().identifier) {
        netswitch_core::windows::instance::say(
            "netSwitch",
            "netSwitch is already running but does not answer. End it in Task Manager, then start it again.",
        );
        return;
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            // A second netSwitch would fight the first over the traffic trace; show the first instead.
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .on_window_event(window::on_event)
        .setup(move |app| {
            let config_dir = app.path().app_config_dir().ok();
            let settings = settings::Store::open(config_dir.clone());
            let chosen = settings.settings.clone();
            let shared = Arc::new(monitor::Shared::new(settings));
            monitor::start(app.handle().clone(), shared.clone());
            app.manage(shared);
            app.manage(update::Updater::new(failed));
            update::clean_up(app.handle());
            app.manage(window::Keeper::open(config_dir));
            window::open(app.handle(), &chosen);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_state,
            commands::get_settings,
            commands::set_settings,
            commands::set_app_blocked,
            commands::unblock_application,
            commands::unblock_all,
            commands::backup_firewall,
            commands::reveal_program,
            commands::open_firewall_console,
            window::window_state,
            window::window_action,
            update::update_status,
            update::update_ask,
            update::update_download,
            update::update_cancel,
            update::update_install,
        ])
        .build(context)
        .expect("netSwitch could not start")
        .run(|_app, event| {
            if let tauri::RunEvent::Exit = event {
                #[cfg(windows)]
                netswitch_core::windows::traffic::stop_session();
            }
        });
}
