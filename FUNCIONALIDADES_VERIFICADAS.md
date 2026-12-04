# Lista de funcionalidades verificadas — Ponto Digital

Data: 2026-05-15  
Contexto: verificação no workspace de desenvolvimento Windows (não VM Windows 10 limpa). Itens marcados como **PENDENTE VM** devem ser validados na VM antes da apresentação.

## Legenda

- **OK (automatizado):** coberto por teste automatizado existente que passou.
- **OK (smoke local):** verificado por execução local neste workspace.
- **OK (código/config):** verificado por inspeção de código/configuração.
- **PENDENTE VM:** precisa validação manual na VM Windows 10.
- **N/A (fora do escopo atual):** funcionalidade não existe no runtime atual; não foi inventada.

## Funcionalidades

| Funcionalidade | Status | Evidência / observação |
|---|---|---|
| Instalação do sistema na VM Windows 10 | OK (artefato gerado) / PENDENTE VM | Instalador gerado: `dist-installer/Ponto-Digital-Setup-1.0.2.exe` (SHA256 `3302936F7B00B262790BDA966661EA142FDF15CA9B54C789E559DF75D638C1C1`). Falta instalar/validar em VM Windows 10 limpa. |
| Inicialização do aplicativo desktop | OK (smoke local) / PENDENTE VM | Servidor portátil iniciou e `/api/healthz` retornou 200 com Node 24 embutido. Falta validar Electron+instalador em VM. |
| Comunicação frontend/backend local | OK (smoke local) / PENDENTE VM | Front servido same-origin pelo Express portátil; healthz OK. Validar navegação completa na VM. |
| Banco de dados local PGlite | OK (código/smoke) / PENDENTE VM | `lib/db/src/portable.ts` usa PGlite em `<dataDir>/banco`, migrações e lock. Smoke local iniciou sem erro. Persistência pós-reboot: PENDENTE VM. |
| Login e autenticação | N/A (fora do escopo atual) | Não há rotas de login no runtime atual. UI indica "sem login". Não implementar fictício. |
| Cadastro e gerenciamento de usuários/servidores | OK (automatizado parcial) / PENDENTE VM | Existe cadastro de servidores (`/servidores`, rotas employees). Testes de rotas/API passaram; validar CRUD completo na UI na VM. |
| Registro de entrada e saída (batida de ponto) | N/A (fora do escopo atual) | Sistema é de arquivo/conferência/despacho de folhas PDF, não relógio de ponto. |
| Consulta de registros e folhas de ponto | OK (automatizado parcial) / PENDENTE VM | Rotas/listagem de timesheets e filtros existem; testes API passaram. Validar UI/filtros/visualização na VM. |
| Cálculo de horas trabalhadas | N/A (fora do escopo atual) | Não há cálculo de horas por batida. Dados de folha vêm do PDF/conferência. |
| Geração e exportação de relatórios | OK (parcial) / PENDENTE VM | Geração de folha PDF implementada (`/api/timesheets/generate`, UI "Gerar PDF"). Exportações adicionais não verificadas/inexistentes. Validar na VM. |
| Leitura e processamento de arquivos PDF | OK (automatizado) | Testes passaram: `pdf-text`, `pdf-raster`, `pdf-page-text`, `ocr`, `timesheet-files`, `file-validation`, `timesheet-pdf`. |
| OCR offline (modelo embutido) | OK (build/smoke) | Build portátil incluiu OCR `por/eng` e runtime tesseract; sem refs Google Fonts no front. Validar PDF digitalizado na VM. |
| Persistência dos dados no banco local | PENDENTE VM | Requer fechar/reabrir e reiniciar Windows na VM. |
| Tratamento de erros e validação de formulários | OK (automatizado parcial) / PENDENTE VM | Validação de PDF/extensão/assinatura, duplicidade, competência não identificada, erros de rota cobertos por testes. Validar UX na VM. |
| Despachos | OK (código/automatizado parcial) / PENDENTE VM | Rotas de dispatch existem; SMTP configurável/simulado conforme ambiente. Validar na VM. |
| Auditoria | OK (código/automatizado parcial) / PENDENTE VM | Rota `/api/audit` e tela de auditoria existem. Validar eventos após operações na VM. |
| Funcionamento offline após instalação | OK (correção aplicada) / PENDENTE VM | Removidas dependências Google Fonts; OCR/PDFium/Node embutidos no portátil. Validar com rede desligada na VM. |
| Encerramento limpo do app | OK (código) / PENDENTE VM | Electron chama `stopServer` no `before-quit`; portable trata SIGINT/SIGTERM/SIGHUP/SIGBREAK e IPC shutdown. Validar na VM. |

## Comandos de verificação executados

```powershell
pnpm --filter @workspace/desktop test                      # 20 pass, 0 fail
pnpm --filter @workspace/api-server run test               # 91 pass, 0 fail
# Smoke portátil (Node 24 embutido, PORT=8099, data dir temp):
# GET http://127.0.0.1:8099/api/healthz -> 200 {"status":"ok"}
pnpm/build portable via node runtime externo                # pronto: dist-portable (636 arquivos)
```

## Pendências para fechar validação

1. Confirmar build do instalador `Ponto-Digital-Setup-1.0.2.exe`.
2. Instalar e testar em VM Windows 10 limpa (checklist `INSTRUCOES_VM_WINDOWS10.md`).
3. Capturar evidências (prints/logs) e atualizar este arquivo/relatório.
