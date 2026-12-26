use std::path::Path;
use std::process::Command;
use std::sync::Mutex;
use std::time::Instant;

use chrono::{Local, Utc};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::autostart;
use crate::drive;
use crate::models::{
    AppSettings, BackupProgressPayload, BackupRecord, BackupStatus, DriveAccount, PersistedStore,
    Project, ProjectUpdate, ScheduleConfig, UpdateInfo,
};
use crate::packager::{create_project_zip, extract_zip_to_dir};
use crate::scanner::{scan_all_folders, scan_project_metrics};
use crate::store::{
    delete_secret, get_secret, save_store, set_secret, KEY_CLIENT_SECRET,
};
use crate::updater;

pub struct AppState {
    pub store: Mutex<PersistedStore>,
}

fn emit_progress(app: &AppHandle, project: &Project, stage: &str, percent: u8, message: &str) {
    let payload = BackupProgressPayload {
        project_id: project.id.clone(),
        project_name: project.name.clone(),
        stage: stage.to_string(),
        percent,
        message: message.to_string(),
    };
    let _ = app.emit("backup-progress", payload);
}

#[tauri::command]
pub fn get_app_data(state: State<AppState>) -> Result<PersistedStore, String> {
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    store.drive_account.has_client_secret = get_secret(KEY_CLIENT_SECRET).is_some();
    #[cfg(target_os = "windows")]
    {
        store.schedule.start_with_windows = autostart::is_windows_autostart_enabled();
    }
    Ok(store.clone())
}

#[tauri::command]
pub fn scan_folders(state: State<AppState>) -> Result<Vec<Project>, String> {
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    let updated = scan_all_folders(
        &store.settings.monitored_folders,
        &store.projects,
        store.settings.respect_gitignore,
        &store.settings.global_ignores,
    );
    store.projects = updated.clone();
    save_store(&store)?;
    Ok(updated)
}

#[tauri::command]
pub fn add_monitored_folder(folder_path: String, state: State<AppState>) -> Result<PersistedStore, String> {
    let trimmed = folder_path.trim().to_string();
    if trimmed.is_empty() {
        return Err("Caminho da pasta inválido.".to_string());
    }
    if !Path::new(&trimmed).is_dir() {
        return Err("A pasta selecionada não existe no disco.".to_string());
    }
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    if !store.settings.monitored_folders.iter().any(|f| f.eq_ignore_ascii_case(&trimmed)) {
        store.settings.monitored_folders.push(trimmed);
    }
    store.projects = scan_all_folders(
        &store.settings.monitored_folders,
        &store.projects,
        store.settings.respect_gitignore,
        &store.settings.global_ignores,
    );
    save_store(&store)?;
    Ok(store.clone())
}

#[tauri::command]
pub fn remove_monitored_folder(folder_path: String, state: State<AppState>) -> Result<PersistedStore, String> {
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    store.settings.monitored_folders.retain(|f| !f.eq_ignore_ascii_case(&folder_path));
    store.projects = scan_all_folders(
        &store.settings.monitored_folders,
        &store.projects,
        store.settings.respect_gitignore,
        &store.settings.global_ignores,
    );
    save_store(&store)?;
    Ok(store.clone())
}

#[tauri::command]
pub fn update_project(update: ProjectUpdate, state: State<AppState>) -> Result<Project, String> {
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    let respect = store.settings.respect_gitignore;
    let globals = store.settings.global_ignores.clone();

    let project = store
        .projects
        .iter_mut()
        .find(|p| p.id == update.id)
        .ok_or_else(|| "Projeto não encontrado.".to_string())?;

    let ignores_changed = project.custom_ignores != update.custom_ignores;
    project.status = update.status;
    project.category = update.category;
    project.tags = update.tags;
    project.notes = update.notes;
    project.custom_ignores = update.custom_ignores;
    project.include_in_schedule = update.include_in_schedule;

    if ignores_changed {
        let (size, count, _fp, lm) =
            scan_project_metrics(Path::new(&project.path), respect, &globals, &project.custom_ignores);
        project.filtered_size_bytes = size;
        project.file_count = count;
        project.last_modified = lm;
    }

    let cloned = project.clone();
    save_store(&store)?;
    Ok(cloned)
}

#[tauri::command]
pub fn save_settings(settings: AppSettings, state: State<AppState>) -> Result<AppSettings, String> {
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    store.settings = settings.clone();
    save_store(&store)?;
    Ok(settings)
}

