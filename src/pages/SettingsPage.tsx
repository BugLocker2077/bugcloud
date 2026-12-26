import { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  FolderPlus,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unplug,
} from 'lucide-react';
import type { AppSettings, CompressionLevel, DriveAccount, Project, UpdateInfo } from '../types';

interface SettingsPageProps {
  settings: AppSettings;
  driveAccount: DriveAccount;
  projects: Project[];
  scanning: boolean;
  appVersion: string;
  updateInfo: UpdateInfo | null;
  checkingUpdate: boolean;
  onAddFolder: () => Promise<void>;
  onRemoveFolder: (folder: string) => Promise<void>;
  onScan: () => Promise<void>;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onSaveCredentials: (clientId: string, clientSecret?: string) => Promise<void>;
  onConnectDrive: (clientId: string, clientSecret?: string) => Promise<void>;
  onTestDrive: () => Promise<void>;
  onDisconnectDrive: () => Promise<void>;
  onCheckUpdates: () => Promise<void>;
  onOpenChangelog: () => void;
}

export function SettingsPage({
  settings,
  driveAccount,
  projects,
  scanning,
  appVersion,
  updateInfo,
  checkingUpdate,
  onAddFolder,
  onRemoveFolder,
  onScan,
  onSaveSettings,
  onSaveCredentials,
  onConnectDrive,
  onTestDrive,
  onDisconnectDrive,
  onCheckUpdates,
  onOpenChangelog,
}: SettingsPageProps) {
  const [clientId, setClientId] = useState(driveAccount.client_id);
  const [clientSecret, setClientSecret] = useState('');
  const [newPattern, setNewPattern] = useState('');
  const [feedUrl, setFeedUrl] = useState(settings.update_feed_url);
  const [connecting, setConnecting] = useState(false);

  const handleAddPattern = () => {
    const clean = newPattern.trim();
    if (!clean || settings.global_ignores.includes(clean)) return;
    setNewPattern('');
    void onSaveSettings({
      ...settings,
      global_ignores: [...settings.global_ignores, clean],
    });
  };

  const handleConnect = async () => {
    setConnecting(true);
    try {
      await onConnectDrive(clientId, clientSecret || undefined);
      setClientSecret('');
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="flex h-[68px] shrink-0 items-center justify-between border-b border-[#464555]/40 px-6">
        <div>
          <h1 className="font-display text-[22px] font-semibold text-[#DAE2FD]">Configurações</h1>
          <p className="text-[12px] text-[#918FA1]">
            Pastas monitoradas, integração Google Drive OAuth 2.0, exclusões globais e retenção
          </p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-4xl space-y-6">
          {/* Monitored folders */}
          <section className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[16px] font-semibold text-[#DAE2FD]">
                  Pastas Monitoradas
                </h2>
                <p className="text-[12px] text-[#918FA1]">
                  O BugCloud escaneia cada subpasta como um projeto independente.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => void onScan()}
                  className="flex items-center gap-1.5 rounded-[8px] border border-[#464555] bg-[#171F33] px-3 py-1.5 text-[12px] font-medium text-[#DAE2FD] hover:bg-[#222A3D] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
                  Escanear agora
                </button>
                <button
                  type="button"
                  onClick={() => void onAddFolder()}
                  className="flex items-center gap-1.5 rounded-[8px] bg-[#4F46E5] px-3 py-1.5 text-[12px] font-semibold text-[#DAD7FF] glow-primary hover:bg-[#5B52EE]"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  Adicionar pasta
                </button>
              </div>
            </div>

            {settings.monitored_folders.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-[#464555] bg-[#0B1326] p-5 text-center text-[13px] text-[#918FA1]">
                Nenhuma pasta adicionada. Clique em <strong>Adicionar pasta</strong> para escolher
                por exemplo <code className="font-mono-tabular text-[#4CD7F6]">D:\Projetos</code>.
              </div>
            ) : (
              <div className="space-y-2">
                {settings.monitored_folders.map((folder) => {
                  const count = projects.filter(
                    (p) => p.root_folder.toLowerCase() === folder.toLowerCase(),
                  ).length;
                  return (
                    <div
                      key={folder}
                      className="flex items-center justify-between rounded-[8px] border border-[#464555]/40 bg-[#060E20] px-4 py-3"
                    >
                      <div>
                        <div className="font-mono-tabular text-[13px] text-[#DAE2FD]">
                          {folder}
                        </div>
                        <div className="text-[12px] text-[#918FA1]">
                          {count} projeto(s) detectado(s)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onRemoveFolder(folder)}
                        className="rounded-[6px] p-1.5 text-[#918FA1] hover:bg-[#222A3D] hover:text-[#FFB4AB]"
                        title="Remover pasta"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Google Drive integration */}
          <section className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#0566D9]/25 text-[#ADC6FF]">
                  <Cloud className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-[16px] font-semibold text-[#DAE2FD]">
                    Integração Google Drive
                  </h2>
                  <p className="text-[12px] text-[#918FA1]">
                    Upload resumível direto para a sua conta pessoal via OAuth 2.0 Desktop.
                  </p>
                </div>
              </div>

              {driveAccount.connected ? (
                <div className="flex items-center gap-2 rounded-full border border-[#4EDEA3]/30 bg-[#005236]/50 px-3 py-1 text-[12px] font-medium text-[#6FFBBE]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Conectado: {driveAccount.email}
                </div>
              ) : (
                <div className="rounded-full border border-[#FFB95F]/30 bg-[#653E00]/50 px-3 py-1 text-[12px] font-medium text-[#FFDDB8]">
                  Não conectado
                </div>
              )}
            </div>

            {/* 3-step quick guide */}
            <div className="mb-4 rounded-[10px] border border-[#464555]/40 bg-[#0B1326] p-3.5 text-[12px] text-[#C7C4D8]">
              <div className="mb-1.5 font-semibold text-[#ADC6FF]">
                Passo a passo rápido (Google Cloud Console)
              </div>
              <ol className="list-decimal space-y-1 pl-4 text-[#918FA1]">
                <li>
                  Crie um projeto gratuito no Google Cloud Console e ative a{' '}
                  <span className="text-[#DAE2FD]">Google Drive API</span>.
                </li>
                <li>
                  Em <span className="text-[#DAE2FD]">Credenciais</span>, crie um{' '}
                  <span className="text-[#DAE2FD]">ID do cliente OAuth (App para computador)</span>.
                </li>
                <li>
                  Cole abaixo o Client ID e Client Secret e clique em{' '}
                  <span className="text-[#DAE2FD]">Conectar Google Drive</span>.
                </li>
              </ol>
              <div className="mt-2.5 flex flex-col gap-1.5 text-[12px]">
                <div className="flex items-center gap-1.5 text-[#4EDEA3]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  Client Secret e tokens ficam criptografados no Windows Credential Manager.
                </div>
                <div className="text-[#918FA1]">
                  Permissão mínima: apenas o escopo{' '}
                  <code className="font-mono-tabular text-[#4CD7F6]">
                    https://www.googleapis.com/auth/drive.file
                  </code>{' '}
                  (o app só acessa arquivos e pastas criados por ele).
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#C7C4D8]">
                  Client ID
                </label>
                <input
                  type="text"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="xxxx.apps.googleusercontent.com"
                  className="font-mono-tabular w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[12px] text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#C7C4D8]">
                  Client Secret{' '}
                  {driveAccount.has_client_secret && (
                    <span className="text-[#4EDEA3]">(salvo com segurança)</span>
                  )}
                </label>
                <input
                  type="password"
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder={
                    driveAccount.has_client_secret
                      ? '•••••••• (deixe em branco para manter)'
                      : 'GOCSPX-...'
                  }
                  className="font-mono-tabular w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[12px] text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={connecting || !clientId.trim()}
                onClick={() => void handleConnect()}
                className="flex items-center gap-1.5 rounded-[8px] bg-[#4F46E5] px-4 py-2 text-[13px] font-semibold text-[#DAD7FF] glow-primary hover:bg-[#5B52EE] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {connecting ? 'Aguardando navegador...' : 'Conectar Google Drive'}
              </button>
              <button
                type="button"
                onClick={() => void onSaveCredentials(clientId, clientSecret || undefined)}
                className="rounded-[8px] border border-[#464555] bg-[#171F33] px-3 py-2 text-[12px] font-medium text-[#DAE2FD] hover:bg-[#222A3D]"
              >
                Salvar credenciais
              </button>
              {driveAccount.connected && (
                <>
                  <button
                    type="button"
                    onClick={() => void onTestDrive()}
                    className="rounded-[8px] border border-[#464555] bg-[#171F33] px-3 py-2 text-[12px] font-medium text-[#4EDEA3] hover:bg-[#222A3D]"
                  >
                    Testar conexão
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDisconnectDrive()}
                    className="flex items-center gap-1.5 rounded-[8px] border border-[#FFB4AB]/30 bg-[#93000A]/30 px-3 py-2 text-[12px] font-medium text-[#FFB4AB] hover:bg-[#93000A]/50"
                  >
                    <Unplug className="h-3.5 w-3.5" />
                    Desconectar
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Global ignore rules */}
          <section className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-5">
            <div className="mb-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <ShieldBan className="h-4 w-4 text-[#4CD7F6]" />
                <h2 className="font-display text-[16px] font-semibold text-[#DAE2FD]">
                  Regras Globais de Exclusão
                </h2>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#C7C4D8]">
                <input
                  type="checkbox"
                  checked={settings.respect_gitignore}
                  onChange={(e) =>
                    void onSaveSettings({ ...settings, respect_gitignore: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#4F46E5]"
                />
                Respeitar <code className="font-mono-tabular text-[#4CD7F6]">.gitignore</code> de
                cada projeto
              </label>
            </div>

            <div className="mb-3 flex flex-wrap gap-2">
              {settings.global_ignores.map((pat) => (
                <span
                  key={pat}
                  className="font-mono-tabular inline-flex items-center gap-1.5 rounded-[6px] border border-[#464555]/60 bg-[#060E20] px-2.5 py-1 text-[12px] text-[#DAE2FD]"
                >
                  {pat}
                  <button
                    type="button"
                    onClick={() =>
                      void onSaveSettings({
                        ...settings,
                        global_ignores: settings.global_ignores.filter((i) => i !== pat),
                      })
                    }
                    className="text-[#918FA1] hover:text-[#FFB4AB]"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>

            <div className="mb-3 rounded-[10px] border border-[#4EDEA3]/25 bg-[#005236]/20 p-3 text-[12px] leading-relaxed text-[#C7C4D8]">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#6FFBBE]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                Boas práticas de segurança
              </div>
              <ul className="list-disc space-y-1 pl-4 text-[#C7C4D8]/90">
                <li>
                  Tokens de login e credenciais ficam apenas no seu PC (Windows Credential Manager)
                  — nunca coloque o JSON do Google em repositórios públicos.
                </li>
                <li>
                  Arquivos sensíveis (<code className="font-mono-tabular text-[#4CD7F6]">.env</code>
                  , <code className="font-mono-tabular text-[#4CD7F6]">.env.*</code>,{' '}
                  <code className="font-mono-tabular text-[#4CD7F6]">*.key</code>,{' '}
                  <code className="font-mono-tabular text-[#4CD7F6]">*.pem</code>,{' '}
                  <code className="font-mono-tabular text-[#4CD7F6]">client_secret*.json</code>)
                  são ignorados por padrão. Mantenha a pasta de backup privada no Google Drive.
                </li>
              </ul>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newPattern}
                onChange={(e) => setNewPattern(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddPattern()}
                placeholder="Adicionar padrão (ex: *.tmp, coverage, .cache)"
                className="font-mono-tabular flex-1 rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[12px] text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
              />
              <button
                type="button"
                onClick={handleAddPattern}
                className="flex items-center gap-1.5 rounded-[8px] border border-[#464555] bg-[#171F33] px-3 py-2 text-[12px] font-medium text-[#DAE2FD] hover:bg-[#222A3D]"
              >
                <Plus className="h-4 w-4" />
                Adicionar
              </button>
            </div>
          </section>

          {/* Retention & Compression */}
          <section className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-5">
            <h2 className="font-display mb-4 text-[16px] font-semibold text-[#DAE2FD]">
              Retenção e Armazenamento
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">
                  Versões mantidas por projeto
                </label>
                <select
                  value={settings.max_versions}
                  onChange={(e) =>
                    void onSaveSettings({ ...settings, max_versions: Number(e.target.value) })
                  }
                  className="w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[13px] text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
                >
                  <option value={3}>Últimas 3 versões</option>
                  <option value={5}>Últimas 5 versões</option>
                  <option value={10}>Últimas 10 versões</option>
                  <option value={20}>Últimas 20 versões</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">
                  Nível de compactação (.zip)
                </label>
                <select
                  value={settings.compression}
                  onChange={(e) =>
                    void onSaveSettings({
                      ...settings,
                      compression: e.target.value as CompressionLevel,
                    })
                  }
                  className="w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[13px] text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
                >
                  <option value="Fast">Rápida</option>
                  <option value="Balanced">Balanceada</option>
                  <option value="Max">Máxima</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">
                  Pasta raiz no Google Drive
                </label>
                <input
                  type="text"
                  value={settings.drive_root_folder_name}
                  onChange={(e) =>
                    void onSaveSettings({ ...settings, drive_root_folder_name: e.target.value })
                  }
                  className="font-mono-tabular w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[13px] text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
                />
              </div>
            </div>
          </section>

          {/* Updates & Changelog */}
          <section className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[16px] font-semibold text-[#DAE2FD]">
                  Atualizações e Novidades
                </h2>
                <p className="font-mono-tabular text-[12px] text-[#918FA1]">
                  Versão instalada: v{appVersion}
                  {updateInfo?.has_update && (
                    <span className="ml-2 text-[#4CD7F6]">
                      • Nova versão v{updateInfo.latest_version} disponível
                    </span>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onOpenChangelog}
                  className="flex items-center gap-1.5 rounded-[8px] border border-[#464555] bg-[#171F33] px-3 py-1.5 text-[12px] font-medium text-[#DAE2FD] hover:bg-[#222A3D]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#C3C0FF]" />
                  Ver novidades
                </button>
                <button
                  type="button"
                  disabled={checkingUpdate}
                  onClick={() => void onCheckUpdates()}
                  className="flex items-center gap-1.5 rounded-[8px] bg-[#4F46E5] px-3 py-1.5 text-[12px] font-semibold text-[#DAD7FF] glow-primary hover:bg-[#5B52EE] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  Verificar agora
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#C7C4D8]">
                <input
                  type="checkbox"
                  checked={settings.auto_check_updates}
                  onChange={(e) =>
                    void onSaveSettings({ ...settings, auto_check_updates: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#4F46E5]"
                />
                Verificar atualizações automaticamente ao abrir o app
              </label>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">
                  URL de atualizações (GitHub Releases API ou latest.json)
                </label>
                <input
                  type="url"
                  value={feedUrl}
                  onChange={(e) => setFeedUrl(e.target.value)}
                  onBlur={() => {
                    if (feedUrl !== settings.update_feed_url) {
                      void onSaveSettings({ ...settings, update_feed_url: feedUrl.trim() });
                    }
                  }}
                  placeholder="https://api.github.com/repos/BugLocker2077/BugCloud/releases/latest"
                  className="font-mono-tabular w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[12px] text-[#DAE2FD] placeholder-[#918FA1]/60 outline-none focus:border-[#4F46E5]"
                />
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
