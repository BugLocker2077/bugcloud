import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { openUrl } from '@tauri-apps/plugin-opener';
import type {
  AppSettings,
  BackupProgressPayload,
  BackupRecord,
  DriveAccount,
  PersistedStore,
  Project,
  ProjectUpdate,
  ScheduleConfig,
  UpdateInfo,
} from '../types';

export const isTauri = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const MOCK_STORE: PersistedStore = {
  projects: [
    {
      id: 'proj-1',
      name: 'BugCloud',
      path: 'D:\\Projetos\\BugCloud',
      root_folder: 'D:\\Projetos',
      stacks: ['Rust', 'React', 'Tauri'],
      status: 'Ativo',
      category: 'Ferramentas',
      tags: ['desktop', 'pessoal'],
      notes: 'App leve para organizar projetos locais e enviar backups ao Google Drive.',
      custom_ignores: [],
      filtered_size_bytes: Math.round(12.4 * 1024 * 1024),
      file_count: 142,
      last_modified: new Date(Date.now() - 8 * 60_000).toISOString(),
      last_backup_at: new Date(Date.now() - 10 * 60_000).toISOString(),
      last_fingerprint: 'mock-fp-1',
      include_in_schedule: true,
    },
    {
      id: 'proj-2',
      name: 'api-pagamentos',
      path: 'D:\\Projetos\\api-pagamentos',
      root_folder: 'D:\\Projetos',
      stacks: ['Node.js', 'TypeScript'],
      status: 'Ativo',
      category: 'Clientes',
      tags: ['backend', 'cliente'],
      notes: 'Integração Pix e webhooks de confirmação.',
      custom_ignores: ['coverage', '.env.local'],
      filtered_size_bytes: Math.round(28.6 * 1024 * 1024),
      file_count: 318,
      last_modified: new Date(Date.now() - 35 * 60_000).toISOString(),
      last_backup_at: new Date(Date.now() - 60 * 60_000).toISOString(),
      last_fingerprint: 'mock-fp-2',
      include_in_schedule: true,
    },
    {
      id: 'proj-3',
      name: 'ml-recomendador',
      path: 'D:\\Projetos\\ml-recomendador',
      root_folder: 'D:\\Projetos',
      stacks: ['Python'],
      status: 'Pausado',
      category: 'Estudos',
      tags: ['ia', 'estudo'],
      notes: 'Modelo colaborativo com datasets leves.',
      custom_ignores: ['data/raw', '*.ckpt'],
      filtered_size_bytes: Math.round(45.1 * 1024 * 1024),
      file_count: 89,
      last_modified: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      last_backup_at: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      last_fingerprint: 'mock-fp-3',
      include_in_schedule: true,
    },
    {
      id: 'proj-4',
      name: 'bot-discord',
      path: 'D:\\Projetos\\bot-discord',
      root_folder: 'D:\\Projetos',
      stacks: ['TypeScript'],
      status: 'Ativo',
      category: 'Automações',
      tags: ['automação'],
      notes: 'Comandos de moderação e alertas de deploy.',
      custom_ignores: [],
      filtered_size_bytes: Math.round(6.8 * 1024 * 1024),
      file_count: 54,
      last_modified: new Date(Date.now() - 22 * 3_600_000).toISOString(),
      last_backup_at: new Date(Date.now() - 24 * 3_600_000).toISOString(),
      last_fingerprint: 'mock-fp-4',
      include_in_schedule: true,
    },
    {
      id: 'proj-5',
      name: 'portfolio-2026',
      path: 'D:\\Projetos\\portfolio-2026',
      root_folder: 'D:\\Projetos',
      stacks: ['Next.js', 'React'],
      status: 'Arquivado',
      category: 'Web',
      tags: ['web'],
      notes: 'Versão anterior do portfólio pessoal.',
      custom_ignores: ['.vercel'],
      filtered_size_bytes: Math.round(19.3 * 1024 * 1024),
      file_count: 204,
      last_modified: new Date(Date.now() - 32 * 86_400_000).toISOString(),
      last_backup_at: new Date(Date.now() - 30 * 86_400_000).toISOString(),
      last_fingerprint: 'mock-fp-5',
      include_in_schedule: false,
    },
  ],
  backups: [
    {
      id: 'bkp-1',
      project_id: 'proj-1',
      project_name: 'BugCloud',
      file_name: 'BugCloud_2026-12-24_12-40.zip',
      drive_file_id: 'mock-drive-1',
      drive_web_link: 'https://drive.google.com',
      size_bytes: Math.round(4.8 * 1024 * 1024),
      duration_ms: 4200,
      status: 'Completed',
      error_message: null,
      created_at: new Date(Date.now() - 10 * 60_000).toISOString(),
    },
    {
      id: 'bkp-2',
      project_id: 'proj-2',
      project_name: 'api-pagamentos',
      file_name: 'api-pagamentos_2026-12-24_11-15.zip',
      drive_file_id: 'mock-drive-2',
      drive_web_link: 'https://drive.google.com',
      size_bytes: Math.round(11.2 * 1024 * 1024),
      duration_ms: 8100,
      status: 'Completed',
      error_message: null,
      created_at: new Date(Date.now() - 60 * 60_000).toISOString(),
    },
    {
      id: 'bkp-3',
      project_id: 'proj-4',
      project_name: 'bot-discord',
      file_name: 'bot-discord_2026-12-23_22-00.zip',
      drive_file_id: 'mock-drive-3',
      drive_web_link: 'https://drive.google.com',
      size_bytes: Math.round(2.1 * 1024 * 1024),
      duration_ms: 2300,
      status: 'Completed',
      error_message: null,
      created_at: new Date(Date.now() - 24 * 3_600_000).toISOString(),
    },
    {
      id: 'bkp-4',
      project_id: 'proj-3',
      project_name: 'ml-recomendador',
      file_name: '—',
      drive_file_id: null,
      drive_web_link: null,
      size_bytes: 0,
      duration_ms: 480,
      status: 'SkippedUnchanged',
      error_message: null,
      created_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    },
    {
      id: 'bkp-5',
      project_id: 'proj-5',
      project_name: 'portfolio-2026',
      file_name: 'portfolio-2026_2026-11-24_22-00.zip',
      drive_file_id: 'mock-drive-5',
      drive_web_link: 'https://drive.google.com',
      size_bytes: Math.round(7.4 * 1024 * 1024),
      duration_ms: 6300,
      status: 'Completed',
      error_message: null,
      created_at: new Date(Date.now() - 30 * 86_400_000).toISOString(),
    },
  ],
  settings: {
    monitored_folders: ['D:\\Projetos'],
    respect_gitignore: true,
    global_ignores: [
      'node_modules',
      '.venv',
      'venv',
      'bin',
      'obj',
      'target',
      'dist',
      'build',
      '.next',
      '__pycache__',
      '.git',
      '.env',
      '.env.*',
      '*.pem',
      '*.key',
      '*.p12',
      '*.pfx',
      'credentials.json',
      'client_secret*.json',
    ],
    max_versions: 5,
    compression: 'Balanced',
    drive_root_folder_name: 'BugCloud',
    auto_check_updates: true,
    update_feed_url: 'https://api.github.com/repos/BugLocker2077/BugCloud/releases/latest',
  },
  schedule: {
    enabled: true,
    frequency: 'Daily',
    time_hhmm: '22:00',
    weekday: 1,
    interval_hours: 6,
    skip_unchanged: true,
    start_with_windows: false,
    minimize_to_tray: true,
    notify_on_complete: true,
    last_run_at: new Date(Date.now() - 12 * 3_600_000).toISOString(),
  },
  drive_account: {
    connected: false,
    email: null,
    client_id: '',
    has_client_secret: false,
  },
  last_seen_version: null,
};

