import { type RefObject, useMemo, useState } from 'react';
import {
  CloudUpload,
  Columns2,
  FolderOpen,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
} from 'lucide-react';
import { formatBytes, formatRelativeTime } from '../lib/format';
import type {
  AppSettings,
  BackupProgressPayload,
  BackupRecord,
  Project,
  ProjectStatus,
  ProjectUpdate,
  ViewMode,
} from '../types';
import { StackBadge, StatusBadge, TagChip } from '../components/Badges';
import { ProjectInspector } from '../components/ProjectInspector';

interface ProjectsPageProps {
  projects: Project[];
  backups: BackupRecord[];
  settings: AppSettings;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  progressMap: Record<string, BackupProgressPayload>;
  scanning: boolean;
  backingUpAll: boolean;
  searchInputRef: RefObject<HTMLInputElement>;
  onScan: () => Promise<void>;
  onBackupAll: () => Promise<void>;
  onBackupProject: (projectId: string) => Promise<void>;
  onUpdateProject: (update: ProjectUpdate) => Promise<void>;
  onOpenFolder: (path: string) => Promise<void>;
  onOpenDriveLink: (url: string) => Promise<void>;
  onRestoreBackup: (backup: BackupRecord) => Promise<void>;
  onDeleteBackup: (backup: BackupRecord) => Promise<void>;
  onGoToSettings: () => void;
}

