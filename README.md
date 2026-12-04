# Ponto Digital — Folha de Ponto (DIGEP/UnDF)

Sistema desktop para **arquivo, conferência, revisão e despacho de folhas de ponto** da DIGEP/UnDF. A aplicação recebe PDFs de folhas, extrai dados (camada de texto + OCR quando necessário), organiza por servidor/competência, identifica pendências, permite revisão manual, gera folha em PDF e registra auditoria localmente.

> **Escopo real do sistema (importante):** este repositório implementa o fluxo de *arquivo/conferência/despacho* de folhas em PDF. Ele **não** é um sistema de batida de ponto em tempo real (entrada/saída com relógio) e **não** possui login/autenticação de usuários no runtime atual. O cadastro existente é de **servidores** (pessoas cujas folhas são arquivadas), não de contas de acesso.

## Status para apresentação acadêmica (Windows 10 VM)

- **Versão do app desktop:** `1.0.3` (`desktop/package.json`)
- **Alvo:** Windows 10 x64, execução local, offline após instalação
- **Instalador esperado:** `dist-installer/Ponto-Digital-Setup-1.0.3.exe`
- **Validação em VM Windows 10:** **não declarada como aprovada automaticamente neste ambiente**. Este workspace executou testes automatizados e smoke tests locais em Windows; a validação final deve ser feita na VM Windows 10 conforme `INSTRUCOES_VM_WINDOWS10.md` e registrada em `RELATORIO_TESTES.md`.
- **Correção de OCR e validação ponta a ponta:** resultados, evidências e pendências em `RELATORIO_TESTES_OCR_COMPLETO.md` (atualizado em 04/12/2026; v1.0.4 ainda **não** publicada).

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Desktop | Electron 45, electron-builder/NSIS |
| Frontend | React 19, Vite 7, TanStack Query, Wouter, Tailwind CSS 4, Radix/shadcn |
| Backend/API | Node.js, Express 5, TypeScript/TSX |
| Banco local | PGlite (PostgreSQL embutido em arquivo) + Drizzle ORM |
| PDF/OCR | pdf-lib, PDF.js/texto puro, `@hyzyla/pdfium` (WASM), Tesseract.js (WASM, `por`+`eng`) |
| Empacotamento | Script portátil próprio (`scripts/portable/package.mjs`) + runtime Node embutido |
| Testes | `node --test` (API e desktop launcher) |

## Arquitetura

```text
Electron (main.js)
  ├─ mostra splash
  ├─ resolve pasta de dados (%LOCALAPPDATA%\PontoDigital\data ou config)
  ├─ inicia backend portátil (runtime/node.exe + server/portable.mjs)
  ├─ aguarda /api/healthz + <title>Ponto Digital</title>
  └─ abre janela para http://127.0.0.1:<porta>/

Backend portátil (Express)
  ├─ serve API /api/*
  ├─ serve frontend compilado (server/front) same-origin
  ├─ abre PGlite em <dataDir>/banco
  ├─ aplica migrações
  ├─ guarda SESSION_SECRET em <dataDir>/SESSION_SECRET.txt
  └─ usa lock de estação única (LOCK-PONTO.json)

Frontend (React/Vite)
  └─ consome /api/* na mesma origem (desktop/portátil)
```

### Diretórios principais

- `desktop/` — Electron main/launcher, testes e configuração de instalador.
- `scripts/portable/` — empacotamento do modo portátil (backend, front, OCR, PDFium, Node embutido).
- `scripts/desktop/` — build do instalador/assinatura/smoke test.
- `artifacts/api-server/` — API Express, rotas, processamento de PDF/OCR, entrada portátil.
- `artifacts/ponto-digital/` — frontend React.
- `lib/db/` — schema Drizzle, migrações, PGlite/portable.
- `dist-portable/` — saída do build portátil.
- `dist-installer/` — saída do instalador NSIS.

## Requisitos mínimos

### Para executar o instalador na VM (usuário final/apresentação)

- Windows 10 x64 (64 bits).
- Permissão para instalar aplicativo por usuário (instalação padrão não pede administrador).
- Espaço em disco: ~500 MB livres (instalador + app + dados).
- RAM recomendada: 4 GB+ (8 GB recomendado na VM).
- Internet: **não necessária** após instalação (fontes externas foram removidas do build para funcionamento offline).

