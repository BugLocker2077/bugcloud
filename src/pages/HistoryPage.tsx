import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  HardDrive,
  History,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { formatBytes, formatDateTime, formatDuration } from '../lib/format';
import type { BackupRecord, BackupStatus } from '../types';
import { BackupStatusBadge } from '../components/Badges';

interface HistoryPageProps {
  backups: BackupRecord[];
  maxVersions: number;
  onOpenDriveLink: (url: string) => Promise<void>;
  onRestoreBackup: (backup: BackupRecord) => Promise<void>;
  onDeleteBackup: (backup: BackupRecord) => Promise<void>;
}

export function HistoryPage({
  backups,
  maxVersions,
  onOpenDriveLink,
  onRestoreBackup,
  onDeleteBackup,
}: HistoryPageProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | BackupStatus>('Todos');
  const [projectFilter, setProjectFilter] = useState<string>('Todos');

  const projects = useMemo(() => {
    const s = new Set<string>();
    backups.forEach((b) => s.add(b.project_name));
    return Array.from(s).sort();
  }, [backups]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return backups.filter((b) => {
      if (statusFilter !== 'Todos' && b.status !== statusFilter) return false;
      if (projectFilter !== 'Todos' && b.project_name !== projectFilter) return false;
      if (!q) return true;
      return (
        b.project_name.toLowerCase().includes(q) ||
        b.file_name.toLowerCase().includes(q)
      );
    });
  }, [backups, query, statusFilter, projectFilter]);

  const stats = useMemo(() => {
    const completed = backups.filter((b) => b.status === 'Completed');
    const errors = backups.filter((b) => b.status === 'Error');
    const totalBytes = completed.reduce((acc, b) => acc + b.size_bytes, 0);
    const totalRelevant = completed.length + errors.length;
    const rate = totalRelevant > 0 ? Math.round((completed.length / totalRelevant) * 100) : 100;
    return {
      totalCount: completed.length,
      totalBytes,
      successRate: rate,
    };
  }, [backups]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="flex h-[68px] shrink-0 items-center justify-between border-b border-[#464555]/40 px-6">
        <div>
          <h1 className="font-display text-[22px] font-semibold text-[#DAE2FD]">
            Histórico de Backups
          </h1>
          <p className="text-[12px] text-[#918FA1]">
            Acompanhe envios realizados, espaço ocupado e restaure versões direto do Google Drive
          </p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        {/* KPIs */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-4">
            <div className="flex items-center justify-between text-[12px] text-[#918FA1]">
              <span>Backups concluídos</span>
              <History className="h-4 w-4 text-[#ADC6FF]" />
            </div>
            <div className="font-mono-tabular mt-2 text-[26px] font-bold text-[#DAE2FD]">
              {stats.totalCount}
            </div>
          </div>

          <div className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-4">
            <div className="flex items-center justify-between text-[12px] text-[#918FA1]">
              <span>Espaço usado no Drive</span>
              <HardDrive className="h-4 w-4 text-[#4CD7F6]" />
            </div>
            <div className="font-mono-tabular mt-2 text-[26px] font-bold text-[#DAE2FD]">
              {formatBytes(stats.totalBytes)}
            </div>
          </div>

          <div className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-4">
            <div className="flex items-center justify-between text-[12px] text-[#918FA1]">
              <span>Taxa de sucesso</span>
              <CheckCircle2 className="h-4 w-4 text-[#4EDEA3]" />
            </div>
            <div className="font-mono-tabular mt-2 text-[26px] font-bold text-[#4EDEA3]">
              {stats.successRate}%
            </div>
          </div>

          <div className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-4">
            <div className="flex items-center justify-between text-[12px] text-[#918FA1]">
              <span>Política de retenção</span>
              <ShieldCheck className="h-4 w-4 text-[#C3C0FF]" />
            </div>
            <div className="mt-2 text-[18px] font-semibold text-[#DAE2FD]">
              Últimas {maxVersions} versões
            </div>
            <div className="text-[12px] text-[#918FA1]">por projeto no Google Drive</div>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#918FA1]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por projeto ou nome do arquivo .zip..."
              className="w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] py-2 pl-9 pr-3 text-[13px] text-[#DAE2FD] placeholder-[#918FA1]/70 outline-none focus:border-[#4F46E5]"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[12px] text-[#C7C4D8] outline-none focus:border-[#4F46E5]"
          >
            <option value="Todos">Projeto: Todos</option>
            {projects.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'Todos' | BackupStatus)}
            className="rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[12px] text-[#C7C4D8] outline-none focus:border-[#4F46E5]"
          >
            <option value="Todos">Status: Todos</option>
            <option value="Completed">Concluído</option>
            <option value="InProgress">Em andamento</option>
            <option value="SkippedUnchanged">Sem alterações</option>
            <option value="Error">Erro</option>
          </select>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-[12px] border border-[#464555]/50 bg-[#131B2E]">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#464555]/50 bg-[#060E20]/70 text-[12px] font-medium text-[#918FA1]">
                <th className="px-4 py-3">Projeto</th>
                <th className="px-4 py-3">Arquivo</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3 text-right">Tamanho</th>
                <th className="px-4 py-3 text-right">Duração</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#464555]/30">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#918FA1]">
                    Nenhum registro encontrado.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <tr
                    key={b.id}
                    className="transition-colors duration-100 hover:bg-[#222A3D]/50"
                  >
                    <td className="px-4 py-3 font-medium text-[#DAE2FD]">{b.project_name}</td>
                    <td className="font-mono-tabular px-4 py-3 text-[12px] text-[#C7C4D8]">
                      {b.file_name}
                      {b.error_message && (
                        <div className="mt-0.5 text-[12px] text-[#FFB4AB]">{b.error_message}</div>
                      )}
                    </td>
                    <td className="font-mono-tabular px-4 py-3 text-[12px] text-[#918FA1]">
                      {formatDateTime(b.created_at)}
                    </td>
                    <td className="font-mono-tabular px-4 py-3 text-right text-[#DAE2FD]">
                      {b.size_bytes > 0 ? formatBytes(b.size_bytes) : '—'}
                    </td>
                    <td className="font-mono-tabular px-4 py-3 text-right text-[#918FA1]">
                      {formatDuration(b.duration_ms)}
                    </td>
                    <td className="px-4 py-3">
                      <BackupStatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {b.drive_web_link && (
                          <button
                            type="button"
                            onClick={() => void onOpenDriveLink(b.drive_web_link!)}
                            title="Abrir no Google Drive"
                            className="rounded-[6px] border border-[#464555]/50 bg-[#171F33] p-1.5 text-[#C7C4D8] hover:border-[#4CD7F6]/60 hover:text-[#4CD7F6]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {b.drive_file_id && (
                          <button
                            type="button"
                            onClick={() => void onRestoreBackup(b)}
                            title="Restaurar"
                            className="rounded-[6px] border border-[#464555]/50 bg-[#171F33] p-1.5 text-[#C7C4D8] hover:border-[#4F46E5]/60 hover:text-[#ADC6FF]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeleteBackup(b)}
                          title="Excluir"
                          className="rounded-[6px] border border-[#464555]/50 bg-[#171F33] p-1.5 text-[#C7C4D8] hover:border-[#FFB4AB]/60 hover:text-[#FFB4AB]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