export async function getAppData(): Promise<PersistedStore> {
  if (!isTauri()) return structuredClone(MOCK_STORE);
  return invoke<PersistedStore>('get_app_data');
}

export async function scanFolders(): Promise<Project[]> {
  if (!isTauri()) return structuredClone(MOCK_STORE.projects);
  return invoke<Project[]>('scan_folders');
}

export async function addMonitoredFolder(folderPath: string): Promise<PersistedStore> {
  if (!isTauri()) {
    if (!MOCK_STORE.settings.monitored_folders.includes(folderPath)) {
      MOCK_STORE.settings.monitored_folders.push(folderPath);
    }
    return structuredClone(MOCK_STORE);
  }
  return invoke<PersistedStore>('add_monitored_folder', { folderPath });
}

export async function removeMonitoredFolder(folderPath: string): Promise<PersistedStore> {
  if (!isTauri()) {
    MOCK_STORE.settings.monitored_folders = MOCK_STORE.settings.monitored_folders.filter(
      (f) => f !== folderPath,
    );
    return structuredClone(MOCK_STORE);
  }
  return invoke<PersistedStore>('remove_monitored_folder', { folderPath });
}

export async function updateProject(update: ProjectUpdate): Promise<Project> {
  if (!isTauri()) {
    const idx = MOCK_STORE.projects.findIndex((p) => p.id === update.id);
    if (idx === -1) throw new Error('Projeto não encontrado');
    MOCK_STORE.projects[idx] = { ...MOCK_STORE.projects[idx], ...update };
    return structuredClone(MOCK_STORE.projects[idx]);
  }
  return invoke<Project>('update_project', { update });
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  if (!isTauri()) {
    MOCK_STORE.settings = structuredClone(settings);
    return settings;
  }
  return invoke<AppSettings>('save_settings', { settings });
}

