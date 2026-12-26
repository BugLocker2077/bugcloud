import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ChangelogModal } from './components/ChangelogModal';
import { Sidebar } from './components/Sidebar';
import { APP_VERSION } from './data/changelog';
import {
  addMonitoredFolder,
  backupAllProjects,
  backupProject,
  checkForUpdates,
  deleteBackup,
  disconnectDrive,
  getAppData,
  getAppVersion,
  installUpdate,
  markVersionSeen,
  onBackupProgress,
  openExternalUrl,
  openInExplorer,
  pickFolder,
  removeMonitoredFolder,
  restoreBackup,
  saveDriveCredentials,
  saveSchedule,
  saveSettings,
  scanFolders,
  startGoogleOAuth,
  testDriveConnection,
  updateProject,
} from './lib/tauri';
import { HistoryPage } from './pages/HistoryPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { SchedulePage } from './pages/SchedulePage';
import { SettingsPage } from './pages/SettingsPage';
import type {
  AppSettings,
  BackupProgressPayload,
  BackupRecord,
  NavRoute,
  PersistedStore,
  ProjectUpdate,
  ScheduleConfig,
  UpdateInfo,
  ViewMode,
} from './types';

interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export function App() {
  const [store, setStore] = useState<PersistedStore | null>(null);
  const [activeRoute, setActiveRoute] = useState<NavRoute>('projects');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [progressMap, setProgressMap] = useState<Record<string, BackupProgressPayload>>({});
  const [scanning, setScanning] = useState(false);
  const [backingUpAll, setBackingUpAll] = useState(false);
  const [appVersion, setAppVersion] = useState(APP_VERSION);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [showChangelog, setShowChangelog] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const initCheckedRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastIdRef = useRef(1);

  const pushToast = useCallback((kind: Toast['kind'], text: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const data = await getAppData();
      setStore(data);
    } catch (err) {
      pushToast('error', `Erro ao carregar dados: ${String(err)}`);
    }
  }, [pushToast]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // Show startup changelog once per version & silently check updates if configured
  useEffect(() => {
    if (!store || initCheckedRef.current) return;
    initCheckedRef.current = true;
    void getAppVersion().then((ver) => {
      setAppVersion(ver);
      if (store.last_seen_version !== ver) {
        setShowChangelog(true);
      }
    });
    if (store.settings.auto_check_updates && store.settings.update_feed_url.trim()) {
      void checkForUpdates()
        .then((info) => {
          setUpdateInfo(info);
          if (info.has_update) {
            pushToast('info', `Nova versão disponível: BugCloud v${info.latest_version}!`);
          }
        })
        .catch(() => {});
    }
  }, [store, pushToast]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void onBackupProgress((payload) => {
      setProgressMap((prev) => ({ ...prev, [payload.project_id]: payload }));
      if (
        payload.stage === 'completed' ||
        payload.stage === 'skipped' ||
        payload.stage === 'error'
      ) {
        void refreshData();
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [refreshData]);

  // Ctrl+K quick search shortcut
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveRoute('projects');
        window.setTimeout(() => searchInputRef.current?.focus(), 20);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const handleScan = async () => {
    setScanning(true);
    try {
      const projects = await scanFolders();
      setStore((prev) => (prev ? { ...prev, projects } : prev));
      pushToast('success', `${projects.length} projeto(s) atualizado(s).`);
    } catch (err) {
      pushToast('error', String(err));
    } finally {
      setScanning(false);
    }
  };

  const handleAddFolder = async () => {
    const folder = await pickFolder('Selecionar pasta raiz de projetos');
    if (!folder) return;
    setScanning(true);
    try {
      const updated = await addMonitoredFolder(folder);
      setStore(updated);
      pushToast('success', `Pasta adicionada e escaneada: ${folder}`);
    } catch (err) {
      pushToast('error', String(err));
    } finally {
      setScanning(false);
    }
  };

  const handleRemoveFolder = async (folder: string) => {
    try {
      const updated = await removeMonitoredFolder(folder);
      setStore(updated);
      pushToast('info', `Pasta removida: ${folder}`);
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleUpdateProject = async (update: ProjectUpdate) => {
    try {
      const updated = await updateProject(update);
      setStore((prev) =>
        prev
          ? {
              ...prev,
              projects: prev.projects.map((p) => (p.id === updated.id ? updated : p)),
            }
          : prev,
      );
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleSaveSettings = async (next: AppSettings) => {
    try {
      const saved = await saveSettings(next);
      setStore((prev) => (prev ? { ...prev, settings: saved } : prev));
      pushToast('success', 'Configurações salvas.');
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleSaveSchedule = async (next: ScheduleConfig) => {
    try {
      const saved = await saveSchedule(next);
      setStore((prev) => (prev ? { ...prev, schedule: saved } : prev));
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleSaveCredentials = async (clientId: string, clientSecret?: string) => {
    try {
      const account = await saveDriveCredentials(clientId, clientSecret);
      setStore((prev) => (prev ? { ...prev, drive_account: account } : prev));
      pushToast('success', 'Credenciais salvas com segurança.');
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleConnectDrive = async (clientId: string, clientSecret?: string) => {
    try {
      const account = await startGoogleOAuth(clientId, clientSecret);
      setStore((prev) => (prev ? { ...prev, drive_account: account } : prev));
      pushToast('success', `Google Drive conectado (${account.email ?? 'OK'}).`);
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleTestDrive = async () => {
    try {
      const msg = await testDriveConnection();
      pushToast('success', `Conexão OK: ${msg}`);
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleDisconnectDrive = async () => {
    try {
      const account = await disconnectDrive();
      setStore((prev) => (prev ? { ...prev, drive_account: account } : prev));
      pushToast('info', 'Conta Google Drive desconectada.');
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleBackupProject = async (projectId: string) => {
    try {
      const rec = await backupProject(projectId);
      await refreshData();
      pushToast('success', `Backup de ${rec.project_name} concluído!`);
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleBackupAll = async () => {
    setBackingUpAll(true);
    try {
      const records = await backupAllProjects();
      await refreshData();
      pushToast('success', `${records.length} projeto(s) processado(s).`);
    } catch (err) {
      pushToast('error', String(err));
    } finally {
      setBackingUpAll(false);
    }
  };

  const handleRestoreBackup = async (backup: BackupRecord) => {
    const dest = await pickFolder(`Escolher pasta para restaurar ${backup.project_name}`);
    if (!dest) return;
    try {
      await restoreBackup(backup.id, dest);
      pushToast('success', `Backup restaurado em ${dest}`);
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleDeleteBackup = async (backup: BackupRecord) => {
    try {
      await deleteBackup(backup.id);
      await refreshData();
      pushToast('info', 'Registro de backup removido.');
    } catch (err) {
      pushToast('error', String(err));
    }
  };

  const handleCloseChangelog = () => {
    setShowChangelog(false);
    void markVersionSeen(appVersion);
    setStore((prev) => (prev ? { ...prev, last_seen_version: appVersion } : prev));
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    try {
      const info = await checkForUpdates();
      setUpdateInfo(info);
      if (info.has_update) {
        setShowChangelog(true);
        pushToast('success', `Nova atualização encontrada: v${info.latest_version}!`);
      } else {
        pushToast('info', `Você já está na versão mais recente (v${info.current_version}).`);
      }
    } catch (err) {
      pushToast('error', String(err));
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleInstallUpdate = async (downloadUrl: string, version: string) => {
    setInstallingUpdate(true);
    try {
      await installUpdate(downloadUrl, version);
      pushToast('success', 'Instalador baixado e iniciado!');
    } catch (err) {
      pushToast('error', String(err));
    } finally {
      setInstallingUpdate(false);
    }
  };

  if (!store) {
    return (
      <div className="flex h-full items-center justify-center bg-[#0B1326] text-[14px] text-[#C7C4D8]">
        Carregando BugCloud...
      </div>
    );
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#0B1326] text-[#DAE2FD]">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        projectCount={store.projects.length}
        monitoredFolders={store.settings.monitored_folders}
        driveAccount={store.drive_account}
        schedule={store.schedule}
        appVersion={appVersion}
        hasUpdate={Boolean(updateInfo?.has_update)}
        onOpenChangelog={() => setShowChangelog(true)}
      />

      <main className="min-w-0 flex-1 overflow-hidden">
        {activeRoute === 'projects' && (
          <ProjectsPage
            projects={store.projects}
            backups={store.backups}
            settings={store.settings}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            progressMap={progressMap}
            scanning={scanning}
            backingUpAll={backingUpAll}
            searchInputRef={searchInputRef}
            onScan={handleScan}
            onBackupAll={handleBackupAll}
            onBackupProject={handleBackupProject}
            onUpdateProject={handleUpdateProject}
            onOpenFolder={openInExplorer}
            onOpenDriveLink={openExternalUrl}
            onRestoreBackup={handleRestoreBackup}
            onDeleteBackup={handleDeleteBackup}
            onGoToSettings={() => setActiveRoute('settings')}
          />
        )}
        {activeRoute === 'history' && (
          <HistoryPage
            backups={store.backups}
            maxVersions={store.settings.max_versions}
            onOpenDriveLink={openExternalUrl}
            onRestoreBackup={handleRestoreBackup}
            onDeleteBackup={handleDeleteBackup}
          />
        )}
        {activeRoute === 'schedule' && (
          <SchedulePage
            schedule={store.schedule}
            projects={store.projects}
            onSaveSchedule={handleSaveSchedule}
            onUpdateProject={handleUpdateProject}
          />
        )}
        {activeRoute === 'settings' && (
          <SettingsPage
            settings={store.settings}
            driveAccount={store.drive_account}
            projects={store.projects}
            scanning={scanning}
            appVersion={appVersion}
            updateInfo={updateInfo}
            checkingUpdate={checkingUpdate}
            onAddFolder={handleAddFolder}
            onRemoveFolder={handleRemoveFolder}
            onScan={handleScan}
            onSaveSettings={handleSaveSettings}
            onSaveCredentials={handleSaveCredentials}
            onConnectDrive={handleConnectDrive}
            onTestDrive={handleTestDrive}
            onDisconnectDrive={handleDisconnectDrive}
            onCheckUpdates={handleCheckUpdates}
            onOpenChangelog={() => setShowChangelog(true)}
          />
        )}
      </main>

      {showChangelog && (
        <ChangelogModal
          currentVersion={appVersion}
          updateInfo={updateInfo}
          installing={installingUpdate}
          onInstallUpdate={handleInstallUpdate}
          onOpenUrl={openExternalUrl}
          onClose={handleCloseChangelog}
        />
      )}

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
          {toasts.map((t) => {
            const Icon =
              t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? AlertCircle : Info;
            const style =
              t.kind === 'success'
                ? 'border-[#4EDEA3]/40 bg-[#005236]/90 text-[#6FFBBE]'
                : t.kind === 'error'
                  ? 'border-[#FFB4AB]/40 bg-[#93000A]/90 text-[#FFDAD6]'
                  : 'border-[#4CD7F6]/40 bg-[#171F33]/95 text-[#DAE2FD]';
            return (
              <div
                key={t.id}
                className={`flex max-w-sm items-center gap-2.5 rounded-[10px] border px-3.5 py-2.5 text-[13px] shadow-lg backdrop-blur ${style}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{t.text}</span>
                <button
                  type="button"
                  onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                  className="opacity-70 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
