import type { BackupStatus, ProjectStatus } from '../types';

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const styles: Record<ProjectStatus, { wrap: string; dot: string }> = {
    Ativo: {
      wrap: 'bg-[#005236]/60 text-[#6FFBBE] border-[#4EDEA3]/30',
      dot: 'bg-[#4EDEA3]',
    },
    Pausado: {
      wrap: 'bg-[#653E00]/60 text-[#FFDDB8] border-[#FFB95F]/30',
      dot: 'bg-[#FFB95F]',
    },
    Arquivado: {
      wrap: 'bg-[#2D3449]/80 text-[#C7C4D8] border-[#464555]',
      dot: 'bg-[#918FA1]',
    },
  };
  const s = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-4 ${s.wrap}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

export function BackupStatusBadge({ status }: { status: BackupStatus }) {
  const map: Record<BackupStatus, { label: string; wrap: string; dot: string }> = {
    Completed: {
      label: 'Concluído',
      wrap: 'bg-[#005236]/60 text-[#6FFBBE] border-[#4EDEA3]/30',
      dot: 'bg-[#4EDEA3]',
    },
    InProgress: {
      label: 'Em andamento',
      wrap: 'bg-[#006A7C]/60 text-[#93E8FF] border-[#4CD7F6]/30',
      dot: 'bg-[#4CD7F6] animate-pulse',
    },
    SkippedUnchanged: {
      label: 'Sem alterações',
      wrap: 'bg-[#222A3D] text-[#C7C4D8] border-[#464555]',
      dot: 'bg-[#918FA1]',
    },
    Error: {
      label: 'Erro',
      wrap: 'bg-[#93000A]/60 text-[#FFDAD6] border-[#FFB4AB]/30',
      dot: 'bg-[#FFB4AB]',
    },
  };
  const info = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-4 ${info.wrap}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${info.dot}`} />
      {info.label}
    </span>
  );
}

export function StackBadge({ stack }: { stack: string }) {
  const key = stack.toLowerCase();
  let cls = 'bg-[#222A3D] text-[#C7C4D8] border-[#464555]/70';
  if (key.includes('rust')) cls = 'bg-[#653E00]/40 text-[#FFDDB8] border-[#FFB95F]/25';
  else if (key.includes('react') || key.includes('next') || key.includes('tauri'))
    cls = 'bg-[#006A7C]/45 text-[#93E8FF] border-[#4CD7F6]/25';
  else if (key.includes('type') || key.includes('node'))
    cls = 'bg-[#0566D9]/25 text-[#ADC6FF] border-[#ADC6FF]/25';
  else if (key.includes('python')) cls = 'bg-[#4F46E5]/25 text-[#C3C0FF] border-[#C3C0FF]/25';
  else if (key.includes('c#') || key.includes('.net'))
    cls = 'bg-[#4F46E5]/30 text-[#DAD7FF] border-[#C3C0FF]/30';
  else if (key.includes('go')) cls = 'bg-[#006A7C]/40 text-[#93E8FF] border-[#4CD7F6]/25';

  return (
    <span
      className={`inline-flex items-center rounded-[4px] border px-1.5 py-0.5 text-[12px] font-medium leading-4 ${cls}`}
    >
      {stack}
    </span>
  );
}

export function TagChip({ tag, onRemove }: { tag: string; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#464555]/60 bg-[#171F33] px-2 py-0.5 text-[12px] text-[#C7C4D8]">
      <span className="text-[#4CD7F6]/80">#</span>
      {tag}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="ml-0.5 text-[#918FA1] hover:text-[#FFB4AB] transition-colors duration-100"
          aria-label={`Remover tag ${tag}`}
        >
          ×
        </button>
      )}
    </span>
  );
}