### Para compilar a partir do código (desenvolvedor)

- Windows x64 para gerar instalador NSIS.
- Node.js 24.x.
- pnpm 9.x (ou compatível; o repo declara `pnpm@9.15.0`).
- Internet na primeira compilação (Electron/NSIS/runtime Node/modelos OCR, conforme cache).

## Instalação no Windows 10 (usuário final)

1. Obtenha `Ponto-Digital-Setup-1.0.2.exe` (da pasta `dist-installer/` após build, ou do Release oficial).
2. (Opcional) Confira o hash SHA256 publicado junto ao instalador:
   ```powershell
   Get-FileHash .\Ponto-Digital-Setup-1.0.2.exe -Algorithm SHA256
   ```
   Compare com o arquivo `.sha256` do release/build.
3. Dê duplo clique no instalador.
4. Se aparecer SmartScreen ("O Windows protegeu o computador"), clique em **Mais informações** → **Executar assim mesmo** (comum para executável sem assinatura de autoridade confiável).
5. Conclua a instalação. O app pode ser aberto pelo atalho **Ponto Digital** (Área de Trabalho/Menu Iniciar).

### Onde os dados ficam

| Item | Caminho |
|---|---|
| Programa | `%LOCALAPPDATA%\Programs\Ponto Digital` |
| Dados (banco, PDFs, `SESSION_SECRET`) | `%LOCALAPPDATA%\PontoDigital\data` |
| Log do launcher | `%LOCALAPPDATA%\PontoDigital\logs\launcher.log` |
| Estado do servidor | `%LOCALAPPDATA%\PontoDigital\state\server.json` |
| Config opcional | `%LOCALAPPDATA%\PontoDigital\config.json` |

Para backup: feche o app e copie `%LOCALAPPDATA%\PontoDigital\data`.

## Como executar na VM Windows 10

Consulte o passo a passo detalhado em **`INSTRUCOES_VM_WINDOWS10.md`**. Resumo:

1. Criar VM Windows 10 x64 (VirtualBox/VMware), 2+ vCPU, 4–8 GB RAM, 40+ GB disco.
2. Instalar Windows 10 e Guest Additions/VM Tools (para pasta compartilhada/clipboard).
3. Copiar o instalador `Ponto-Digital-Setup-1.0.2.exe` para a VM.
4. Instalar e abrir o Ponto Digital.
5. Validar fluxo principal: Dashboard → Servidores → Folhas (upload PDF) → Conferência/Revisão → Faltantes → Despachos → Auditoria → Configurações.
6. Fechar, reabrir e reiniciar a VM para confirmar persistência.

## Como usar as funcionalidades

### Visão geral (Dashboard)
- Selecione a **competência** (AAAA-MM).
- Acompanhe métricas: recebidas, reconhecidas, em conferência, baixa confiança, arquivadas, despachos.
- A fila mostra folhas pendentes de revisão/arquivo.

### Servidores
- Cadastre servidores (nome, matrícula, CPF, cargo, carga horária etc.).
- Importe lista por planilha (quando aplicável pela UI).
- Reative servidor inativo. Cadastro é de servidores da folha, não conta de login.

### Folhas de ponto
- **Entrada de lote:** selecione um ou vários PDFs, clique **Analisar lote**, revise a prévia e **Confirmar e arquivar lote**.
- O sistema identifica competência/nome/matrícula por texto do PDF e/ou OCR.
- PDFs com competência não identificada exigem confirmação explícita da competência de referência.
- Duplicidades podem ser tratadas com confirmação (versão anterior preservada como `_OLD_...`).
- **Revisão:** corrija nome/matrícula/competência/observação e confirme, marque pendente ou rejeite.
- **Gerar PDF:** selecione servidor + competência e gere a folha em PDF para visualização/download.
- **Visualizar/Baixar:** abre o PDF arquivado.

### Folhas faltantes
- Consulta servidores sem folha arquivada para a competência selecionada.

### Calendário acadêmico
- Cadastre datas especiais (feriado, recesso, ponto facultativo, suspensão, outro).
- Importação por arquivo, quando disponível na tela.

### Despachos
- Registra/acompanha despachos. Em ambiente sem SMTP configurado, o envio pode ser simulado/conforme configuração local.

### Configurações
- Configuração SMTP (salva localmente/criptografada no banco conforme implementação). Não colocar senha no repositório.

