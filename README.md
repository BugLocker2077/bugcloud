# BugCloud

Aplicativo desktop leve para Windows (feito com **Tauri v2 + Rust + React + TypeScript + Tailwind CSS**) para organizar seus projetos locais e fazer backup automático para o **Google Drive** sem perder arquivos.

## Principais recursos

- **Leve e rápido:** executável nativo usando WebView2 do Windows e backend em Rust.
- **Organização completa:** escaneia suas pastas raiz (ex.: `D:\Projetos`), detecta a stack automaticamente e permite filtrar por status (`Ativo`, `Pausado`, `Arquivado`), stack e tags.
- **3 modos de visualização:** alterne rapidamente entre **Split-View**, **Cards** e **Tabela** (busca instantânea com `Ctrl+K`).
- **Backup inteligente no Google Drive:**
  - Backup manual com 1 clique ou agendado (diário, semanal ou a cada X horas).
  - Pula projetos sem alterações usando assinatura SHA-256.
  - Upload resumível em chunks de 2 MB e retenção automática de versões antigas.
  - Restauração segura direto pela aba **Histórico de Backups**.
- **Integração com Windows:** bandeja do sistema (System Tray), notificações nativas e opção **Iniciar com o Windows**.
- **Atualizações e Changelog:** verifica novas versões automaticamente via GitHub Releases API ou `latest.json` e exibe o modal de **Novidades** ao abrir uma nova versão.

## Segurança e privacidade

- **Escopo mínimo do Google Drive:** usa exclusivamente `https://www.googleapis.com/auth/drive.file` — o app só acessa arquivos e pastas que ele mesmo criou.
- **Tokens locais protegidos:** Client Secret e tokens OAuth ficam criptografados no **Windows Credential Manager** (nunca no `store.json` em texto puro).
- **Exclusões sensíveis por padrão:** ignora automaticamente `.gitignore`, pastas pesadas (`node_modules`, `.venv`, `bin`, `obj`, `target`, `dist`, `build`, `.next`, `__pycache__`, `.git`) e arquivos sensíveis (`.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `credentials.json`, `client_secret*.json`).
- **Importante:** nunca envie o JSON de credenciais OAuth do Google para repositórios públicos e mantenha a pasta `BugCloud` privada no seu Google Drive.

## Como conectar o Google Drive

1. Crie um projeto gratuito no [Google Cloud Console](https://console.cloud.google.com/) e ative a **Google Drive API**.
2. Em **APIs e serviços → Credenciais**, crie um **ID do cliente OAuth** do tipo **App para computador**.
3. Abra o BugCloud em **Configurações → Integração Google Drive**, cole o `Client ID` e `Client Secret` e clique em **Conectar Google Drive**.

## Como configurar atualizações automáticas (GitHub Releases)

1. Publique o repositório no GitHub e adicione uma tag `v0.1.0` (ou superior). O workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) gera os instaladores `.exe` e `.msi` automaticamente na Release.
2. No BugCloud, vá em **Configurações → Atualizações e Novidades** e informe:
   ```text
   https://api.github.com/repos/BugLocker2077/BugCloud/releases/latest
   ```
3. Quando uma nova versão for publicada, o app avisará automaticamente e exibirá o changelog com botão **Baixar e Instalar**.

## Desenvolvimento e build (Windows)

*(No PowerShell do Windows, use `npm.cmd` se a execução de scripts `.ps1` estiver desabilitada.)*

```powershell
# Instalar dependências
npm.cmd install

# Rodar em modo desenvolvimento
npm.cmd run tauri dev

# Rodar testes do backend Rust
cargo test --manifest-path src-tauri/Cargo.toml

# Gerar build de produção e instaladores Windows (.exe / .msi)
npm.cmd run tauri build
```
