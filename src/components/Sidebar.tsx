import {
  Clock,
  FolderGit2,
  FolderOpen,
  History,
  Settings,
} from 'lucide-react';
import bugcloudLogo from '../assets/logo.svg';
import { formatNextRunLabel } from '../lib/format';
import type { DriveAccount, NavRoute, ScheduleConfig } from '../types';

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  projectCount: number;
  monitoredFolders: string[];
  driveAccount: DriveAccount;
  schedule: ScheduleConfig;
  appVersion: string;
  hasUpdate: boolean;
  onOpenChangelog: () => void;
}

const NAV_ITEMS: { id: NavRoute; label: string; icon: typeof FolderGit2 }[] = [
  { id: 'projects', label: 'Projetos', icon: FolderGit2 },
  { id: 'history', label: 'Histórico de Backups', icon: History },
  { id: 'schedule', label: 'Agendamento', icon: Clock },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export function Sidebar({
  activeRoute,
  onNavigate,
  projectCount,
  monitoredFolders,
  driveAccount,
  schedule,
  appVersion,
  hasUpdate,
  onOpenChangelog,
}: SidebarProps) {
  const primaryFolder = monitoredFolders[0] ?? 'Nenhuma pasta configurada';

  return (
    <aside className="flex h-full w-[240px] shrink-0 flex-col border-r border-[#464555]/50 bg-[#060E20]">
      {/* Brand mark */}
      <div className="flex h-[64px] shrink-0 items-center gap-3 border-b border-[#464555]/40 px-4">
        <img
          src={bugcloudLogo}
          alt="BugCloud"
          className="h-9 w-9 shrink-0 rounded-[10px] glow-primary"
        />
        <div>
          <div className="font-display text-[17px] font-bold tracking-tight text-[#DAE2FD]">
            BugCloud
          </div>
          <div className="text-[12px] leading-tight text-[#918FA1]">Backup local → Drive</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`group flex w-full items-center justify-between rounded-[8px] px-3 py-2.5 text-[13px] font-medium transition-all duration-100 ${
                active
                  ? 'border border-[#4F46E5]/50 bg-[#4F46E5]/20 text-[#DAE2FD] shadow-[0_0_12px_rgba(79,70,229,0.18)]'
                  : 'border border-transparent text-[#C7C4D8] hover:bg-[#131B2E] hover:text-[#DAE2FD]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 ${active ? 'text-[#C3C0FF]' : 'text-[#918FA1] group-hover:text-[#ADC6FF]'}`}
                />
                {item.label}
              </span>
              {item.id === 'projects' && (
                <span className="font-mono-tabular rounded-[4px] bg-[#171F33] px-1.5 py-0.5 text-[12px] text-[#ADC6FF]">
                  {projectCount}
                </span>
              )}
            </button>
          );
        })}

        {/* Monitored folder chip */}
        <div className="pt-4">
          <div className="px-3 pb-2 text-[12px] font-medium uppercase tracking-wider text-[#918FA1]">
            Pasta monitorada
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="flex w-full items-center gap-2 rounded-[8px] border border-[#464555]/50 bg-[#131B2E] px-3 py-2 text-left transition-colors duration-100 hover:border-[#4F46E5]/50 hover:bg-[#171F33]"
            title={primaryFolder}
          >
            <FolderOpen className="h-4 w-4 shrink-0 text-[#4CD7F6]" />
            <div className="min-w-0 flex-1">
              <div className="font-mono-tabular truncate text-[12px] text-[#DAE2FD]">
                {primaryFolder}
              </div>
              {monitoredFolders.length > 1 && (
                <div className="text-[12px] text-[#918FA1]">
                  +{monitoredFolders.length - 1} pasta(s)
                </div>
              )}
            </div>
          </button>
        </div>
      </nav>

      {/* Bottom status cards */}
      <div className="shrink-0 space-y-2 border-t border-[#464555]/40 p-2.5">
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="flex w-full items-center gap-2.5 rounded-[10px] border border-[#464555]/50 bg-[#131B2E] px-3 py-2 text-left transition-colors hover:bg-[#171F33]"
        >
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              driveAccount.connected
                ? 'bg-[#4EDEA3] shadow-[0_0_8px_rgba(78,222,163,0.6)]'
                : 'bg-[#FFB95F]'
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-medium text-[#DAE2FD]">
              {driveAccount.connected ? 'Google Drive conectado' : 'Drive desconectado'}
            </div>
            <div className="truncate text-[12px] text-[#918FA1]">
              {driveAccount.connected ? driveAccount.email : 'Clique para configurar'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('schedule')}
          className="flex w-full items-center justify-between rounded-[10px] border border-[#464555]/40 bg-[#131B2E]/60 px-3 py-2 text-left transition-colors hover:bg-[#171F33]"
        >
          <div>
            <div className="text-[12px] text-[#918FA1]">Próximo backup</div>
            <div className="font-mono-tabular text-[12px] font-medium text-[#ADC6FF]">
              {formatNextRunLabel(schedule)}
            </div>
          </div>
          <Clock className="h-4 w-4 text-[#918FA1]" />
        </button>

        <button
          type="button"
          onClick={onOpenChangelog}
          className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-1.5 text-[12px] text-[#918FA1] transition-colors hover:bg-[#131B2E] hover:text-[#DAE2FD]"
        >
          <span className="font-mono-tabular">v{appVersion}</span>
          <span className="flex items-center gap-1.5">
            {hasUpdate ? (
              <>
                <span className="h-2 w-2 rounded-full bg-[#4CD7F6] shadow-[0_0_8px_rgba(76,215,246,0.75)]" />
                <span className="font-medium text-[#4CD7F6]">Atualizar</span>
              </>
            ) : (
              <span>Novidades</span>
            )}
          </span>
        </button>
      </div>
    </aside>
  );
}
