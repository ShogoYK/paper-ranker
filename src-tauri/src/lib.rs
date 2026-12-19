pub mod backend;
mod commands;

use std::sync::Mutex;

use tauri::{AppHandle, Builder, Manager, Runtime};

use crate::backend::Backend;

pub fn with_commands<R: Runtime>(builder: Builder<R>) -> Builder<R> {
    builder.invoke_handler(tauri::generate_handler![
        commands::get_snapshot,
        commands::create_task,
        commands::update_task,
        commands::start_task,
        commands::pause_task,
        commands::complete_task,
        commands::reopen_task,
        commands::delete_task,
    ])
}

fn focus_running_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        window.unminimize().and_then(|()| window.set_focus()).unwrap_or_default();
    }
}

pub fn run() {
    let builder = Builder::default().plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| focus_running_window(app)));
    with_commands(builder)
        .setup(|app| {
            let backend = match app.path().app_local_data_dir() {
                Ok(data_dir) => Backend::open(&data_dir),
                Err(e) => Backend::unavailable(format!("Não foi possível localizar a pasta de dados do Paper Ranker: {e}")),
            };
            app.manage(Mutex::new(backend));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("falha ao iniciar o Paper Ranker");
}
