export type ProjectStatus = 'Ativo' | 'Pausado' | 'Arquivado';

export interface Project {
  id: string;
  name: string;
  path: string;
  root_folder: string;
  stacks: string[];
  status: ProjectStatus;
  category: string;
  tags: string[];
  notes: string;
  custom_ignores: string[];
  filtered_size_bytes: number;
  file_count: number;
  last_modified: string | null;
  last_backup_at: string | null;
  last_fingerprint: string | null;
  include_in_schedule: boolean;
}

export interface ProjectUpdate {
  id: string;
  status: ProjectStatus;
  category: string;
  tags: string[];
  notes: string;
  custom_ignores: string[];
  include_in_schedule: boolean;
}

export type BackupStatus = 'Completed' | 'InProgress' | 'SkippedUnchanged' | 'Error';

export interface BackupRecord {
  id: string;
  project_id: string;
  project_name: string;
  file_name: string;
  drive_file_id: string | null;
  drive_web_link: string | null;
  size_bytes: number;
  duration_ms: number;
  status: BackupStatus;
  error_message: string | null;
  created_at: string;
}

export type ScheduleFrequency = 'Daily' | 'Weekly' | 'IntervalHours';

export interface ScheduleConfig {
  enabled: boolean;
  frequency: ScheduleFrequency;
  time_hhmm: string;
  weekday: number;
  interval_hours: number;
  skip_unchanged: boolean;
  start_with_windows: boolean;
  minimize_to_tray: boolean;
  notify_on_complete: boolean;
  last_run_at: string | null;
}

export type CompressionLevel = 'Fast' | 'Balanced' | 'Max';

export interface DriveAccount {
  connected: boolean;
  email: string | null;
  client_id: string;
  has_client_secret: boolean;
}

export interface AppSettings {
  monitored_folders: string[];
  respect_gitignore: boolean;
  global_ignores: string[];
  max_versions: number;
  compression: CompressionLevel;
  drive_root_folder_name: string;
  auto_check_updates: boolean;
  update_feed_url: string;
}

export interface PersistedStore {
  projects: Project[];
  backups: BackupRecord[];
  settings: AppSettings;
  schedule: ScheduleConfig;
  drive_account: DriveAccount;
  last_seen_version: string | null;
}

export interface UpdateInfo {
  current_version: string;
  latest_version: string;
  has_update: boolean;
  notes: string;
  published_at: string | null;
  download_url: string | null;
  release_page_url: string | null;
}

export interface BackupProgressPayload {
  project_id: string;
  project_name: string;
  stage: 'scanning' | 'zipping' | 'uploading' | 'completed' | 'skipped' | 'error';
  percent: number;
  message: string;
}

export type NavRoute = 'projects' | 'history' | 'schedule' | 'settings';
export type ViewMode = 'split' | 'cards' | 'table';