export async function saveSchedule(schedule: ScheduleConfig): Promise<ScheduleConfig> {
  if (!isTauri()) {
    MOCK_STORE.schedule = structuredClone(schedule);
    return schedule;
  }
  return invoke<ScheduleConfig>('save_schedule', { schedule });
}

export async function saveDriveCredentials(
  clientId: string,
  clientSecret?: string,
): Promise<DriveAccount> {
  if (!isTauri()) {
    MOCK_STORE.drive_account = {
      ...MOCK_STORE.drive_account,
      client_id: clientId,
      has_client_secret: Boolean(clientSecret) || MOCK_STORE.drive_account.has_client_secret,
    };
    return structuredClone(MOCK_STORE.drive_account);
  }
  return invoke<DriveAccount>('save_drive_credentials', {
    clientId,
    clientSecret: clientSecret || null,
  });
}

export async function startGoogleOAuth(
  clientId: string,
  clientSecret?: string,
): Promise<DriveAccount> {
  if (!isTauri()) {
    MOCK_STORE.drive_account = {
      connected: true,
      email: 'dev@exemplo.com',
      client_id: clientId,
      has_client_secret: true,
    };
    return structuredClone(MOCK_STORE.drive_account);
  }
  return invoke<DriveAccount>('start_google_oauth', {
    clientId,
    clientSecret: clientSecret || null,
  });
}

export async function testDriveConnection(): Promise<string> {
  if (!isTauri()) return 'Modo preview — execute no app desktop para testar OAuth real.';
  return invoke<string>('test_drive_connection');
}

export async function disconnectDrive(): Promise<DriveAccount> {
  if (!isTauri()) {
    MOCK_STORE.drive_account = { ...MOCK_STORE.drive_account, connected: false, email: null };
    return structuredClone(MOCK_STORE.drive_account);
  }
  return invoke<DriveAccount>('disconnect_drive');
}

export async function backupProject(projectId: string): Promise<BackupRecord> {
  if (!isTauri()) {
    throw new Error('Execute via Tauri desktop (npm.cmd run tauri dev) para fazer backup real.');
  }
  return invoke<BackupRecord>('backup_project', { projectId });
}

export async function backupAllProjects(): Promise<BackupRecord[]> {
  if (!isTauri()) {
    throw new Error('Execute via Tauri desktop (npm.cmd run tauri dev) para fazer backup real.');
  }
  return invoke<BackupRecord[]>('backup_all_projects');
}

export async function restoreBackup(backupId: string, targetDir: string): Promise<void> {
  if (!isTauri()) throw new Error('Disponível no app desktop Tauri.');
  return invoke<void>('restore_backup', { backupId, targetDir });
}

export async function deleteBackup(backupId: string): Promise<void> {
  if (!isTauri()) {
    MOCK_STORE.backups = MOCK_STORE.backups.filter((b) => b.id !== backupId);
    return;
  }
  return invoke<void>('delete_backup', { backupId });
}

export async function openInExplorer(path: string): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>('open_in_explorer', { path });
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!isTauri()) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  await openUrl(url);
}

export async function pickFolder(title = 'Selecionar pasta'): Promise<string | null> {
  if (!isTauri()) return null;
  const selected = await openDialog({ directory: true, multiple: false, title });
  return typeof selected === 'string' ? selected : null;
}

export async function onBackupProgress(
  callback: (payload: BackupProgressPayload) => void,
): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<BackupProgressPayload>('backup-progress', (event) => callback(event.payload));
}

export async function getAppVersion(): Promise<string> {
  if (!isTauri()) return '0.1.0';
  return invoke<string>('get_app_version');
}

export async function markVersionSeen(version: string): Promise<void> {
  if (!isTauri()) {
    MOCK_STORE.last_seen_version = version;
    return;
  }
  return invoke<void>('mark_version_seen', { version });
}

export async function checkForUpdates(): Promise<UpdateInfo> {
  if (!isTauri()) {
    return {
      current_version: '0.1.0',
      latest_version: '0.1.0',
      has_update: false,
      notes: '',
      published_at: null,
      download_url: null,
      release_page_url: null,
    };
  }
  return invoke<UpdateInfo>('check_for_updates');
}

export async function installUpdate(downloadUrl: string, version: string): Promise<string> {
  if (!isTauri()) throw new Error('Disponível no app desktop Tauri.');
  return invoke<string>('install_update', { downloadUrl, version });
}