#[tauri::command]
pub fn save_schedule(schedule: ScheduleConfig, state: State<AppState>) -> Result<ScheduleConfig, String> {
    autostart::set_windows_autostart(schedule.start_with_windows)?;
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    store.schedule = schedule.clone();
    save_store(&store)?;
    Ok(schedule)
}

#[tauri::command]
pub fn save_drive_credentials(
    client_id: String,
    client_secret: Option<String>,
    state: State<AppState>,
) -> Result<DriveAccount, String> {
    if let Some(secret) = client_secret {
        let trimmed = secret.trim();
        if !trimmed.is_empty() {
            set_secret(KEY_CLIENT_SECRET, trimmed)?;
        }
    }
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    store.drive_account.client_id = client_id.trim().to_string();
    store.drive_account.has_client_secret = get_secret(KEY_CLIENT_SECRET).is_some();
    save_store(&store)?;
    Ok(store.drive_account.clone())
}

#[tauri::command]
pub async fn start_google_oauth(
    client_id: String,
    client_secret: Option<String>,
    state: State<'_, AppState>,
) -> Result<DriveAccount, String> {
    let trimmed_id = client_id.trim().to_string();
    let secret = if let Some(s) = client_secret.filter(|s| !s.trim().is_empty()) {
        let t = s.trim().to_string();
        set_secret(KEY_CLIENT_SECRET, &t)?;
        t
    } else {
        get_secret(KEY_CLIENT_SECRET)
            .ok_or_else(|| "Informe o Client Secret do Google Cloud Console.".to_string())?
    };

    let email = drive::start_oauth_flow(&trimmed_id, &secret).await?;

    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    store.drive_account = DriveAccount {
        connected: true,
        email: Some(email),
        client_id: trimmed_id,
        has_client_secret: true,
    };
    save_store(&store)?;
    Ok(store.drive_account.clone())
}

#[tauri::command]
pub async fn test_drive_connection(state: State<'_, AppState>) -> Result<String, String> {
    let client_id = {
        let store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
        store.drive_account.client_id.clone()
    };
    if client_id.is_empty() {
        return Err("Client ID não configurado.".to_string());
    }
    drive::test_connection(&client_id).await
}

#[tauri::command]
pub fn disconnect_drive(state: State<AppState>) -> Result<DriveAccount, String> {
    drive::clear_tokens();
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    store.drive_account.connected = false;
    store.drive_account.email = None;
    save_store(&store)?;
    Ok(store.drive_account.clone())
}

#[tauri::command]
pub fn clear_drive_secret(state: State<AppState>) -> Result<DriveAccount, String> {
    delete_secret(KEY_CLIENT_SECRET);
    drive::clear_tokens();
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    store.drive_account.connected = false;
    store.drive_account.email = None;
    store.drive_account.has_client_secret = false;
    save_store(&store)?;
    Ok(store.drive_account.clone())
}

