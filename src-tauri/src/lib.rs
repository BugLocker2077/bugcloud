mod autostart;
mod commands;
mod drive;
mod models;
mod packager;
mod scanner;
mod scheduler;
mod store;
mod updater;

use std::sync::Mutex;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WindowEvent};

use commands::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_store = store::load_store();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .manage(AppState {
            store: Mutex::new(initial_store),
        })
        .setup(|app| {
            let show_item = MenuItem::with_id(app, "show", "Abrir BugCloud", true, None::<&str>)?;
            let backup_item =
                MenuItem::with_id(app, "backup_all", "Fazer Backup de Todos", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &backup_item, &quit_item])?;

            if let Some(icon) = app.default_window_icon().cloned() {
                let _ = TrayIconBuilder::new()
                    .icon(icon)
                    .tooltip("BugCloud — Backup de Projetos")
                    .menu(&menu)
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "show" => {
                            if let Some(win) = app.get_webview_window("main") {
                                let _ = win.show();
                                let _ = win.set_focus();
                            }
                        }
                        "backup_all" => {
                            let handle = app.clone();
                            tauri::async_runtime::spawn(async move {
                                let _ = commands::run_backup_all_internal(&handle, false).await;
                            });
                        }
                        "quit" => {
                            app.exit(0);
                        }
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            if let Some(win) = tray.app_handle().get_webview_window("main") {
                                let _ = win.show();
                                let _ = win.set_focus();
                            }
                        }
                    })
                    .build(app)?;
            }

            scheduler::spawn_scheduler(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let minimize = window
                    .app_handle()
                    .state::<AppState>()
                    .store
                    .lock()
                    .map(|s| s.schedule.minimize_to_tray)
                    .unwrap_or(false);
                if minimize {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_data,
            commands::scan_folders,
            commands::add_monitored_folder,
            commands::remove_monitored_folder,
            commands::update_project,
            commands::save_settings,
            commands::save_schedule,
            commands::save_drive_credentials,
            commands::start_google_oauth,
            commands::test_drive_connection,
            commands::disconnect_drive,
            commands::clear_drive_secret,
            commands::backup_project,
            commands::backup_all_projects,
            commands::restore_backup,
            commands::delete_backup,
            commands::open_in_explorer,
            commands::get_app_version,
            commands::mark_version_seen,
            commands::check_for_updates,
            commands::install_update,
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao iniciar o BugCloud");
}
