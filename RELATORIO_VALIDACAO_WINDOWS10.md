# Relatório de validação — Ponto Digital v1.0.3 (Windows 10 VM)

**Data da validação:** 01/12/2026
**Versão avaliada:** 1.0.3
**Artefatos avaliados:** `Ponto-Digital-Setup-1.0.3.exe` e `Ponto-Digital-Windows-v1.0.3.zip`
**Dados usados:** somente fictícios ([`demo/`](demo/README.md))

> **Status em uma frase:** o instalador, o ZIP, o backend embutido, o banco PGlite,
> o OCR, a API, a interface Electron e o encerramento/persistência foram
> **executados e aprovados em Windows 11 Pro (build 26300)**; a **validação
> manual em VM Windows 10 x64 NÃO foi executada** nesta rodada (não havia VM
> Windows 10 disponível). Por isso a release foi publicada como **candidata
> (pré-release)** em
> [github.com/.../releases/tag/v1.0.3](https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto/releases/tag/v1.0.3),
> não como estável.

> **Atualização 02/12/2026 08:30 — tentativa real de VM Windows 10 x64.**
> A VM foi criada com QEMU 11.1 + WHPX, ISO oficial Windows 10 Enterprise
> Evaluation 22H2 x64 (SHA-256 `ef731273…8d668`) e instalação não assistida. A
> imagem do Windows **foi aplicada** (disco de 9,91 GiB), mas:
> (a) o **WHPX travou no primeiro reboot** (`WHPX: Unexpected VP exit code 4`);
> (b) ao cair para **TCG** (software), o **host suspendeu duas vezes** no meio
> do boot (eventos Kernel-Power 42/107 às 23:43 e 07:57);
> (c) o guest terminou na **tela de Recuperação do Windows** (“Windows didn’t
> load correctly”), sem concluir o primeiro logon.
> O disco de dados `PONTO_DATA` foi reconhecido pelo Windows, mas a pasta
> `results/` ficou vazia — **nenhum teste automatizado chegou a rodar**.
> Conclusão honesta: os 12 itens na VM Windows 10 estão **NÃO EXECUTADOS**.
> Evidências no host: `C:\Users\Jasmine\vm-win10\logs\continuacao.log`,
> `...\logs\boot1d-qemu-err.log`, `...\captures\rec-1.png`,
> `...\captures\rec-2.png` e `...\vm\disk.qcow2` (9,91 GiB).
> A release **permanece pré-release**. O roteiro de apresentação com o que está
> realmente provado está em [`COLA_APRESENTACAO_15MIN.md`](COLA_APRESENTACAO_15MIN.md).

---

## 1. Ambiente real dos testes

| Item | Valor |
| --- | --- |
| Sistema operacional | Microsoft Windows 11 Pro, build **26300** (`Windows_NT 10.0.26300 x64`) |
| É VM Windows 10? | **NÃO** — é o host Windows 11; nenhuma VM Windows 10 foi criada/executada |
| Node do build | v22.23.5 (o instalador embute o Node v24.12.0) |
| pnpm | 9.15.0 |
| Instalador | `dist-installer/Ponto-Digital-Setup-1.0.3.exe` (150,7 MB) |
| ZIP portátil | `dist-installer/Ponto-Digital-Windows-v1.0.3.zip` (210,6 MB) |
| Assinatura do `.exe` | **`NotSigned`** (sem certificado comercial; nenhum signatário) |

**Por que isso importa:** aprovar em Windows 11 **não** é o mesmo que aprovar em
Windows 10. As diferenças que ainda precisam de conferência manual são o
SmartScreen/antivírus do Windows 10, os atalhos do instalador NSIS no Windows 10,
o `node.exe` embutido sob `%LOCALAPPDATA%` e o comportamento após reiniciar a VM.

---

## 2. Artefatos e integridade

