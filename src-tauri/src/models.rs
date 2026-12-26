use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum ProjectStatus {
    Ativo,
    Pausado,
    Arquivado,
}

impl Default for ProjectStatus {
    fn default() -> Self {
        Self::Ativo
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Project {
    pub id: String,
    pub name: String,
    pub path: String,
    pub root_folder: String,
    pub stacks: Vec<String>,
    pub status: ProjectStatus,
    pub category: String,
    pub tags: Vec<String>,
    pub notes: String,
    pub custom_ignores: Vec<String>,
    pub filtered_size_bytes: u64,
    pub file_count: u64,
    pub last_modified: Option<String>,
    pub last_backup_at: Option<String>,
    pub last_fingerprint: Option<String>,
    pub include_in_schedule: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectUpdate {
    pub id: String,
    pub status: ProjectStatus,
    pub category: String,
    pub tags: Vec<String>,
    pub notes: String,
    pub custom_ignores: Vec<String>,
    pub include_in_schedule: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum BackupStatus {
    Completed,
    InProgress,
    SkippedUnchanged,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupRecord {
    pub id: String,
    pub project_id: String,
    pub project_name: String,
    pub file_name: String,
    pub drive_file_id: Option<String>,
    pub drive_web_link: Option<String>,
    pub size_bytes: u64,
    pub duration_ms: u64,
    pub status: BackupStatus,
    pub error_message: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum ScheduleFrequency {
    Daily,
    Weekly,
    IntervalHours,
}

impl Default for ScheduleFrequency {
    fn default() -> Self {
        Self::Daily
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScheduleConfig {
    pub enabled: bool,
    pub frequency: ScheduleFrequency,
    pub time_hhmm: String,
    /// 0 = domingo ... 6 = sábado
    pub weekday: u8,
    pub interval_hours: u32,
    pub skip_unchanged: bool,
    pub start_with_windows: bool,
    pub minimize_to_tray: bool,
    pub notify_on_complete: bool,
    pub last_run_at: Option<String>,
}

impl Default for ScheduleConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            frequency: ScheduleFrequency::Daily,
            time_hhmm: "22:00".to_string(),
            weekday: 1,
            interval_hours: 6,
            skip_unchanged: true,
            start_with_windows: false,
            minimize_to_tray: true,
            notify_on_complete: true,
            last_run_at: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum CompressionLevel {
    Fast,
    Balanced,
    Max,
}

impl Default for CompressionLevel {
    fn default() -> Self {
        Self::Balanced
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DriveAccount {
    pub connected: bool,
    pub email: Option<String>,
    pub client_id: String,
    pub has_client_secret: bool,
}

fn default_true() -> bool {
    true
}

fn default_update_feed_url() -> String {
    "https://api.github.com/repos/BugLocker2077/BugCloud/releases/latest".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub monitored_folders: Vec<String>,
    pub respect_gitignore: bool,
    pub global_ignores: Vec<String>,
    pub max_versions: usize,
    pub compression: CompressionLevel,
    pub drive_root_folder_name: String,
    #[serde(default = "default_true")]
    pub auto_check_updates: bool,
    #[serde(default = "default_update_feed_url")]
    pub update_feed_url: String,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            monitored_folders: Vec::new(),
            respect_gitignore: true,
            global_ignores: vec![
                "node_modules",
                ".venv",
                "venv",
                "bin",
                "obj",
                "target",
                "dist",
                "build",
                ".next",
                "__pycache__",
                ".git",
                ".env",
                ".env.*",
                "*.pem",
                "*.key",
                "*.p12",
                "*.pfx",
                "credentials.json",
                "client_secret*.json",
            ]
            .into_iter()
            .map(String::from)
            .collect(),
            max_versions: 5,
            compression: CompressionLevel::Balanced,
            drive_root_folder_name: "BugCloud".to_string(),
            auto_check_updates: true,
            update_feed_url: default_update_feed_url(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct PersistedStore {
    pub projects: Vec<Project>,
    pub backups: Vec<BackupRecord>,
    pub settings: AppSettings,
    pub schedule: ScheduleConfig,
    pub drive_account: DriveAccount,
    #[serde(default)]
    pub last_seen_version: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    pub has_update: bool,
    pub notes: String,
    pub published_at: Option<String>,
    pub download_url: Option<String>,
    pub release_page_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupProgressPayload {
    pub project_id: String,
    pub project_name: String,
    /// "scanning" | "zipping" | "uploading" | "completed" | "skipped" | "error"
    pub stage: String,
    pub percent: u8,
    pub message: String,
}
