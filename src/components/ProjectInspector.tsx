import { useEffect, useState } from 'react';
import {
  CloudUpload,
  ExternalLink,
  FolderOpen,
  Plus,
  RotateCcw,
  ShieldBan,
  Trash2,
  X,
} from 'lucide-react';
import { formatBytes, formatRelativeTime } from '../lib/format';
import type {
  BackupProgressPayload,
  BackupRecord,
  Project,
  ProjectStatus,
  ProjectUpdate,
} from '../types';
import { BackupStatusBadge, StackBadge, TagChip } from './Badges';

interface ProjectInspectorProps {
  project: Project;
  backups: BackupRecord[];
  globalIgnores: string[];
  respectGitignore: boolean;
  progress?: BackupProgressPayload;
  onUpdate: (update: ProjectUpdate) => Promise<void>;
  onBackup: (projectId: string) => Promise<void>;
  onOpenFolder: (path: string) => Promise<void>;
  onOpenDriveLink: (url: string) => Promise<void>;
  onRestoreBackup: (backup: BackupRecord) => Promise<void>;
  onDeleteBackup: (backup: BackupRecord) => Promise<void>;
  onClose?: () => void;
}

const STATUS_OPTIONS: ProjectStatus[] = ['Ativo', 'Pausado', 'Arquivado'];