| Arquivo | Tamanho | SHA-256 |
| --- | --- | --- |
| `Ponto-Digital-Setup-1.0.3.exe` | 157.990.985 bytes | `f06aa592669ca339b090fb41df4c77019ae5c81bb2b1f57b451588ac412e57de` |
| `Ponto-Digital-Windows-v1.0.3.zip` | 220.876.839 bytes | `212a2ee55d92c9fb9470fbb54f6819d932d81a327da68532dea3a2af09c3632e` |

O arquivo `dist-installer/Ponto-Digital-SHA256-1.0.3.txt` contém os dois hashes
no formato usado por `sha256sum`/`Get-FileHash`.

> Os hashes acima são dos artefatos gerados e validados **localmente** nesta
> máquina. O build do GitHub Actions gera os próprios binários (o NSIS não é
> reproduzível byte a byte) e publica um `Ponto-Digital-SHA256-1.0.3.txt`
> correspondente. Ao baixar, compare sempre com o hash anexado à release.

**Assinatura:** `Get-AuthenticodeSignature` retornou **`NotSigned`**. O Windows
pode exibir "O Windows protegeu o computador" (SmartScreen) na primeira execução.
O procedimento correto é **Mais informações → Executar assim mesmo**; não é
necessário (nem recomendado) desativar proteções do sistema.

---

## 3. Testes automatizados (executados)

Todos os comandos abaixo foram executados **neste host Windows 11**, a partir da
raiz do repositório, na versão 1.0.3.

| Verificação | Comando | Resultado | Evidência |
| --- | --- | --- | --- |
| Typecheck (libs, API, interface, scripts) | `pnpm run typecheck` | **APROVADO** | 4 projetos, sem erros |
| Testes da API | `pnpm --filter @workspace/api-server test` | **APROVADO** | 97 testes, 97 passaram, 0 falhas |
| Testes do desktop/launcher | `pnpm --filter @workspace/desktop test` | **APROVADO** | 20 testes, 20 passaram, 0 falhas |
| Build do instalador NSIS | `pnpm build:installer` | **APROVADO** | `dist-installer/Ponto-Digital-Setup-1.0.3.exe` (150,7 MB) |
| Smoke test instalador + ZIP | `scripts/desktop/smoke-test-installed.ps1` | **APROVADO** | 3/3 execuções: healthcheck, UI montada, banco criado, encerramento gracioso (logs em `dist-installer/smoke-logs/`) |
| Validação funcional do instalado | `node scripts/desktop/validate-installed.mjs` | **APROVADO** | **22/22** verificações (ver seção 4) |

### 3.1 Smoke test do instalador e do ZIP

| Execução | Origem | Resultado |
| --- | --- | --- |
| 1/3 | Instalado (`/S` em pasta temporária) | APROVADO — porta 8080, UI montada, dados presentes, encerramento gracioso |
| 2/3 | Instalado (segunda abertura) | APROVADO — persistência e reabertura |
| 3/3 | ZIP portátil (extraído) | APROVADO — o ZIP sobe sem instalação |

Logs: `dist-installer/smoke-logs/launcher-run-1.log` a `launcher-run-3.log`.

---

## 4. Validação funcional do aplicativo instalado (22/22)

O script instala o `.exe` silenciosamente em uma pasta temporária, abre o
aplicativo Electron real, reutiliza a sessão de edição da própria janela (via
Chrome DevTools Protocol, porque o sistema é *single-writer*), exercita a API
real, fecha, reabre e confere a persistência.