### Auditoria
- Trilha de eventos registrados pela API (processamento, revisão, cadastros, etc.).

## Como gerar o instalador

No Windows x64, com Node 24 e pnpm:

```powershell
git clone https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto.git
cd Folha-de-Ponto
pnpm install --frozen-lockfile
pnpm build:installer
```

Saída: `dist-installer/Ponto-Digital-Setup-1.0.2.exe`.

Comandos úteis:

```powershell
pnpm test:desktop          # testes do launcher Electron
pnpm --filter @workspace/api-server run test  # testes da API
pnpm build:portable        # monta dist-portable
pnpm build:desktop         # app descompactado (dist-desktop/win-unpacked)
pnpm build:installer       # instalador NSIS
```

> Observação: o build do instalador precisa de Windows. `build:desktop`/`build:installer` usam o pacote portátil e verificam OCR/PDFium/runtime antes de empacotar.

## Modo portátil (sem instalar)

```powershell
pnpm build:portable
```

Depois execute `dist-portable\Iniciar-Ponto.bat`. O backend e frontend sobem localmente; dados ficam na pasta `data` do pacote portátil (ou conforme configuração do launcher).

## Testes

### Automatizados executados neste workspace

Veja `RELATORIO_TESTES.md` para evidências, datas e limitações.

- `pnpm --filter @workspace/desktop test` — launcher Electron.
- `pnpm --filter @workspace/api-server run test` — regras de PDF/OCR/arquivamento/rotas.

### Testes manuais obrigatórios na VM Windows 10

- Instalar `.exe` na VM limpa.
- Abrir app, confirmar carregamento local.
- Cadastrar servidor, importar/enviar PDF, revisar, consultar faltantes, gerar PDF, verificar despacho/auditoria.
- Fechar/reabrir app e validar persistência.
- Reiniciar Windows e validar persistência.
- Testar sem internet (após instalação).

## Solução de problemas

| Sintoma | Causa provável | Ação |
|---|---|---|
| SmartScreen bloqueia | Executável sem reputação/assinatura confiável | "Mais informações" → "Executar assim mesmo" ou usar certificado confiável |
| "Editor desconhecido" | Sem assinatura confiável | Prosseguir se origem for confiável; em produção, assinar instalador |
| App não abre | Porta ocupada, dados corrompidos, bloqueio AV/WDAC | Ver `%LOCALAPPDATA%\PontoDigital\logs\launcher.log`; fechar instância anterior; testar porta livre |
| Erro ao processar PDF | PDF inválido/digitalizado difícil/sem texto | Verificar se arquivo é PDF válido; usar revisão manual; consultar `/api/ocr-diagnostico` em ambiente de diagnóstico |
| OCR indisponível | Modelo/runtime ausente no pacote | Rebuild portátil/instalador; conferir `server/ocr/tessdata` e `server/ocr/tesseract` |
| Dados "sumiram" | Pasta de dados diferente | Verificar `%LOCALAPPDATA%\PontoDigital\data` e `config.json` (`dataDir`) |
| Segunda instância não abre | Single-instance lock do Electron | Usar a janela já aberta; verificar processo em execução |
| Build falha no Windows | Node/pnpm incorretos, deps win32 ausentes | Usar Node 24, pnpm 9, `pnpm install`; confirmar binários win32-x64 (esbuild/rollup/lightningcss/oxide) |

## Roteiro de apresentação acadêmica

Consulte **`ROTEIRO_APRESENTACAO.md`** (5–10 min). Inclui abertura na VM, instalação/abertura, fluxo principal, geração de PDF, persistência e encerramento com resumo da arquitetura.

## Segurança e boas práticas

- Não commitar `.env`, senhas SMTP, tokens ou dados reais.
- Usar dados fictícios na demonstração.
- O instalador não deve apagar dados do usuário na desinstalação (`deleteAppDataOnUninstall=false`).
- Backups devem ser feitos com o app fechado.

## Documentação complementar

- `INSTRUCOES_VM_WINDOWS10.md` — preparação da VM e checklist.
- `RELATORIO_TESTES.md` — testes executados, resultados e pendências manuais.
- `ROTEIRO_APRESENTACAO.md` — roteiro de demo.
- `replit.md` — notas de desenvolvimento/ambiente.