export function ProjectsPage({
  projects,
  backups,
  settings,
  viewMode,
  onChangeViewMode,
  progressMap,
  scanning,
  backingUpAll,
  searchInputRef,
  onScan,
  onBackupAll,
  onBackupProject,
  onUpdateProject,
  onOpenFolder,
  onOpenDriveLink,
  onRestoreBackup,
  onDeleteBackup,
  onGoToSettings,
}: ProjectsPageProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | ProjectStatus>('Todos');
  const [stackFilter, setStackFilter] = useState<string>('Todas');
  const [tagFilter, setTagFilter] = useState<string>('Todas');
  const [selectedId, setSelectedId] = useState<string | null>(projects[0]?.id ?? null);

  const allStacks = useMemo(() => {
    const s = new Set<string>();
    projects.forEach((p) => p.stacks.forEach((st) => s.add(st)));
    return Array.from(s).sort();
  }, [projects]);

  const allTags = useMemo(() => {
    const t = new Set<string>();
    projects.forEach((p) => p.tags.forEach((tg) => t.add(tg)));
    return Array.from(t).sort();
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'Todos' && p.status !== statusFilter) return false;
      if (stackFilter !== 'Todas' && !p.stacks.includes(stackFilter)) return false;
      if (tagFilter !== 'Todas' && !p.tags.includes(tagFilter)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.path.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.stacks.some((s) => s.toLowerCase().includes(q)) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [projects, query, statusFilter, stackFilter, tagFilter]);

  const selectedProject =
    filtered.find((p) => p.id === selectedId) ?? filtered[0] ?? null;

  const isBusy = (projectId: string) => {
    const prog = progressMap[projectId];
    return (
      prog &&
      (prog.stage === 'scanning' || prog.stage === 'zipping' || prog.stage === 'uploading')
    );
  };

  const renderProgressInline = (projectId: string) => {
    const prog = progressMap[projectId];
    if (!isBusy(projectId)) return null;
    return (
      <div className="mt-2">
        <div className="mb-1 flex items-center justify-between text-[12px]">
          <span className="text-[#93E8FF]">{prog.message}</span>
          <span className="font-mono-tabular font-semibold text-[#4CD7F6]">
            {prog.percent}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#222A3D]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#4CD7F6] transition-all duration-200"
            style={{ width: `${prog.percent}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Full-width top header (spans above both list and inspector) */}
      <header className="flex h-[68px] shrink-0 items-center justify-between gap-4 border-b border-[#464555]/40 px-6">
        <div className="min-w-0">
          <h1 className="font-display text-[22px] font-semibold tracking-tight text-[#DAE2FD]">
            Projetos
          </h1>
          <p className="font-mono-tabular whitespace-nowrap text-[12px] text-[#918FA1]">
            {filtered.length} de {projects.length} projeto(s) •{' '}
            {formatBytes(projects.reduce((acc, p) => acc + p.filtered_size_bytes, 0))} filtrados
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => void onScan()}
            disabled={scanning}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[#464555] bg-[#131B2E] px-3.5 py-2 text-[13px] font-medium text-[#DAE2FD] transition-colors hover:bg-[#222A3D] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 text-[#ADC6FF] ${scanning ? 'animate-spin' : ''}`} />
            Escanear
          </button>

          <button
            type="button"
            onClick={() => void onBackupAll()}
            disabled={backingUpAll || projects.length === 0}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-[8px] bg-[#4F46E5] px-4 py-2 text-[13px] font-semibold text-[#DAD7FF] glow-primary transition-all duration-100 hover:bg-[#5B52EE] glow-primary-hover disabled:opacity-60"
          >
            <CloudUpload className="h-4 w-4" />
            {backingUpAll ? 'Enviando...' : 'Fazer Backup de Todos'}
          </button>
        </div>
      </header>

      {/* Main content area */}
      <div className="flex min-h-0 flex-1 gap-6 overflow-hidden p-6">
        {/* Left column: 2-row filter toolbar + project view */}
        <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-hidden">
          {/* 2-row Filter Toolbar matching Stitch layout */}
          <div className="flex shrink-0 flex-col gap-3">
            {/* Row 1: Wide search + Stack + Tags */}
            <div className="flex items-center gap-3">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#918FA1]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar projetos, tags ou stack..."
                  className="w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] py-2 pl-9 pr-3 text-[13px] text-[#DAE2FD] placeholder-[#918FA1]/70 outline-none focus:border-[#4F46E5]"
                />
              </div>

              <select
                value={stackFilter}
                onChange={(e) => setStackFilter(e.target.value)}
                aria-label="Filtrar por stack"
                className="shrink-0 rounded-[8px] border border-[#464555]/60 bg-[#131B2E] px-3 py-2 text-[12px] font-medium text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
              >
                <option value="Todas">Stack: Todas</option>
                {allStacks.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                aria-label="Filtrar por tag"
                className="shrink-0 rounded-[8px] border border-[#464555]/60 bg-[#131B2E] px-3 py-2 text-[12px] font-medium text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
              >
                <option value="Todas">Tags: Todas</option>
                {allTags.map((tg) => (
                  <option key={tg} value={tg}>
                    #{tg}
                  </option>
                ))}
              </select>
            </div>

            {/* Row 2: Status segmented filter (left) + View-mode switcher (right) */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="inline-flex items-center gap-1 rounded-[8px] border border-[#464555]/60 bg-[#060E20] p-1"
                role="group"
                aria-label="Filtrar por status"
              >
                {(['Todos', 'Ativo', 'Pausado', 'Arquivado'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`whitespace-nowrap rounded-[6px] px-3 py-1 text-[12px] font-medium transition-colors duration-100 ${
                      statusFilter === st
                        ? 'bg-[#4F46E5] text-[#DAD7FF]'
                        : 'text-[#C7C4D8] hover:bg-[#131B2E] hover:text-[#DAE2FD]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div
                className="inline-flex items-center gap-1 rounded-[8px] border border-[#464555]/60 bg-[#060E20] p-1"
                role="group"
                aria-label="Modo de visualização"
              >
                {(
                  [
                    { id: 'split', label: 'Split-View', icon: Columns2 },
                    { id: 'cards', label: 'Cards', icon: LayoutGrid },
                    { id: 'table', label: 'Tabela', icon: List },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = viewMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeViewMode(m.id)}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-all duration-100 ${
                        active
                          ? 'bg-[#222A3D] text-[#C3C0FF] ring-1 ring-[#C3C0FF]/30'
                          : 'text-[#C7C4D8] hover:bg-[#131B2E] hover:text-[#DAE2FD]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Scrollable projects view */}
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {projects.length === 0 ? (
              <div className="mx-auto mt-16 max-w-md rounded-[12px] border border-dashed border-[#464555] bg-[#131B2E] p-8 text-center">
                <FolderOpen className="mx-auto h-10 w-10 text-[#4CD7F6]" />
                <h2 className="font-display mt-3 text-[18px] font-semibold text-[#DAE2FD]">
                  Nenhuma pasta monitorada ainda
                </h2>
                <p className="mt-1.5 text-[13px] text-[#C7C4D8]">
                  Adicione sua pasta raiz de projetos (como{' '}
                  <code className="font-mono-tabular text-[#4CD7F6]">D:\Projetos</code>) para o
                  BugCloud organizar tudo automaticamente.
                </p>
                <button
                  type="button"
                  onClick={onGoToSettings}
                  className="mt-5 inline-flex items-center gap-2 rounded-[8px] bg-[#4F46E5] px-4 py-2 text-[13px] font-semibold text-[#DAD7FF] glow-primary hover:bg-[#5B52EE]"
                >
                  Configurar pastas
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="mt-16 text-center text-[14px] text-[#918FA1]">
                Nenhum projeto encontrado para os filtros selecionados.
              </div>
            ) : viewMode === 'cards' ? (
              /* CARDS VIEW */
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filtered.map((project) => {
                  const busy = isBusy(project.id);
                  return (
                    <div
                      key={project.id}
                      onClick={() => setSelectedId(project.id)}
                      className={`flex flex-col justify-between rounded-[12px] border bg-[#131B2E] p-5 transition-all duration-100 hover:border-[#4F46E5]/60 hover:bg-[#171F33] ${
                        selectedProject?.id === project.id
                          ? 'border-[#4F46E5]/70 shadow-[0_0_14px_rgba(79,70,229,0.18)]'
                          : 'border-[#464555]/50'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-display truncate text-[16px] font-semibold text-[#DAE2FD]">
                              {project.name}
                            </h3>
                            <p className="font-mono-tabular mt-0.5 truncate text-[12px] text-[#918FA1]">
                              {project.path}
                            </p>
                          </div>
                          <StatusBadge status={project.status} />
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {project.stacks.map((s) => (
                            <StackBadge key={s} stack={s} />
                          ))}
                        </div>

                        {project.tags.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {project.tags.map((t) => (
                              <TagChip key={t} tag={t} />
                            ))}
                          </div>
                        )}

                        {renderProgressInline(project.id)}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#464555]/40 pt-3.5">
                        <div>
                          <div className="font-mono-tabular text-[13px] font-semibold text-[#DAE2FD]">
                            {formatBytes(project.filtered_size_bytes)}
                          </div>
                          <div className="text-[12px] text-[#918FA1]">
                            Backup: {formatRelativeTime(project.last_backup_at)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => {
                            e.stopPropagation();
                            void onBackupProject(project.id);
                          }}
                          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[#4F46E5]/50 bg-[#4F46E5]/20 px-3 py-1.5 text-[12px] font-semibold text-[#C3C0FF] transition-colors hover:bg-[#4F46E5] hover:text-[#DAD7FF] disabled:opacity-60"
                        >
                          <CloudUpload className="h-3.5 w-3.5" />
                          {busy ? `${progressMap[project.id].percent}%` : 'Backup'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : viewMode === 'table' ? (
              /* HIGH-DENSITY TABLE VIEW */
              <div className="overflow-hidden rounded-[12px] border border-[#464555]/50 bg-[#131B2E]">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#464555]/50 bg-[#060E20]/70 text-[12px] font-medium text-[#918FA1]">
                      <th className="px-4 py-3">Projeto</th>
                      <th className="px-4 py-3">Stack</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Tags</th>
                      <th className="px-4 py-3 text-right">Tamanho</th>
                      <th className="px-4 py-3">Último backup</th>
                      <th className="px-4 py-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#464555]/30">
                    {filtered.map((project) => {
                      const busy = isBusy(project.id);
                      return (
                        <tr
                          key={project.id}
                          onClick={() => setSelectedId(project.id)}
                          className={`cursor-pointer transition-colors duration-100 hover:bg-[#222A3D]/60 ${
                            selectedProject?.id === project.id ? 'bg-[#4F46E5]/10' : ''
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="font-display font-semibold text-[#DAE2FD]">
                              {project.name}
                            </div>
                            <div className="font-mono-tabular text-[12px] text-[#918FA1]">
                              {project.path}
                            </div>
                            {renderProgressInline(project.id)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {project.stacks.map((s) => (
                                <StackBadge key={s} stack={s} />
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={project.status} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {project.tags.slice(0, 2).map((t) => (
                                <TagChip key={t} tag={t} />
                              ))}
                              {project.tags.length > 2 && (
                                <span className="text-[12px] text-[#918FA1]">
                                  +{project.tags.length - 2}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="font-mono-tabular px-4 py-3 text-right text-[#DAE2FD] whitespace-nowrap">
                            {formatBytes(project.filtered_size_bytes)}
                          </td>
                          <td className="px-4 py-3 text-[#C7C4D8] whitespace-nowrap">
                            {formatRelativeTime(project.last_backup_at)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={(e) => {
                                e.stopPropagation();
                                void onBackupProject(project.id);
                              }}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[#4F46E5]/50 bg-[#4F46E5]/20 px-3 py-1.5 text-[12px] font-semibold text-[#C3C0FF] hover:bg-[#4F46E5] hover:text-[#DAD7FF] disabled:opacity-60"
                            >
                              <CloudUpload className="h-3.5 w-3.5" />
                              {busy ? `${progressMap[project.id].percent}%` : 'Backup'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              /* SPLIT-VIEW LIST — clean 2-line rows matching Stitch */
              <div className="space-y-2.5">
                {filtered.map((project) => {
                  const selected = selectedProject?.id === project.id;
                  const busy = isBusy(project.id);
                  return (
                    <div
                      key={project.id}
                      onClick={() => setSelectedId(project.id)}
                      className={`cursor-pointer rounded-[12px] border px-4 py-3.5 transition-all duration-100 ${
                        selected
                          ? 'border-[#C3C0FF]/70 bg-[#171F33] shadow-[0_0_16px_rgba(79,70,229,0.22)]'
                          : 'border-[#464555]/50 bg-[#131B2E] hover:border-[#C3C0FF]/40 hover:bg-[#171F33]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0 flex-1 space-y-1">
                          {/* Line 1: Name + stack badges + status badge */}
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-[15px] font-semibold text-[#DAE2FD]">
                              {project.name}
                            </h3>
                            {project.stacks.map((s) => (
                              <StackBadge key={s} stack={s} />
                            ))}
                            <StatusBadge status={project.status} />
                          </div>
                          {/* Line 2: Path + relative last backup + optional tags */}
                          <div className="flex min-w-0 items-center gap-2.5 text-[12px]">
                            <span className="font-mono-tabular truncate text-[#918FA1]">
                              {project.path}
                            </span>
                            <span className="shrink-0 text-[#464555]">•</span>
                            <span className="shrink-0 whitespace-nowrap text-[#C7C4D8]">
                              último backup {formatRelativeTime(project.last_backup_at)}
                            </span>
                          </div>
                          {renderProgressInline(project.id)}
                        </div>

                        {/* Right: Filtered size next to Backup button */}
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="font-mono-tabular whitespace-nowrap text-[13px] font-medium text-[#DAE2FD]">
                            {formatBytes(project.filtered_size_bytes)}
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={(e) => {
                              e.stopPropagation();
                              void onBackupProject(project.id);
                            }}
                            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[#464555] bg-[#222A3D] px-3 py-1.5 text-[12px] font-medium text-[#DAE2FD] transition-colors hover:border-[#4F46E5] hover:bg-[#4F46E5] hover:text-[#DAD7FF] disabled:opacity-60"
                          >
                            <CloudUpload className="h-3.5 w-3.5" />
                            {busy ? `${progressMap[project.id].percent}%` : 'Backup'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Floating rounded Right Inspector in Split-View */}
        {viewMode === 'split' && selectedProject && (
          <ProjectInspector
            project={selectedProject}
            backups={backups}
            globalIgnores={settings.global_ignores}
            respectGitignore={settings.respect_gitignore}
            progress={progressMap[selectedProject.id]}
            onUpdate={onUpdateProject}
            onBackup={onBackupProject}
            onOpenFolder={onOpenFolder}
            onOpenDriveLink={onOpenDriveLink}
            onRestoreBackup={onRestoreBackup}
            onDeleteBackup={onDeleteBackup}
          />
        )}
      </div>
    </div>
  );
}