async fn run_backup_project_internal(
    app: &AppHandle,
    project_id: &str,
    skip_if_unchanged: bool,
) -> Result<BackupRecord, String> {
    let started = Instant::now();
    let (project, settings, client_id, drive_connected) = {
        let state = app.state::<AppState>();
        let store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
        let p = store
            .projects
            .iter()
            .find(|p| p.id == project_id)
            .cloned()
            .ok_or_else(|| "Projeto não encontrado.".to_string())?;
        (
            p,
            store.settings.clone(),
            store.drive_account.client_id.clone(),
            store.drive_account.connected,
        )
    };

    if !drive_connected || client_id.is_empty() {
        return Err("Conecte sua conta do Google Drive em Configurações antes de fazer backup.".to_string());
    }

    emit_progress(app, &project, "scanning", 5, "Analisando arquivos e regras de exclusão...");

    let project_path = Path::new(&project.path);
    if !project_path.is_dir() {
        let msg = format!("Pasta local não encontrada: {}", project.path);
        emit_progress(app, &project, "error", 0, &msg);
        return Err(msg);
    }

    let (filtered_size, file_count, fingerprint, last_mod) = scan_project_metrics(
        project_path,
        settings.respect_gitignore,
        &settings.global_ignores,
        &project.custom_ignores,
    );

    if skip_if_unchanged && project.last_fingerprint.as_deref() == Some(fingerprint.as_str()) {
        let record = BackupRecord {
            id: uuid::Uuid::new_v4().to_string(),
            project_id: project.id.clone(),
            project_name: project.name.clone(),
            file_name: "—".to_string(),
            drive_file_id: None,
            drive_web_link: None,
            size_bytes: 0,
            duration_ms: started.elapsed().as_millis() as u64,
            status: BackupStatus::SkippedUnchanged,
            error_message: None,
            created_at: Utc::now().to_rfc3339(),
        };
        {
            let state = app.state::<AppState>();
            let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
            store.backups.insert(0, record.clone());
            save_store(&store)?;
        }
        emit_progress(app, &project, "skipped", 100, "Sem alterações desde o último backup.");
        return Ok(record);
    }

    // Compactação em thread bloqueante
    emit_progress(app, &project, "zipping", 15, "Compactando projeto (.zip)...");
    let app_zip = app.clone();
    let proj_zip = project.clone();
    let path_owned = project.path.clone();
    let respect = settings.respect_gitignore;
    let globals = settings.global_ignores.clone();
    let customs = project.custom_ignores.clone();
    let compression = settings.compression.clone();

    let (zip_path, zip_size) = tokio::task::spawn_blocking(move || {
        create_project_zip(
            Path::new(&path_owned),
            respect,
            &globals,
            &customs,
            &compression,
            |pct| {
                let scaled = 15 + (pct as u32 * 30 / 100) as u8;
                emit_progress(&app_zip, &proj_zip, "zipping", scaled, "Compactando arquivos...");
            },
        )
    })
    .await
    .map_err(|e| format!("Falha interna na compactação: {e}"))??;

    let timestamp = Local::now().format("%Y-%m-%d_%H-%M");
    let safe_name = project.name.replace([' ', '/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_");
    let file_name = format!("{safe_name}_{timestamp}.zip");

    emit_progress(app, &project, "uploading", 48, "Preparando envio para o Google Drive...");

    let upload_result = async {
        let token = drive::get_valid_access_token(&client_id).await?;
        let root_id = drive::ensure_folder(&token, &settings.drive_root_folder_name, None).await?;
        let proj_folder_id = drive::ensure_folder(&token, &project.name, Some(&root_id)).await?;

        let app_up = app.clone();
        let proj_up = project.clone();
        let (file_id, web_link) = drive::upload_resumable(
            &token,
            &proj_folder_id,
            &file_name,
            &zip_path,
            |pct| {
                let scaled = 50 + (pct as u32 * 48 / 100) as u8;
                emit_progress(&app_up, &proj_up, "uploading", scaled, "Enviando para o Google Drive...");
            },
        )
        .await?;

        let _ = drive::enforce_retention(&token, &proj_folder_id, settings.max_versions).await;
        Ok::<(String, Option<String>), String>((file_id, web_link))
    }
    .await;

    let _ = std::fs::remove_file(&zip_path);

    let now_iso = Utc::now().to_rfc3339();
    match upload_result {
        Ok((file_id, web_link)) => {
            let record = BackupRecord {
                id: uuid::Uuid::new_v4().to_string(),
                project_id: project.id.clone(),
                project_name: project.name.clone(),
                file_name,
                drive_file_id: Some(file_id),
                drive_web_link: web_link,
                size_bytes: zip_size,
                duration_ms: started.elapsed().as_millis() as u64,
                status: BackupStatus::Completed,
                error_message: None,
                created_at: now_iso.clone(),
            };
            {
                let state = app.state::<AppState>();
                let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
                if let Some(p) = store.projects.iter_mut().find(|p| p.id == project.id) {
                    p.filtered_size_bytes = filtered_size;
                    p.file_count = file_count;
                    p.last_modified = last_mod;
                    p.last_backup_at = Some(now_iso);
                    p.last_fingerprint = Some(fingerprint);
                }
                store.backups.insert(0, record.clone());
                save_store(&store)?;
            }
            emit_progress(app, &project, "completed", 100, "Backup concluído no Google Drive!");
            Ok(record)
        }
        Err(err) => {
            let record = BackupRecord {
                id: uuid::Uuid::new_v4().to_string(),
                project_id: project.id.clone(),
                project_name: project.name.clone(),
                file_name,
                drive_file_id: None,
                drive_web_link: None,
                size_bytes: zip_size,
                duration_ms: started.elapsed().as_millis() as u64,
                status: BackupStatus::Error,
                error_message: Some(err.clone()),
                created_at: now_iso,
            };
            {
                let state = app.state::<AppState>();
                let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
                store.backups.insert(0, record);
                let _ = save_store(&store);
            }
            emit_progress(app, &project, "error", 0, &err);
            Err(err)
        }
    }
}

pub async fn run_backup_all_internal(app: &AppHandle, scheduled: bool) -> Result<Vec<BackupRecord>, String> {
    let (ids, skip_unchanged) = {
        let state = app.state::<AppState>();
        let store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
        let ids: Vec<String> = store
            .projects
            .iter()
            .filter(|p| !scheduled || p.include_in_schedule)
            .map(|p| p.id.clone())
            .collect();
        (ids, scheduled && store.schedule.skip_unchanged)
    };

    let mut results = Vec::new();
    for id in ids {
        if let Ok(rec) = run_backup_project_internal(app, &id, skip_unchanged).await {
            results.push(rec);
        }
    }

    if scheduled {
        let state = app.state::<AppState>();
        let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
        store.schedule.last_run_at = Some(Utc::now().to_rfc3339());
        let _ = save_store(&store);
    }

    Ok(results)
}

#[tauri::command]
pub async fn backup_project(project_id: String, app: AppHandle) -> Result<BackupRecord, String> {
    run_backup_project_internal(&app, &project_id, false).await
}

#[tauri::command]
pub async fn backup_all_projects(app: AppHandle) -> Result<Vec<BackupRecord>, String> {
    run_backup_all_internal(&app, false).await
}

#[tauri::command]
pub async fn restore_backup(
    backup_id: String,
    target_dir: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let (drive_file_id, client_id) = {
        let store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
        let rec = store
            .backups
            .iter()
            .find(|b| b.id == backup_id)
            .ok_or_else(|| "Registro de backup não encontrado.".to_string())?;
        let fid = rec
            .drive_file_id
            .clone()
            .ok_or_else(|| "Este backup não possui arquivo salvo no Google Drive.".to_string())?;
        (fid, store.drive_account.client_id.clone())
    };

    let token = drive::get_valid_access_token(&client_id).await?;
    let temp_zip = std::env::temp_dir().join(format!("bugcloud_restore_{}.zip", uuid::Uuid::new_v4()));
    drive::download_file(&token, &drive_file_id, &temp_zip).await?;

    let target_owned = target_dir.clone();
    let temp_clone = temp_zip.clone();
    let extract_res = tokio::task::spawn_blocking(move || {
        extract_zip_to_dir(&temp_clone, Path::new(&target_owned))
    })
    .await
    .map_err(|e| format!("Falha interna ao extrair backup: {e}"))?;

    let _ = std::fs::remove_file(&temp_zip);
    extract_res
}

#[tauri::command]
pub async fn delete_backup(backup_id: String, state: State<'_, AppState>) -> Result<(), String> {
    let (drive_file_id, client_id) = {
        let store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
        let rec = store
            .backups
            .iter()
            .find(|b| b.id == backup_id)
            .ok_or_else(|| "Registro de backup não encontrado.".to_string())?;
        (rec.drive_file_id.clone(), store.drive_account.client_id.clone())
    };

    if let Some(fid) = drive_file_id {
        if !client_id.is_empty() {
            if let Ok(token) = drive::get_valid_access_token(&client_id).await {
                let _ = drive::delete_file(&token, &fid).await;
            }
        }
    }

    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    store.backups.retain(|b| b.id != backup_id);
    save_store(&store)?;
    Ok(())
}

#[tauri::command]
pub fn open_in_explorer(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Não foi possível abrir no Explorer: {e}"))?;
        return Ok(());
    }
    #[cfg(not(target_os = "windows"))]
    {
        open::that(&path).map_err(|e| format!("Não foi possível abrir a pasta: {e}"))
    }
}

#[tauri::command]
pub fn get_app_version() -> String {
    updater::current_version().to_string()
}

#[tauri::command]
pub fn mark_version_seen(version: String, state: State<AppState>) -> Result<(), String> {
    let mut store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
    store.last_seen_version = Some(version);
    save_store(&store)
}

#[tauri::command]
pub async fn check_for_updates(state: State<'_, AppState>) -> Result<UpdateInfo, String> {
    let feed_url = {
        let store = state.store.lock().map_err(|_| "Estado bloqueado".to_string())?;
        store.settings.update_feed_url.clone()
    };
    updater::check_for_updates(&feed_url).await
}

#[tauri::command]
pub async fn install_update(download_url: String, version: String) -> Result<String, String> {
    updater::download_and_launch_installer(&download_url, &version).await
}