| # | Verificação | Resultado | Evidência |
| --- | --- | --- | --- |
| 1 | Instalação silenciosa por usuário | APROVADO | `exit 0`; executável instalado |
| 2 | Backend inicia automaticamente | APROVADO | porta 8080 |
| 3 | Interface servida pelo backend | APROVADO | `index.html` com `#root` + bundle React |
| 4 | Sessão da interface (CDP) | APROVADO | sessão `digep-…` lida da janela |
| 5 | Obter trava de edição | APROVADO | HTTP 200, `heldByThisClient=true` |
| 6 | Dashboard responde | APROVADO | HTTP 200 |
| 7 | Cadastrar servidor | APROVADO | HTTP 201, id=1 |
| 8 | Consultar servidor cadastrado | APROVADO | HTTP 200, 1 resultado |
| 9 | Cadastrar data no calendário | APROVADO | HTTP 201 |
| 10 | Gerar folha em PDF | APROVADO | 6.207 bytes, `%PDF-` válido |
| 11 | Analisar lote (texto + OCR) | APROVADO | 4 entradas, OCR aplicado (55%), 0 erros |
| 12 | Arquivar lote | APROVADO | HTTP 201, 4 criadas, 0 ignoradas |
| 13 | Consultar folhas da competência | APROVADO | 4 folhas em 02/2027 |
| 14 | Confirmar folha (revisão) | APROVADO | HTTP 200 |
| 15 | Registrar auditoria | APROVADO | 8 eventos |
| 16 | Diagnóstico do OCR | APROVADO | motor disponível, modelos `por`/`eng` locais |
| 17 | Fechar aplicativo (gracioso) | APROVADO | `exit 0`, log "Ponto Digital encerrado" |
| 18 | Persistência após fechar e reabrir | APROVADO | servidor=1, folhas=4 |
| 19 | Segundo encerramento gracioso | APROVADO | `exit 0` |
| 20 | Banco local (PGlite) criado | APROVADO | `data\banco` |
| 21 | Pasta de dados criada | APROVADO | `data\` |
| 22 | PDFs arquivados no padrão | APROVADO | `Folhas_2027-02\Nome-2027-02.pdf` |

Relatório bruto: `dist-installer/validation/validation.md` e
`dist-installer/validation/validation.json`.

---

## 5. Checklist obrigatório da VM Windows 10

Os 12 itens abaixo são os do guia [`docs/VM-WINDOWS10.md`](docs/VM-WINDOWS10.md).
A coluna **Resultado** refere-se **exclusivamente à execução em VM Windows 10
x64**, que não ocorreu. A coluna "Equivalente automatizado" registra o teste que
foi feito no host Windows 11 — **não substitui** a VM.

| # | Verificação (VM Win10) | Resultado na VM Win10 | Equivalente automatizado (Windows 11) |
| --- | --- | --- | --- |
| 1 | Instalação pelo `.exe`, atalhos, sem admin | **NÃO EXECUTADO** | Instalação silenciosa `exit 0` (instalador 1.0.3) |
| 2 | Inicialização pelo atalho | **NÃO EXECUTADO** | Backend + interface Electron montados (smoke e funcional) |
| 3 | Frontend ↔ backend / trava de edição | **NÃO EXECUTADO** | HTTP 200, `heldByThisClient=true` |
| 4 | Banco de dados / importar servidores | **NÃO EXECUTADO** | Cadastro via API 201; PGlite criado |
| 5 | Cadastro e consulta | **NÃO EXECUTADO** | Cadastro 201, busca retorna 1 resultado |
| 6 | Geração de folha/relatório | **NÃO EXECUTADO** | PDF de 6.207 bytes gerado |
| 7 | Leitura de PDF (texto + OCR) | **NÃO EXECUTADO** | Lote 4/4, OCR 55%, arquivamento 4/4 |
| 8 | Uso sem internet | **NÃO EXECUTADO** | OCR local e backend local; rede não usada |
| 9 | Fechar e reabrir (sem `node.exe` órfão) | **NÃO EXECUTADO** | Encerramento gracioso 2/2 e persistência |
| 10 | Reiniciar o Windows | **NÃO EXECUTADO** | Persistência após fechar/reabrir (sem reboot real) |
| 11 | Segunda abertura (instância única) | **NÃO EXECUTADO** | Comportamento de instância única existe no `main.js`, não exercitado aqui |
| 12 | Despacho sem SMTP | **NÃO EXECUTADO** | Coberto pelos testes de API; não executado no app instalado |

> **Conclusão do checklist:** **0 de 12** itens da VM Windows 10 foram
> executados. O sistema **não pode ser declarado "homologado para Windows 10"**
> até que os 12 itens sejam preenchidos na VM.

### 5.1 Tentativa de executar a VM nesta máquina (01/12/2026)

Antes de encerrar a validação, foi feita uma tentativa real de localizar ou
subir uma VM Windows 10 no host. Resultado: **bloqueada pelo ambiente**, sem
nenhuma alegação de teste em Windows 10.

| Verificação | Resultado |
| --- | --- |
| `HypervisorPresent` (WMI) | `True` — há hipervisor em execução (Hyper-V/WSL2/VBS) |
| `VirtualizationFirmwareEnabled` / `VMMonitorModeExtensions` | `False` / `False` na leitura WMI (sob Hyper-V essa leitura não é conclusiva) |
| VirtualBox (`VBoxManage`) | **não instalado** |
| VMware (`vmrun`) | **não instalado** |
| QEMU (`qemu-system-x86_64`) | **não instalado** |
| libvirt (`virsh`) | **não instalado** |
| Serviços `vmms` / `vmcompute` (Hyper-V) | **ausentes** |
| Módulo `Get-VM` | **indisponível** |
| Permissão da sessão | **não administrador** (instalar hipervisor/ferramentas exigiria UAC) |
| ISO do Windows 10 | **nenhuma** encontrada em Downloads, Desktop, Documents, `C:\`, `D:\` ou `E:\` |
| VM existente (`.vbox`, `.vmx`, `.vhd`, `.vhdx`) | **nenhuma** encontrada |

**O que falta para concluir de verdade:** uma ISO oficial do Windows 10 x64
(~5 GB), permissão de administrador para instalar/ativar o hipervisor e,
provavelmente, um reinício do host. Nada disso estava disponível nesta sessão;
por isso os 12 itens continuam **NÃO EXECUTADOS**. O caminho recomendado é
seguir [`docs/VM-WINDOWS10.md`](docs/VM-WINDOWS10.md) na máquina que terá a VM.

---

## 6. Correções feitas nesta rodada

1. **Workflow `.github/workflows/windows-installer.yml`**
   - nome do artefato passou de `v1.0.2` fixo para `v${{ env.APP_VERSION }}`;
   - versão lida de `desktop/package.json`;
   - adicionado `pnpm run typecheck`;
   - ZIP e SHA-256 passaram a ser conferidos/gerados e publicados;
   - release de tag `v*` publicada como **pré-release** com aviso explícito de
     que a VM Windows 10 ainda precisa ser validada.
2. **Script de validação funcional** `scripts/desktop/validate-installed.mjs`
   - instala o `.exe`, abre o Electron, usa a sessão real da janela via CDP,
     exercita API/PDF/OCR/lote/revisão/auditoria, fecha/reabre e confere a
     persistência;
   - 22/22 verificações aprovadas.
3. **README** — seção `APRESENTAÇÃO ACADÊMICA — WINDOWS 10 VM` com o passo a
   passo da VM e caminho real dos dados (`data\banco`, PDFs em
   `data\Folhas_AAAA-MM`, `data\uploads`).
4. **Roteiro** `APRESENTACAO_WINDOWS10_VM.md` criado (≈10 min, com contingência).
5. **Runtime embutido do Node (`scripts/portable/node-runtime.mjs`)** — o
   primeiro build da tag `v1.0.3` no GitHub Actions falhou ao extrair o
   `node.exe` do ZIP oficial (o `Expand-Archive` terminou sem erro e sem o
   executável). Correções:
   - o ZIP baixado passou a ser validado (assinatura `PK`, tamanho mínimo) e um
     ZIP inválido é descartado, não reutilizado do cache;
   - extração tenta `Expand-Archive` e, se não achar `node.exe`, tenta `tar` e
     procura o executável recursivamente;
   - se o download/extrator falhar, o build usa o próprio Node que o executa
     (Windows, versão 22+) em vez de quebrar a release;
   - a pasta temporária de extração é removida após o uso, deixando no cache
     apenas o ZIP válido.
   Testado localmente com cache limpo (Node v24.12.0) e com ZIP corrompido
   (fallback para o Node do build e recuperação no build seguinte).

---

## 7. Campos finais

| Campo | Valor |
| --- | --- |
| **Resultado geral (host Windows 11)** | **APROVADO** — 22/22 funcional, 97/97 API, 20/20 desktop, 3/3 smoke |
| **Validação em VM Windows 10 x64** | **NÃO EXECUTADA** — tentativa em 01/12/2026 bloqueada: sem hipervisor, sem ISO e sem permissão de administrador |
| **Itens do checklist Win10 aprovados** | **0 de 12** |
| **Assinatura de código** | **AUSENTE (`NotSigned`)** — SmartScreen pode avisar |
| **Artefatos gerados** | `.exe`, `.zip`, `Ponto-Digital-SHA256-1.0.3.txt` |
| **Status de publicação** | **PUBLICADA como pré-release / candidata** em 02/12/2026 (não estável enquanto a VM Win10 não for validada) |
| **Risco residual** | Médio — falta a execução real em Windows 10 (SmartScreen, atalhos NSIS, offline e reboot) |
| **Recomendação para 02/12/2026** | Instalar o `.exe` na VM Windows 10, executar os 12 itens e preencher a coluna *Resultado* de `docs/VM-WINDOWS10.md` **antes** da apresentação |

---

## 8. Publicação no GitHub (release candidata)

A release foi gerada pelo workflow **Instalador Windows** do GitHub Actions a
partir da tag `v1.0.3` (commit `116c7fa`), com **pré-release** habilitada.

- **Página:** https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto/releases/tag/v1.0.3
- **Workflows:** push da `main` e tag `v1.0.3` — ambos **success**.
- **Smoke test no runner Windows:** 3/3 execuções aprovadas (instalado 1,
  instalado 2 e ZIP portátil), com healthcheck, UI montada, banco criado e
  encerramento gracioso.
- **Runtime embutido no CI:** Node **v24.12.0** (download oficial; o fallback
  não foi necessário).
- **Assinatura:** `NotSigned` (sem certificado; SmartScreen pode avisar).

Artefatos publicados (hashes gerados pelo próprio CI):

| Arquivo | Tamanho | SHA-256 |
| --- | --- | --- |
| `Ponto-Digital-Setup-1.0.3.exe` | 157.991.070 bytes | `7662a94b00097748b4b67984f3eaa44ccc0423c3f59a524ffa78fb4f44b56154` |
| `Ponto-Digital-Windows-v1.0.3.zip` | 226.642.407 bytes | `52626f29c26df7324a617830072de3dcd09353d0e3defa5a9c54c9f3ddf6dc8a` |

O arquivo `Ponto-Digital-SHA256-1.0.3.txt` anexado à release contém exatamente
esses dois hashes (conferido contra o `digest` dos assets na API do GitHub).

> **Por que os hashes diferem dos locais?** O NSIS e o ZIP não são reprodutíveis
> byte a byte (timestamps/ordem de arquivos). Os artefatos da release são os do
> CI e devem ser verificados pelo `Ponto-Digital-SHA256-1.0.3.txt` publicado
> junto deles — não pelo hash local desta máquina.

---

## 9. Como repetir a validação

```powershell
# Na raiz do repositório, com Node 22+ no PATH:
pnpm run typecheck
pnpm --filter @workspace/api-server test
pnpm --filter @workspace/desktop test
pnpm build:installer

# Smoke test do instalador + ZIP (3 execuções)
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\desktop\smoke-test-installed.ps1 `
  -InstallerPath .\dist-installer\Ponto-Digital-Setup-1.0.3.exe `
  -ZipPath .\dist-installer\Ponto-Digital-Windows-v1.0.3.zip

# Validação funcional do aplicativo instalado (22 verificações)
node .\scripts\desktop\validate-installed.mjs `
  --installer .\dist-installer\Ponto-Digital-Setup-1.0.3.exe `
  --out .\dist-installer\validation
```

Para a VM Windows 10, siga `docs/VM-WINDOWS10.md` e registre as evidências neste
arquivo (substituindo **NÃO EXECUTADO** por **APROVADO**/**FALHOU** após cada
teste real).
