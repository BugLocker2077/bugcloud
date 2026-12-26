# Changelog

Todas as mudanças notáveis do **BugCloud** serão documentadas neste arquivo.

## [0.1.0] - 2026-12-26

### Adicionado
- Aplicativo desktop leve para Windows construído com **Tauri v2 (Rust + React + TypeScript + Tailwind CSS)**.
- Escaneamento automático de pastas locais com detecção de stack (`Rust`, `React`, `Next.js`, `Node.js`, `TypeScript`, `Python`, `C# / .NET`, `Go`, `Java`, `PHP`, `Flutter`, `Tauri`).
- Organização de projetos com busca rápida (`Ctrl+K`), filtros por status/stack/tag e alternador entre **Split-View**, **Cards** e **Tabela**.
- Integração com **Google Drive** via OAuth 2.0 Desktop (loopback local) com upload resumível em chunks, histórico, restauração segura e retenção automática de versões.
- Agendador em segundo plano (diário, semanal ou a cada X horas) com verificação inteligente via SHA-256 para ignorar projetos sem alterações.
- **Bandeja do sistema (System Tray)**, notificações nativas do Windows e opção real **Iniciar com o Windows** (via Registro `HKCU\...\Run`).
- **Verificador automático de atualizações** (compatível com GitHub Releases API e `latest.json`) com download/execução do instalador e modal de **Novidades (Changelog)** ao abrir uma nova versão.
- Workflow de release automatizado em `.github/workflows/release.yml`.

### Segurança
- Escopo OAuth mínimo: apenas `https://www.googleapis.com/auth/drive.file` (o app só acessa arquivos e pastas criados por ele).
- Client Secret e tokens armazenados criptografados no **Windows Credential Manager**.
- Exclusão automática de pastas pesadas e arquivos sensíveis (`.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `credentials.json`, `client_secret*.json`).
