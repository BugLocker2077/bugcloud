export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  highlights: {
    kind: 'feature' | 'security' | 'improvement';
    text: string;
  }[];
}

export const APP_VERSION = '0.1.0';

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: '0.1.0',
    date: '26/12/2026',
    title: 'Lançamento inicial do BugCloud',
    highlights: [
      {
        kind: 'feature',
        text: 'Escaneamento automático de pastas locais com detecção de stack (Rust, React, Next.js, Node.js, TypeScript, Python, .NET, Go, Java, PHP, Flutter e Tauri).',
      },
      {
        kind: 'feature',
        text: 'Organização com busca instantânea (Ctrl+K), filtros por status/stack/tag e alternador entre Split-View, Cards e Tabela.',
      },
      {
        kind: 'feature',
        text: 'Backup no Google Drive com upload resumível em chunks, retenção automática de versões e restauração rápida.',
      },
      {
        kind: 'security',
        text: 'Escopo OAuth mínimo (drive.file) + credenciais criptografadas no Windows Credential Manager.',
      },
      {
        kind: 'security',
        text: 'Exclusão automática de pastas pesadas e arquivos sensíveis (.env, .env.*, *.key, *.pem, *.p12, *.pfx, credentials.json e client_secret*.json).',
      },
      {
        kind: 'improvement',
        text: 'Agendamento inteligente (ignora projetos inalterados via SHA-256), bandeja do sistema, iniciar com o Windows e verificador de atualizações.',
      },
    ],
  },
];