export function ProjectInspector({
  project,
  backups,
  globalIgnores,
  respectGitignore,
  progress,
  onUpdate,
  onBackup,
  onOpenFolder,
  onOpenDriveLink,
  onRestoreBackup,
  onDeleteBackup,
  onClose,
}: ProjectInspectorProps) {
  const [category, setCategory] = useState(project.category);
  const [notes, setNotes] = useState(project.notes);
  const [newTag, setNewTag] = useState('');
  const [newIgnore, setNewIgnore] = useState('');

  useEffect(() => {
    setCategory(project.category);
    setNotes(project.notes);
    setNewTag('');
    setNewIgnore('');
  }, [project.id, project.category, project.notes]);

  const commit = (patch: Partial<ProjectUpdate>) => {
    void onUpdate({
      id: project.id,
      status: patch.status ?? project.status,
      category: patch.category ?? category,
      tags: patch.tags ?? project.tags,
      notes: patch.notes ?? notes,
      custom_ignores: patch.custom_ignores ?? project.custom_ignores,
      include_in_schedule: patch.include_in_schedule ?? project.include_in_schedule,
    });
  };

  const handleAddTag = () => {
    const clean = newTag.trim().toLowerCase().replace(/^#/, '');
    if (!clean || project.tags.includes(clean)) return;
    setNewTag('');
    commit({ tags: [...project.tags, clean] });
  };

  const handleAddIgnore = () => {
    const clean = newIgnore.trim();
    if (!clean || project.custom_ignores.includes(clean)) return;
    setNewIgnore('');
    commit({ custom_ignores: [...project.custom_ignores, clean] });
  };

  const isBusy =
    progress &&
    (progress.stage === 'scanning' ||
      progress.stage === 'zipping' ||
      progress.stage === 'uploading');

  const projectBackups = backups.filter((b) => b.project_id === project.id).slice(0, 6);

  return (
    <aside className="flex h-full w-[380px] shrink-0 flex-col overflow-hidden rounded-[12px] border border-[#464555]/50 bg-[#131B2E]">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-[#464555]/40 p-4">
        <div className="min-w-0 flex-1 pr-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display truncate text-[18px] font-semibold text-[#DAE2FD]">
              {project.name}
            </h2>
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <code className="font-mono-tabular truncate rounded-[4px] bg-[#060E20] px-2 py-0.5 text-[12px] text-[#C7C4D8]">
              {project.path}
            </code>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {project.stacks.map((s) => (
              <StackBadge key={s} stack={s} />
            ))}
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] p-1 text-[#918FA1] hover:bg-[#222A3D] hover:text-[#DAE2FD]"
            aria-label="Fechar painel"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Primary Actions */}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onBackup(project.id)}
            className="flex flex-1 items-center justify-center gap-2 rounded-[8px] bg-[#4F46E5] px-3.5 py-2 text-[13px] font-semibold text-[#DAD7FF] glow-primary transition-all duration-100 hover:bg-[#5B52EE] glow-primary-hover disabled:opacity-60"
          >
            <CloudUpload className="h-4 w-4" />
            {isBusy ? `${progress.percent}%` : 'Backup agora'}
          </button>
          <button
            type="button"
            onClick={() => void onOpenFolder(project.path)}
            className="flex items-center justify-center gap-1.5 rounded-[8px] border border-[#464555] bg-[#171F33] px-3 py-2 text-[13px] font-medium text-[#DAE2FD] transition-colors hover:bg-[#222A3D]"
          >
            <FolderOpen className="h-4 w-4 text-[#4CD7F6]" />
            Abrir pasta
          </button>
        </div>

        {/* Live Upload Progress */}
        {isBusy && (
          <div className="rounded-[10px] border border-[#4CD7F6]/30 bg-[#060E20] p-3">
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="font-medium text-[#93E8FF]">{progress.message}</span>
              <span className="font-mono-tabular font-semibold text-[#4CD7F6]">
                {progress.percent}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#222A3D]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#4CD7F6] transition-all duration-200"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Metrics */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[8px] border border-[#464555]/40 bg-[#0B1326] p-3">
            <div className="text-[12px] text-[#918FA1]">Tamanho filtrado</div>
            <div className="font-mono-tabular mt-0.5 text-[15px] font-semibold text-[#DAE2FD]">
              {formatBytes(project.filtered_size_bytes)}
            </div>
            <div className="font-mono-tabular text-[12px] text-[#918FA1]">
              {project.file_count} arquivos
            </div>
          </div>
          <div className="rounded-[8px] border border-[#464555]/40 bg-[#0B1326] p-3">
            <div className="text-[12px] text-[#918FA1]">Último backup</div>
            <div className="mt-0.5 text-[14px] font-semibold text-[#DAE2FD]">
              {formatRelativeTime(project.last_backup_at)}
            </div>
            <div className="text-[12px] text-[#918FA1]">
              {project.include_in_schedule ? 'No agendamento' : 'Manual apenas'}
            </div>
          </div>
        </div>

        {/* Status Selector */}
        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">Status</label>
          <div className="grid grid-cols-3 gap-1.5 rounded-[8px] border border-[#464555]/50 bg-[#060E20] p-1">
            {STATUS_OPTIONS.map((opt) => {
              const active = project.status === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => commit({ status: opt })}
                  className={`rounded-[6px] py-1.5 text-[12px] font-medium transition-colors duration-100 ${
                    active
                      ? 'bg-[#222A3D] text-[#DAE2FD] shadow-sm'
                      : 'text-[#918FA1] hover:text-[#DAE2FD]'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category */}
        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">Categoria</label>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            onBlur={() => {
              if (category !== project.category) commit({ category });
            }}
            placeholder="Ex: Cliente, Pessoal, Estudo..."
            className="w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[13px] text-[#DAE2FD] placeholder-[#918FA1]/70 outline-none focus:border-[#4F46E5]"
          />
        </div>

        {/* Tags Editor */}
        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">Tags</label>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {project.tags.map((tag) => (
              <TagChip
                key={tag}
                tag={tag}
                onRemove={() => commit({ tags: project.tags.filter((t) => t !== tag) })}
              />
            ))}
            {project.tags.length === 0 && (
              <span className="text-[12px] text-[#918FA1]">Nenhuma tag adicionada.</span>
            )}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
              placeholder="Nova tag..."
              className="flex-1 rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-2.5 py-1.5 text-[12px] text-[#DAE2FD] placeholder-[#918FA1]/70 outline-none focus:border-[#4F46E5]"
            />
            <button
              type="button"
              onClick={handleAddTag}
              className="flex items-center justify-center rounded-[8px] border border-[#464555] bg-[#171F33] px-2.5 text-[#DAE2FD] hover:bg-[#222A3D]"
              aria-label="Adicionar tag"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">Notas</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => {
              if (notes !== project.notes) commit({ notes });
            }}
            placeholder="Anotações rápidas sobre este projeto..."
            className="w-full resize-none rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[12px] text-[#DAE2FD] placeholder-[#918FA1]/70 outline-none focus:border-[#4F46E5]"
          />
        </div>

        {/* Ignored folders */}
        <div className="rounded-[10px] border border-[#464555]/40 bg-[#0B1326] p-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-[#C7C4D8]">
            <ShieldBan className="h-3.5 w-3.5 text-[#4CD7F6]" />
            Pastas e padrões ignorados
          </div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {respectGitignore && (
              <span className="font-mono-tabular rounded-[4px] border border-[#4CD7F6]/30 bg-[#006A7C]/30 px-1.5 py-0.5 text-[12px] text-[#93E8FF]">
                .gitignore
              </span>
            )}
            {globalIgnores.slice(0, 5).map((p) => (
              <span
                key={p}
                className="font-mono-tabular rounded-[4px] border border-[#464555]/50 bg-[#171F33] px-1.5 py-0.5 text-[12px] text-[#918FA1]"
              >
                {p}
              </span>
            ))}
            {globalIgnores.length > 5 && (
              <span className="font-mono-tabular rounded-[4px] px-1 py-0.5 text-[12px] text-[#918FA1]">
                +{globalIgnores.length - 5} globais
              </span>
            )}
          </div>
          {project.custom_ignores.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {project.custom_ignores.map((pat) => (
                <span
                  key={pat}
                  className="font-mono-tabular inline-flex items-center gap-1 rounded-[4px] border border-[#FFB95F]/30 bg-[#653E00]/30 px-1.5 py-0.5 text-[12px] text-[#FFDDB8]"
                >
                  {pat}
                  <button
                    type="button"
                    onClick={() =>
                      commit({
                        custom_ignores: project.custom_ignores.filter((i) => i !== pat),
                      })
                    }
                    className="hover:text-[#FFB4AB]"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newIgnore}
              onChange={(e) => setNewIgnore(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddIgnore()}
              placeholder="Ignorar só neste projeto (ex: *.log)"
              className="font-mono-tabular flex-1 rounded-[6px] border border-[#464555]/60 bg-[#060E20] px-2.5 py-1 text-[12px] text-[#DAE2FD] placeholder-[#918FA1]/60 outline-none focus:border-[#4F46E5]"
            />
            <button
              type="button"
              onClick={handleAddIgnore}
              className="rounded-[6px] border border-[#464555] bg-[#171F33] px-2 text-[#DAE2FD] hover:bg-[#222A3D]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Project backup history */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[12px] font-medium uppercase tracking-wider text-[#918FA1]">
              Histórico no Google Drive
            </h3>
            <span className="font-mono-tabular text-[12px] text-[#918FA1]">
              {projectBackups.length}
            </span>
          </div>
          {projectBackups.length === 0 ? (
            <div className="rounded-[8px] border border-dashed border-[#464555]/60 bg-[#0B1326]/60 p-4 text-center text-[12px] text-[#918FA1]">
              Nenhum backup enviado para este projeto ainda.
            </div>
          ) : (
            <div className="space-y-2">
              {projectBackups.map((b) => (
                <div
                  key={b.id}
                  className="rounded-[8px] border border-[#464555]/40 bg-[#0B1326] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <BackupStatusBadge status={b.status} />
                    <span className="text-[12px] text-[#918FA1]">
                      {formatRelativeTime(b.created_at)}
                    </span>
                  </div>
                  <div className="font-mono-tabular mt-1.5 truncate text-[12px] text-[#DAE2FD]">
                    {b.file_name}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="font-mono-tabular text-[12px] text-[#918FA1]">
                      {b.size_bytes > 0 ? formatBytes(b.size_bytes) : '—'}
                    </span>
                    <div className="flex items-center gap-1">
                      {b.drive_web_link && (
                        <button
                          type="button"
                          onClick={() => void onOpenDriveLink(b.drive_web_link!)}
                          title="Abrir no Google Drive"
                          className="rounded-[4px] p-1 text-[#918FA1] hover:bg-[#222A3D] hover:text-[#4CD7F6]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {b.drive_file_id && (
                        <button
                          type="button"
                          onClick={() => void onRestoreBackup(b)}
                          title="Restaurar backup"
                          className="rounded-[4px] p-1 text-[#918FA1] hover:bg-[#222A3D] hover:text-[#ADC6FF]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onDeleteBackup(b)}
                        title="Excluir registro"
                        className="rounded-[4px] p-1 text-[#918FA1] hover:bg-[#222A3D] hover:text-[#FFB4AB]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
