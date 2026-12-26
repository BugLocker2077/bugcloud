import { Bell, CalendarClock, Laptop, Save, Sparkles } from 'lucide-react';
import { formatDateTime, formatNextRunLabel } from '../lib/format';
import type { Project, ProjectUpdate, ScheduleConfig, ScheduleFrequency } from '../types';
import { StackBadge } from '../components/Badges';

interface SchedulePageProps {
  schedule: ScheduleConfig;
  projects: Project[];
  onSaveSchedule: (next: ScheduleConfig) => Promise<void>;
  onUpdateProject: (update: ProjectUpdate) => Promise<void>;
}

const WEEKDAYS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2">
      <div>
        <div className="text-[13px] font-medium text-[#DAE2FD]">{label}</div>
        {description && <div className="text-[12px] text-[#918FA1]">{description}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-150 ${
          checked ? 'bg-[#4F46E5] glow-primary' : 'bg-[#2D3449]'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#DAE2FD] transition-transform duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </label>
  );
}

export function SchedulePage({
  schedule,
  projects,
  onSaveSchedule,
  onUpdateProject,
}: SchedulePageProps) {
  const update = (patch: Partial<ScheduleConfig>) => {
    void onSaveSchedule({ ...schedule, ...patch });
  };

  const includedCount = projects.filter((p) => p.include_in_schedule).length;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="flex h-[68px] shrink-0 items-center justify-between border-b border-[#464555]/40 px-6">
        <div>
          <h1 className="font-display text-[22px] font-semibold text-[#DAE2FD]">Agendamento</h1>
          <p className="text-[12px] text-[#918FA1]">
            Configure backups automáticos em segundo plano e o comportamento na bandeja do Windows
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-[8px] border border-[#464555]/50 bg-[#131B2E] px-3 py-1.5 text-[12px] text-[#4EDEA3]">
          <Save className="h-3.5 w-3.5" />
          Salvo automaticamente
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Left 2 columns */}
          <div className="space-y-5 xl:col-span-2">
            {/* Master schedule card */}
            <section className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-5">
              <Toggle
                checked={schedule.enabled}
                onChange={(v) => update({ enabled: v })}
                label="Backup automático ativo"
                description="O BugCloud executará a fila de backups automaticamente no horário definido."
              />

              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#464555]/40 pt-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">
                    Frequência
                  </label>
                  <select
                    value={schedule.frequency}
                    onChange={(e) =>
                      update({ frequency: e.target.value as ScheduleFrequency })
                    }
                    className="w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[13px] text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
                  >
                    <option value="Daily">Diário</option>
                    <option value="Weekly">Semanal</option>
                    <option value="IntervalHours">A cada X horas</option>
                  </select>
                </div>

                {schedule.frequency === 'IntervalHours' ? (
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">
                      Intervalo (horas)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={72}
                      value={schedule.interval_hours}
                      onChange={(e) =>
                        update({ interval_hours: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="font-mono-tabular w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[13px] text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">
                      Horário
                    </label>
                    <input
                      type="time"
                      value={schedule.time_hhmm}
                      onChange={(e) => update({ time_hhmm: e.target.value })}
                      className="font-mono-tabular w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[13px] text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                )}

                {schedule.frequency === 'Weekly' && (
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-[#C7C4D8]">
                      Dia da semana
                    </label>
                    <select
                      value={schedule.weekday}
                      onChange={(e) => update({ weekday: Number(e.target.value) })}
                      className="w-full rounded-[8px] border border-[#464555]/60 bg-[#060E20] px-3 py-2 text-[13px] text-[#DAE2FD] outline-none focus:border-[#4F46E5]"
                    >
                      {WEEKDAYS.map((day, idx) => (
                        <option key={day} value={idx}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="mt-4 border-t border-[#464555]/40 pt-3">
                <Toggle
                  checked={schedule.skip_unchanged}
                  onChange={(v) => update({ skip_unchanged: v })}
                  label="Ignorar projetos sem alterações desde o último backup"
                  description="Economiza internet e espaço no Google Drive usando assinatura SHA-256 leve."
                />
              </div>
            </section>

            {/* Windows behavior */}
            <section className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-5">
              <div className="mb-3 flex items-center gap-2 text-[14px] font-semibold text-[#DAE2FD]">
                <Laptop className="h-4 w-4 text-[#4CD7F6]" />
                Comportamento no Windows
              </div>
              <div className="divide-y divide-[#464555]/30">
                <Toggle
                  checked={schedule.start_with_windows}
                  onChange={(v) => update({ start_with_windows: v })}
                  label="Iniciar com o Windows"
                  description="Mantém o agendador disponível automaticamente ao ligar o PC."
                />
                <Toggle
                  checked={schedule.minimize_to_tray}
                  onChange={(v) => update({ minimize_to_tray: v })}
                  label="Minimizar para a bandeja do sistema"
                  description="Fechar a janela mantém o BugCloud ativo perto do relógio."
                />
                <Toggle
                  checked={schedule.notify_on_complete}
                  onChange={(v) => update({ notify_on_complete: v })}
                  label="Exibir notificações ao concluir"
                  description="Mostra alertas nativos do Windows quando os backups terminarem."
                />
              </div>
            </section>

            {/* Included projects */}
            <section className="rounded-[12px] border border-[#464555]/50 bg-[#131B2E] p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#DAE2FD]">
                  Projetos incluídos no agendamento
                </h2>
                <span className="font-mono-tabular text-[12px] text-[#ADC6FF]">
                  {includedCount} / {projects.length} ativos
                </span>
              </div>
              <div className="divide-y divide-[#464555]/30">
                {projects.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-[14px] font-semibold text-[#DAE2FD]">
                          {p.name}
                        </span>
                        {p.stacks.slice(0, 2).map((s) => (
                          <StackBadge key={s} stack={s} />
                        ))}
                      </div>
                      <div className="font-mono-tabular truncate text-[12px] text-[#918FA1]">
                        {p.path}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={p.include_in_schedule}
                      onChange={(e) =>
                        void onUpdateProject({
                          id: p.id,
                          status: p.status,
                          category: p.category,
                          tags: p.tags,
                          notes: p.notes,
                          custom_ignores: p.custom_ignores,
                          include_in_schedule: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#4F46E5]"
                    />
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right column: next execution card */}
          <div className="space-y-4">
            <div className="rounded-[12px] border border-[#4F46E5]/50 bg-gradient-to-br from-[#171F33] to-[#131B2E] p-5 shadow-[0_0_24px_rgba(79,70,229,0.16)]">
              <div className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-wider text-[#C3C0FF]">
                <CalendarClock className="h-4 w-4" />
                Próxima execução
              </div>
              <div className="font-display mt-3 text-[24px] font-bold text-[#DAE2FD]">
                {formatNextRunLabel(schedule)}
              </div>
              <div className="mt-2 text-[13px] text-[#C7C4D8]">
                {includedCount} projeto(s) na fila automática.
              </div>
              <div className="mt-4 rounded-[8px] border border-[#464555]/40 bg-[#060E20]/80 p-3 text-[12px] text-[#918FA1]">
                Última execução:{' '}
                <span className="font-mono-tabular text-[#DAE2FD]">
                  {formatDateTime(schedule.last_run_at)}
                </span>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#464555]/40 bg-[#131B2E] p-4 text-[12px] leading-relaxed text-[#C7C4D8]">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#93E8FF]">
                <Sparkles className="h-3.5 w-3.5" />
                Dica de economia
              </div>
              Com a verificação inteligente ativada, apenas projetos com arquivos modificados serão
              compactados e enviados ao Google Drive.
            </div>

            <div className="rounded-[12px] border border-[#464555]/40 bg-[#131B2E] p-4 text-[12px] leading-relaxed text-[#C7C4D8]">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#ADC6FF]">
                <Bell className="h-3.5 w-3.5" />
                Bandeja do sistema
              </div>
              Clique com o botão direito no ícone do BugCloud próximo ao relógio do Windows para
              disparar um backup rápido sem abrir a janela principal.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
