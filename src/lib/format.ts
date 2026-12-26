import type { ScheduleConfig } from '../types';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(kb >= 100 ? 0 : 1).replace('.', ',')} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb.toFixed(mb >= 100 ? 0 : 1).replace('.', ',')} MB`;
  }
  const gb = mb / 1024;
  return `${gb.toFixed(2).replace('.', ',')} GB`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  const secs = Math.round(ms / 1000);
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Nunca';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'agora mesmo';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'ontem';
  if (diffDays < 30) return `há ${diffDays} dias`;
  const diffMonths = Math.floor(diffDays / 30);
  return diffMonths === 1 ? 'há 1 mês' : `há ${diffMonths} meses`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function formatNextRunLabel(schedule: ScheduleConfig): string {
  if (!schedule.enabled) return 'Agendamento pausado';
  const time = schedule.time_hhmm || '22:00';
  if (schedule.frequency === 'IntervalHours') {
    const h = Math.max(1, schedule.interval_hours || 6);
    return `a cada ${h} hora${h > 1 ? 's' : ''}`;
  }
  const now = new Date();
  const [hh, mm] = time.split(':').map((n) => parseInt(n, 10) || 0);
  if (schedule.frequency === 'Daily') {
    const candidate = new Date(now);
    candidate.setHours(hh, mm, 0, 0);
    return candidate > now ? `hoje às ${time}` : `amanhã às ${time}`;
  }
  const targetDay = schedule.weekday ?? 1;
  const dayName = WEEKDAYS[targetDay] ?? 'segunda';
  return `${dayName} às ${time}`;
}
