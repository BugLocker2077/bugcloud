import { ArrowDownToLine, CheckCircle2, ExternalLink, ShieldCheck, Sparkles, X } from 'lucide-react';
import { CHANGELOG_ENTRIES } from '../data/changelog';
import type { UpdateInfo } from '../types';

interface ChangelogModalProps {
  currentVersion: string;
  updateInfo: UpdateInfo | null;
  installing: boolean;
  onInstallUpdate: (downloadUrl: string, version: string) => Promise<void>;
  onOpenUrl: (url: string) => Promise<void>;
  onClose: () => void;
}

export function ChangelogModal({
  currentVersion,
  updateInfo,
  installing,
  onInstallUpdate,
  onOpenUrl,
  onClose,
}: ChangelogModalProps) {
  const hasRemoteUpdate = Boolean(updateInfo?.has_update);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060E20]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Novidades e atualizações do BugCloud"
    >
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-[16px] border border-[#464555]/70 bg-[#131B2E] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#464555]/40 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#4F46E5]/25 text-[#C3C0FF]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-[18px] font-semibold text-[#DAE2FD]">
                {hasRemoteUpdate
                  ? `Nova atualização disponível: v${updateInfo!.latest_version}`
                  : `Novidades do BugCloud v${currentVersion}`}
              </h2>
              <p className="font-mono-tabular text-[12px] text-[#918FA1]">
                {hasRemoteUpdate
                  ? `Versão atual: v${currentVersion}`
                  : 'Histórico de mudanças e recursos desta versão'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] p-1 text-[#918FA1] hover:bg-[#222A3D] hover:text-[#DAE2FD]"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {hasRemoteUpdate && updateInfo && (
            <div className="rounded-[12px] border border-[#4CD7F6]/40 bg-[#006A7C]/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#93E8FF]">
                  BugCloud v{updateInfo.latest_version} pronto para download
                </span>
                {updateInfo.published_at && (
                  <span className="font-mono-tabular text-[12px] text-[#918FA1]">
                    {new Date(updateInfo.published_at).toLocaleDateString('pt-BR')}
                  </span>
                )}
              </div>
              {updateInfo.notes && (
                <pre className="mt-2.5 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-[8px] border border-[#464555]/40 bg-[#060E20]/80 p-3 font-sans text-[12px] leading-relaxed text-[#C7C4D8]">
                  {updateInfo.notes}
                </pre>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {updateInfo.download_url && (
                  <button
                    type="button"
                    disabled={installing}
                    onClick={() =>
                      void onInstallUpdate(updateInfo.download_url!, updateInfo.latest_version)
                    }
                    className="flex items-center gap-2 rounded-[8px] bg-[#4F46E5] px-4 py-2 text-[13px] font-semibold text-[#DAD7FF] glow-primary hover:bg-[#5B52EE] disabled:opacity-60"
                  >
                    <ArrowDownToLine className="h-4 w-4" />
                    {installing ? 'Baixando instalador...' : 'Baixar e Instalar'}
                  </button>
                )}
                {updateInfo.release_page_url && (
                  <button
                    type="button"
                    onClick={() => void onOpenUrl(updateInfo.release_page_url!)}
                    className="flex items-center gap-1.5 rounded-[8px] border border-[#464555] bg-[#171F33] px-3 py-2 text-[12px] font-medium text-[#DAE2FD] hover:bg-[#222A3D]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Ver release
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Local changelog history */}
          <div className="space-y-4">
            {CHANGELOG_ENTRIES.map((entry) => (
              <div
                key={entry.version}
                className="rounded-[12px] border border-[#464555]/45 bg-[#0B1326] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular rounded-[4px] bg-[#4F46E5]/25 px-2 py-0.5 text-[12px] font-semibold text-[#C3C0FF]">
                      v{entry.version}
                    </span>
                    <span className="font-display text-[14px] font-semibold text-[#DAE2FD]">
                      {entry.title}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-[12px] text-[#918FA1]">{entry.date}</span>
                </div>

                <ul className="mt-3 space-y-2 text-[13px] text-[#C7C4D8]">
                  {entry.highlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      {item.kind === 'security' ? (
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4EDEA3]" />
                      ) : item.kind === 'feature' ? (
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#4CD7F6]" />
                      ) : (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ADC6FF]" />
                      )}
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-[#464555]/40 bg-[#060E20]/50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] bg-[#4F46E5] px-4 py-2 text-[13px] font-semibold text-[#DAD7FF] glow-primary hover:bg-[#5B52EE]"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
