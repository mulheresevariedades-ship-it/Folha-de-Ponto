# Ponto Digital DIGEP — Folha de Ponto

Sistema da DIGEP/UnDF para **receber, conferir, arquivar e despachar as folhas
de ponto** dos servidores. Ele roda como um aplicativo do Windows: instala com
um `.exe`, funciona **sem internet** e guarda tudo num banco local — não é
preciso instalar PostgreSQL nem nenhum outro programa.

O que o sistema faz:

- **Servidores:** cadastro manual (incluir, editar, desativar, reativar) e
  importação por planilha `.xlsx`/`.xls` com prévia ("X novos, Y atualizados,
  Z duplicados") antes de gravar; busca por nome, matrícula ou CPF.
- **Calendário acadêmico:** feriados, recessos e pontos facultativos, por
  planilha (`Data` | `Especificação`) ou manualmente.
- **Gerar folha em PDF:** a folha do mês de cada servidor, já com fins de semana
  e as datas do calendário na coluna *Observação*.
- **Receber folhas preenchidas (PDF):** um ou vários PDFs por vez; o sistema lê
  nome, matrícula e competência (pelo texto do PDF ou por **OCR**, se for
  digitalizado), separa as páginas e arquiva no padrão
  `Folhas_AAAA-MM/Nome_do_Servidor-AAAA-MM.pdf`. Duplicadas são detectadas; a
  versão substituída é guardada como `_OLD_AAAAMMDD-HHMMSS`.
- **Conferência:** revisão humana de cada folha (confirmar, corrigir, rejeitar).
- **Folhas faltantes:** quem ainda não entregou a folha do mês.
- **Despachos:** envio por e-mail das folhas de quem acumula cargo, com
  histórico de sucesso/erro e reenvio dos que falharam (SMTP configurável).
- **Auditoria:** registro de todas as operações.
- **Trava de uso:** só uma pessoa grava por vez; as outras veem "Sistema em uso
  por outro usuário".

> **Sem login, de propósito.** O requisito 5.2 do projeto pede acesso livre (uso
> na rede interna da DIGEP). Por isso não há tela de login nem cadastro de
> usuários do sistema. A folha é preenchida à mão pelo servidor; o sistema não
> registra entrada/saída nem calcula horas — ele cuida do recebimento,
> conferência, arquivo e envio das folhas.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Interface | React 19 + Vite + TypeScript |
| API | Node.js 24 + Express 5 + TypeScript (bundle ESM com esbuild) |
| Banco | PostgreSQL via Drizzle ORM; no aplicativo, **PGlite** (o mesmo PostgreSQL compilado em WASM, gravando em arquivo) |
| PDF | `pdf-lib` (gerar), leitor de texto próprio, `pdfium` (WASM) para imagens |
| OCR | `tesseract.js` (WASM) com modelos `por`/`eng` embutidos |
| Aplicativo Windows | Electron 45 + instalador NSIS (electron-builder) |
| Contrato da API | OpenAPI → hooks React Query e schemas Zod (Orval) |

## Arquitetura

```
┌──────────────── Ponto Digital (Electron) ────────────────┐
│  janela do app ──► http://127.0.0.1:8080  (interface)    │
│        │                                                  │
│        ▼                                                  │
│  backend portátil (Node embutido: runtime\node.exe)      │
│   ├─ API Express  /api/...                                │
│   ├─ PGlite  ──► %LOCALAPPDATA%\PontoDigital\data\banco   │
│   ├─ PDFs    ──► %LOCALAPPDATA%\PontoDigital\data\...     │
│   └─ OCR (tesseract.js + modelos locais)                  │
└──────────────────────────────────────────────────────────┘
```

1. O atalho abre o Electron, que mostra uma tela de abertura.
2. O Electron escolhe uma porta livre (8080–8084, ou outra livre), inicia o
   backend com o Node embutido e espera ele responder.
3. A janela carrega a interface servida pelo próprio backend.
4. Ao fechar a janela, o Electron pede ao backend que feche o banco e libere a
   trava, e só então encerra.

O mesmo backend também roda sem o Electron (modo portátil, `Iniciar-Ponto.bat`)
ou na nuvem com PostgreSQL. Detalhes técnicos estão em `replit.md` e nas seções
de referência abaixo.

## Requisitos mínimos

Para **usar** (computador ou VM):

- Windows 10 de 64 bits (x64), atualizado. Windows 11 também funciona.
- 4 GB de RAM (recomendado para a VM; o app usa cerca de 300–500 MB).
- 1 GB livre em disco (instalador de ~160 MB; dados crescem com os PDFs).
- Não precisa de internet, PostgreSQL, Node ou permissão de administrador.

Para **gerar o instalador**: Windows x64, Node 24, pnpm 9.15 e internet no
primeiro build (ou use o GitHub Actions, que gera o `.exe` sozinho).

## Instalação no Windows 10

1. Abra a página de releases (a 1.0.3 é publicada como **pré-release**
   candidata, porque a VM Windows 10 ainda será validada):
   https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto/releases/tag/v1.0.3
2. Em **Assets**, baixe `Ponto-Digital-Setup-<versão>.exe` (ex.:
   `Ponto-Digital-Setup-1.0.3.exe`). O arquivo `Ponto-Digital-Windows-v<versão>.zip`
   é a mesma versão sem instalador (descompacte e abra `Ponto Digital.exe`).
3. (Opcional) Confira o download no PowerShell e compare com o hash informado
   na release:
   ```powershell
   Get-FileHash "$env:USERPROFILE\Downloads\Ponto-Digital-Setup-1.0.3.exe" -Algorithm SHA256
   ```
4. Dê duplo clique no instalador. Se aparecer **"O Windows protegeu o
   computador"**, clique em **Mais informações → Executar assim mesmo** (o
   instalador não tem certificado comercial de assinatura).
5. A instalação é **por usuário**, sem senha de administrador. Mantenha a pasta
   sugerida e conclua. O app abre sozinho no final.
6. Depois, use o atalho **Ponto Digital** na Área de Trabalho ou no Menu Iniciar.

| O quê | Onde fica |
| --- | --- |
| Programa | `%LOCALAPPDATA%\Programs\Ponto Digital` |
| Dados (banco, PDFs, chave local) | `%LOCALAPPDATA%\PontoDigital\data` |
| Log de inicialização | `%LOCALAPPDATA%\PontoDigital\logs\launcher.log` |

**Desinstalar:** Configurações → Aplicativos → Ponto Digital → Desinstalar. Os
dados em `%LOCALAPPDATA%\PontoDigital\data` **são preservados**; apague a pasta
à mão se quiser começar do zero.

## APRESENTAÇÃO ACADÊMICA — WINDOWS 10 VM

Roteiro objetivo para a apresentação de **02/12/2026**. O passo a passo
detalhado, com checklist e evidências, está em
**[docs/VM-WINDOWS10.md](docs/VM-WINDOWS10.md)**; o roteiro de 10 minutos está em
**[APRESENTACAO_WINDOWS10_VM.md](APRESENTACAO_WINDOWS10_VM.md)**.

### 1. Instalar o hipervisor

- **VirtualBox 7.x** — https://www.virtualbox.org/wiki/Downloads (gratuito).
- **VMware Workstation Player 17** — https://www.vmware.com/products/workstation-player.html
- Instale com as opções padrão e reinicie se o instalador pedir. Em Windows com
  Hyper-V/WSL2 ativo, o VirtualBox 7 usa o modo Hyper-V (mais lento, porém
  funciona); se possível, prefira o VMware Player.

### 2. Criar a VM Windows 10 x64

**VirtualBox:** *Nova* → nome `Win10-PontoDigital` → ISO do Windows 10 →
tipo *Microsoft Windows* → versão *Windows 10 (64-bit)* → 4096 MB de RAM →
2 CPUs → disco VDI de 50 GB (dinâmico) → *Finalizar* → *Iniciar*.

**VMware Player:** *Create a New Virtual Machine* → *Installer disc image file*
(ISO) → *Windows 10 x64* → 50 GB → *Customize Hardware*: 4096 MB e 2 CPUs →
*Finish*.

A ISO oficial do Windows 10 x64 é obtida em
https://www.microsoft.com/software-download/windows10 (a página pode exigir a
ferramenta *Media Creation Tool*). Sem ativação, o Windows 10 funciona para a
demonstração e mostra apenas a marca d'água "Ativar o Windows".

### 3. Configuração recomendada

| Item | Valor |
| --- | --- |
| Sistema | Windows 10 x64 (21H2/22H2) |
| vCPUs | 2 |
| RAM | 4096 MB (mínimo 3072 MB) |
| Disco | 50 GB dinâmico |
| Vídeo | 128 MB, resolução 1366×768 ou maior |
| Rede | NAT durante a instalação; depois pode ser desligada para o teste offline |

Ative a **Área de Transferência Bidirecional** e a **Pasta Compartilhada**
(VirtualBox: *Dispositivos → Inserir imagem de CD dos Adicionais para
Convidado*; VMware: *Manage → Install VMware Tools*).

### 4. Transferir o instalador para a VM

Copie para a VM o instalador da release e a pasta `demo/` (dados fictícios):

- `Ponto-Digital-Setup-1.0.3.exe`
- `Ponto-Digital-Windows-v1.0.3.zip` (alternativa sem instalar)
- `Ponto-Digital-SHA256-1.0.3.txt`
- pasta `demo/` (planilhas/PDFs fictícios)

Opções de transferência:

```powershell
# Dentro da VM, com a pasta compartilhada do VirtualBox montada:
Copy-Item "\\VBOXSVR\Downloads\Ponto-Digital-Setup-1.0.3.exe" "$env:USERPROFILE\Desktop"

# Ou baixe direto na VM (se a rede estiver ligada):
Invoke-WebRequest -Uri "https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto/releases/download/v1.0.3/Ponto-Digital-Setup-1.0.3.exe" -OutFile "$env:USERPROFILE\Desktop\Ponto-Digital-Setup-1.0.3.exe"
```

### 5. Instalar

1. Confira o hash (opcional, mas recomendado):
   ```powershell
   Get-FileHash "$env:USERPROFILE\Desktop\Ponto-Digital-Setup-1.0.3.exe" -Algorithm SHA256
   ```
   Compare com o arquivo `Ponto-Digital-SHA256-1.0.3.txt` da release.
2. Dê duplo clique no `.exe`.
3. Se o SmartScreen aparecer, clique em **Mais informações → Executar assim
   mesmo**. O instalador **não tem certificado comercial**; não desative
   proteções do Windows.
4. A instalação é por usuário (sem UAC). Mantenha a pasta sugerida e conclua.
   O aplicativo abre automaticamente ao final.

### 6. Executar

- Atalho **Ponto Digital** na Área de Trabalho e no Menu Iniciar.
- A primeira abertura leva alguns segundos (tela de abertura laranja).
- A janela carrega a interface servida pelo próprio backend
  (`http://127.0.0.1:8080` ou a primeira porta livre entre 8080–8084).
- Para encerrar, feche a janela: o backend fecha o banco e libera a trava.

### 7. Demonstrar as funcionalidades

Siga os passos da seção [Como usar](#como-usar) com os arquivos de `demo/`:
importar servidores e calendário, gerar folha em PDF, analisar um lote de PDFs
(inclusive o digitalizado, que usa OCR), revisar, ver folhas faltantes e a
auditoria. O roteiro cronometrado está em
[APRESENTACAO_WINDOWS10_VM.md](APRESENTACAO_WINDOWS10_VM.md).

### 8. Verificar o armazenamento dos dados

```powershell
$data = "$env:LOCALAPPDATA\PontoDigital\data"
Get-ChildItem $data                                      # banco, PDFs, uploads
Get-ChildItem "$data\banco"                              # banco PGlite
Get-ChildItem $data -Recurse -Filter *.pdf | Select-Object -First 5 FullName
Get-Content "$env:LOCALAPPDATA\PontoDigital\logs\launcher.log" -Tail 30
```

Feche o aplicativo, abra de novo e confirme que servidores, folhas e auditoria
continuam lá. Isso comprova a persistência local.

### 9. Se algo der errado

| Sintoma | Ação |
| --- | --- |
| "O Windows protegeu o computador" | **Mais informações → Executar assim mesmo** |
| "Editor desconhecido" | Esperado sem certificado comercial; prossiga |
| Smart App Control bloqueia | Teste em outra VM/PC; não é possível reativar sem reinstalar o Windows |
| App não abre | Veja `%LOCALAPPDATA%\PontoDigital\logs\launcher.log` |
| Porta ocupada | O app tenta 8080–8084 e depois uma porta livre |
| Tela em branco | Aguarde a primeira abertura (backend/OCR); confira o log |
| Antivírus reclama | Versão sem assinatura comercial; permita o arquivo |

### 10. Confirmar funcionamento offline

1. Com o sistema aberto, desligue a rede da VM
   (VirtualBox: *Dispositivos → Rede → Desconectar*; ou desconecte o cabo
   virtual em *Configurações → Rede*).
2. Reabra o aplicativo e repita: importar planilha, gerar PDF, analisar PDF
   digitalizado (OCR), revisar e reiniciar a VM.
3. Tudo deve continuar funcionando — banco, OCR e PDF são locais.

## Como usar

Na primeira abertura o banco está vazio. Use os arquivos fictícios de
[`demo/`](demo/README.md):

1. **Servidores →** *Escolher planilha* → `demo/servidores-ficticios.xlsx` →
   *Validar arquivo* → confira o resumo → *Confirmar importação*.
2. **Calendário acadêmico →** importe `demo/calendario-ficticio-2027.xlsx` do
   mesmo jeito (ou use *Nova data*).
3. **Folhas de ponto → Gerar folha em PDF:** escolha um servidor e a competência
   `02/2027` → *Gerar PDF*. A folha abre na tela; *Baixar PDF* salva o arquivo.
4. **Folhas de ponto → Entrada de lote:** *Escolher PDFs* → selecione os PDFs de
   `demo/folhas-pdf/` (e, para mostrar o OCR,
   `demo/folha-digitalizada-DEMO0004-2027-02.pdf`) → *Analisar lote* → confira
   a prévia → *Confirmar e arquivar lote*.
5. Escolha a competência **02/2027** no seletor para ver as folhas. Em cada uma:
   *Visualizar*, *Baixar* ou *Revisar* (confirmar, corrigir ou rejeitar).
6. **Folhas faltantes:** quem ainda não entregou 02/2027.
7. **Despachos:** depois de *Confirmar documento* de quem acumula cargo, a folha
   aparece para envio. Sem SMTP configurado, o envio fica com o status *Erro* e a
   mensagem "SMTP não configurado" — **nenhum e-mail é enviado**.
8. **Auditoria:** todas as operações feitas acima.

## Como gerar o instalador

**Pelo GitHub Actions (recomendado, não precisa de Windows local):** o workflow
*Instalador Windows* roda a cada push na `main`, gera o `.exe` e o `.zip`, instala
os dois num Windows limpo para testar e publica o artefato. Para publicar uma
release, crie uma tag com a versão de `desktop/package.json`:

```bash
git tag v1.0.3
```

```bash
git push origin v1.0.3
```

**Num Windows local:**

```powershell
git clone https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto.git
cd Folha-de-Ponto
pnpm install
pnpm build:installer
```

Saída: `dist-installer\Ponto-Digital-Setup-<versão>.exe`. Para testar sem
instalar: `pnpm build:desktop` → `dist-desktop\win-unpacked\Ponto Digital.exe`.
Detalhes em [Instalador Windows (aplicativo desktop)](#instalador-windows-aplicativo-desktop).

## Solução de problemas

| Sintoma | O que fazer |
| --- | --- |
| "O Windows protegeu o computador" | **Mais informações → Executar assim mesmo** |
| Antivírus ou Smart App Control bloqueia | O instalador não tem assinatura comercial. Permita o arquivo, ou teste em outra VM sem Smart App Control |
| "Acesso negado" / "bloqueado por política" | Política corporativa (WDAC/App Control). Use uma VM pessoal ou peça liberação ao TI |
| O app não abre | Veja `%LOCALAPPDATA%\PontoDigital\logs\launcher.log` |
| Caixa de erro "Ponto Digital" ao abrir | A mensagem diz o motivo em português; o detalhe completo fica no `launcher.log` |
| "Sistema em uso por outro usuário" | Outra janela/estação está gravando. Ela libera ao fechar; se travou, a trava expira sozinha em 30 s |
| Porta ocupada | O app tenta 8080–8084 e depois qualquer porta livre, sozinho |
| Folha digitalizada não foi lida | A página vai para *Revisão*: confira e preencha à mão. Diagnóstico: abra `http://127.0.0.1:8080/api/ocr-diagnostico` |
| Envio de e-mail com erro | Esperado sem SMTP. Configure em **Configurações** se quiser envio real |
| Quero começar do zero | Feche o app e apague `%LOCALAPPDATA%\PontoDigital\data` (apaga **todos** os dados) |
| A tela de PDF fica em branco | Use *Baixar PDF* ou *Abrir em nova aba* |

## Roteiro de apresentação acadêmica

O roteiro de 5 a 10 minutos, com falas e a ordem das telas, está em
**[docs/ROTEIRO-APRESENTACAO.md](docs/ROTEIRO-APRESENTACAO.md)**. O relatório dos
testes executados está em **[docs/RELATORIO-DE-TESTES.md](docs/RELATORIO-DE-TESTES.md)**.

---

# Referência técnica

## Demo local sem banco

Para visualizar e testar a interface sem configurar PostgreSQL, mantenha a API demo
rodando na porta `4000` e a interface na porta `3000`:

```powershell
$env:PORT="4000"
node node_modules\.pnpm\tsx@4.23.13\node_modules\tsx\dist\cli.mjs artifacts\api-server\src\demo.ts
pnpm --filter @workspace\ponto-digital run dev
```

Abra `http://localhost:3000/`. Os dados são sintéticos, ficam apenas em memória e
nenhum e-mail real é enviado.

## Banco de dados (API real)

A API real (`artifacts/api-server/src/index.ts`) lê `DATABASE_URL` do ambiente —
não carrega `.env` automaticamente. Prepare uma vez na raiz do repositório:

```powershell
Copy-Item .env.example .env   # cole a connection string do Neon (o .env não é versionado)
Get-Content .env | Where-Object { $_ -match '^[A-Z_]+=' } | ForEach-Object {
  if ($_ -match '^([A-Z_]+)=(.*)$') { Set-Item "env:$($matches[1])" $matches[2] }
}
pnpm --filter @workspace/db run push    # provisiona as tabelas no Neon
```

Em produção (Vercel), defina `DATABASE_URL` em Settings → Environment Variables;
o deploy não usa `.env`.

> **Porta 5432 bloqueada?** Redes corporativas costumam bloquear a porta 5432 do
> PostgreSQL, o que impede o `push` e a API real na máquina local — nessas redes
> use o modo demo acima ou faça o deploy na Vercel, onde a porta funciona. Se o
> Neon estiver com IP Allow restrito, libere os IPs da Vercel (ou `0.0.0.0/0`).

## Pasta de dados (arquivos arquivados)

Os PDFs arquivados usam a variável `PONTO_DATA_DIR`:

- Caminho absoluto: é usado exatamente como informado.
- Caminho relativo (ex.: `arquivo`): é resolvido contra a **raiz do workspace**,
  não contra o diretório de onde o servidor foi iniciado — assim o app pode rodar de
  qualquer pasta sem perder os arquivos.
- Se não definida, usa `data/` na raiz do workspace.

```powershell
$env:PONTO_DATA_DIR="D:\archive\folhas"   # opcional
pnpm --filter @workspace/api-server run demo
```

## Rodar sem instalar PostgreSQL (modo portátil)

O sistema pode ser copiado para qualquer computador e iniciado sem instalar
nenhum banco: um PostgreSQL embutido (PGlite) grava os dados em arquivo, na
pasta `data/`.

```powershell
pnpm build:portable
```

O comando gera a pasta `dist-portable/` com a API, a interface, o banco
embutido, o OCR e o runtime do Node (baixado uma única vez no build e guardado
em `node_modules/.cache`). Sem internet no build? Aponte um Node 24 já
instalado: `node scripts\portable\package.mjs --runtime "C:\Program Files\nodejs"`.
Basta dar duplo clique em `Iniciar-Ponto.bat`: o
sistema sobe em uma única porta e as demais estações da rede abrem apenas o
navegador no endereço mostrado.

- A pasta de dados (`data/`) guarda o banco, os arquivos e a chave local de
  cifragem — para fazer backup, copie essa pasta com o sistema encerrado.
- **Uma única máquina executa a API.** O banco embutido não trava entre
  processos: duas estações gravando na mesma pasta causam perda de dados. O
  sistema recusa a segunda abertura com uma mensagem clara e, se a execução
  anterior tiver sido encerrada à força, recupera o acesso sozinho.
- O modo portátil usa um `SESSION_SECRET` próprio, guardado em
  `data/SESSION_SECRET.txt`. Não apague esse arquivo: os dados cifrados
  dependem dele.

### Executando de uma pasta de rede compartilhada

O sistema pode rodar direto de um compartilhamento de rede, sem instalação
em cada computador:

1. Copie a pasta do projeto para o compartilhamento (ex.: `\\servidor\FolhaPonto`).
2. Defina `PONTO_DATA_DIR` com o caminho absoluto da pasta de dados **na rede**,
   para que os arquivos não fiquem presos a uma máquina:
   `$env:PONTO_DATA_DIR = "\\servidor\FolhaPonto\data"`.
3. Exporte `DATABASE_URL` no momento de iniciar (o `.env` não é carregado
   automaticamente).
4. Inicie a API: `pnpm --filter @workspace/api-server run dev`; em outra janela,
   o frontend: `pnpm --filter @workspace/ponto-digital run dev`.

Para usar o banco embutido em vez do Postgres, inicie pelo inicializador do
modo portátil — ele já resolve a pasta de dados e dispensa o `DATABASE_URL`.

O lock simples de operações vale também no modo demo: toda gravação exige o
lease de 30 s da sessão (liberado automaticamente ao abandonar; consultas não
são bloqueadas) e, enquanto outro usuário estiver gravando, a interface exibe
"Sistema em uso por outro usuário. Aguarde a conclusão da operação antes de
salvar novas alterações."

## Instalador Windows (aplicativo desktop)

Para entregar o sistema a quem não usa terminal, gere o instalador:

```powershell
pnpm build:installer
```

Saída: `dist-installer/Ponto-Digital-Setup-<versão>.exe` (a versão vem de
`desktop/package.json`). O comando é completo:
compila interface e API, monta o pacote portátil (mesmo `portable.mjs`, mesmo
banco PGlite, mesmo OCR sem Poppler), confere se worker/WASM/modelos `por` e
`eng` e o runtime do Node estão presentes e chama o electron-builder (NSIS).
Nada precisa ser copiado à mão. Para testar sem instalar, `pnpm build:desktop`
gera `dist-desktop/win-unpacked/Ponto Digital.exe`.

O aplicativo não reimplementa a interface: ele inicia o backend portátil numa
porta livre e abre a interface numa janela própria.

| Item | Local |
| --- | --- |
| Programa (instalação por usuário, sem UAC) | `%LOCALAPPDATA%\Programs\Ponto Digital` |
| Dados (banco, PDFs, `SESSION_SECRET`) | `%LOCALAPPDATA%\PontoDigital\data` |
| Log de inicialização | `%LOCALAPPDATA%\PontoDigital\logs\launcher.log` |
| Estado do servidor (porta/PID) | `%LOCALAPPDATA%\PontoDigital\state\server.json` |

- **Porta:** tenta 8080–8084; se estiverem ocupadas, usa uma porta livre do
  sistema. Antes de iniciar, verifica `/api/healthz` + o título da interface
  para reaproveitar um servidor já em execução (clique duplo no atalho não abre
  duas instâncias do backend).
- **Fechamento:** fechar a janela encerra o backend de forma ordenada (fecha o
  banco e libera a trava). Se o processo morrer à força, a próxima abertura
  recupera a trava sozinha — o mesmo mecanismo do modo portátil.
- **Pasta de rede:** crie `%LOCALAPPDATA%\PontoDigital\config.json` com
  `{"dataDir": "\\\\servidor\\compartilhamento\\ponto"}` (ou defina
  `PONTO_DATA_DIR`). O lock de estação única continua valendo.
- **Desinstalar** remove programa e atalhos e **preserva os dados**; para
  backup, copie a pasta `data` com o sistema fechado.
- **Ícone:** a fonte é `assets/icon.png`; gere de novo com `pnpm build:icon`
  (o electron-builder converte para `.ico` no executável, atalhos e
  instalador). Para usar o logo oficial, substitua o PNG e rode o build.
- **Requisitos de build:** Node 24 na máquina de build e internet apenas para
  baixar Electron/NSIS/Node embutido/modelos de OCR na primeira vez. A máquina
  de destino não precisa de nada disso.
- **Build em máquina corporativa com App Control/WDAC:** executáveis sem
  assinatura são bloqueados, inclusive o stub que o electron-builder executa
  para pré-assinar o desinstalador. Nesse caso o `pnpm build:installer` repete a
  etapa com um script NSIS derivado do template do electron-builder (os includes
  são embutidos no arquivo): o desinstalador é gravado no momento da instalação
  (`WriteUninstaller`) e remove atalhos, pasta do programa e registro de
  desinstalação, preservando os dados em `%LOCALAPPDATA%\PontoDigital`. O
  electron-builder avisa que o desinstalador não foi assinado; o arquivo
  distribuído é o instalador.
- **Assinatura de código:** o `.exe` sai sem assinatura (SmartScreen avisa na
  primeira execução). Para entregar assinado, use o workflow
  `Instalador Windows` do GitHub Actions (gera o artefato `Ponto-Digital-Setup`
  e o anexa na release quando a tag é `v*`) ou assine com `signtool` e um
  certificado de code signing antes de distribuir. No workflow, configure os
  secrets `CSC_LINK` (`.pfx` em base64 ou URL) e `CSC_KEY_PASSWORD`; a etapa
  "Conferir instalador e assinatura" falha se o segredo existir e o arquivo não
  estiver assinado de verdade.
- **Assinatura local:** `scripts/desktop/new-test-cert.ps1` cria um certificado
  autoassinado (somente teste) e `scripts/desktop/sign-installer.ps1` assina o
  `.exe` com `Set-AuthenticodeSignature`, sem precisar do `signtool`. O
  certificado de teste só é aceito nas máquinas em que o `.cer` for instalado em
  "Autoridades de Certificação Raiz Confiáveis" e "Editores Confiáveis"; para
  distribuir, use um certificado real.
- O modo portátil clássico (`Iniciar-Ponto.bat`) e o deploy na Vercel não
  mudam; o instalador usa exatamente o mesmo pacote.

## Arquivo permanente em bucket (S3/R2)

Para produção, os PDFs podem ser arquivados em um bucket S3-compatível
(Cloudflare R2, AWS S3, MinIO) em vez da pasta local — no Vercel o disco da
function é efêmero (`/tmp`), então sem bucket os arquivos não sobrevivem a
novos deploys.

- Ative definindo `S3_BUCKET`, `S3_ACCESS_KEY_ID` e `S3_SECRET_ACCESS_KEY`
  (mais `S3_ENDPOINT` e `S3_REGION` para R2/MinIO; veja `.env.example`). Sem
  essas variáveis, o sistema continua usando a pasta local — o modo portátil
  não muda.
- O bucket fica **privado**: o download continua pela API
  (`GET /api/timesheets/:id/file`), o que evita URLs públicas com dados de
  servidores (LGPD).
- As convenções valem igualmente no bucket: a substituição de folha antiga
  grava o `_OLD_AAAAMMDD-HHMMSS` via cópia server-side (o S3 não tem rename).
- A estrutura no bucket espelha a local: `Folhas_AAAA-MM/Nome-AAAA-MM.pdf` e
  `uploads/sources/<hash>.pdf` na raiz do bucket. Use um bucket dedicado.

Passos no Cloudflare R2 (recomendado: free tier e zero custo de egress):
crie a conta, ative o R2, crie o bucket, gere uma API token com permissão de
leitura/escrita no bucket e copie o Access Key ID + Secret + endpoint da
conta. As credenciais vão direto para as variáveis de ambiente (Vercel
Settings → Environment Variables ou `.env` local) — nunca no código nem em
commits.

## Convenções do arquivo de folhas

- Nome oficial sempre no padrão `Folhas_AAAA-MM/Nome_do_servidor-AAAA-MM.pdf`.
- Ao substituir uma folha existente, a versão anterior nunca é apagada: é renomeada
  com o carimbo `_OLD_AAAAMMDD-HHMMSS` dentro da mesma pasta.
- Repetições dentro do mesmo lote não são sobrescritas: entram em `skippedDetails`
  e `duplicatesInBatch` no resultado da API.
- Quando a competência não é identificada no PDF, a API responde `422` com
  `requiresFallbackConfirmation: true`; a gravação só ocorre após confirmação
  explícita do operador (`confirmFallback: true`).
- Planilhas `.xlsx`/`.xls` são validadas pela assinatura real do arquivo (ZIP/OLE2),
  não apenas pela extensão.
- PDFs são validados pelo conteúdo (`%PDF-`), também sem confiar na extensão:
  um arquivo renomeado é recusado com `422`.

## Leitura do texto das folhas em PDF

O reconhecimento da competência, do nome e da matrícula lê o texto do PDF em
quatro etapas, nessa ordem:

1. `pdftotext` (poppler), quando o binário está instalado no computador do
   operador — é a leitura que preserva o layout da folha;
2. a leitura da camada de texto feita em JavaScript puro
   (`artifacts/api-server/src/lib/pdf-text.ts`), que decodifica a página,
   as fontes simples e as fontes compostas com a tabela `/ToUnicode`;
   funciona na Vercel e no modo portátil, sem nenhum programa externo;
3. o OCR, para PDF digitalizado (imagem), feito pelo `tesseract.js` (WASM puro,
   sem binários de sistema) sobre a imagem extraída do próprio arquivo
   (`artifacts/api-server/src/lib/pdf-raster.ts`): o JPEG da página vai intacto
   ao OCR e as imagens em bits crus são montadas em PNG. **Não depende do
   poppler** — funciona na Vercel e no modo portátil;
4. a conferência manual, que só acontece quando nenhuma das etapas acima
   conseguiu ler a página.

Se a página digitalizada não tiver uma imagem aproveitável (folha vetorial
com fonte incorporada, por exemplo), o `pdftoppm` do poppler entra como
segunda tentativa do OCR — quando ele estiver instalado.

Assim, um PDF gerado por Word, Excel ou por um sistema de folha é lido na
Vercel e no modo portátil sem instalar nada, e um PDF digitalizado também é
lido sem instalar nada.

### O que a API devolve

- `competencySource` com `conteudo-pdf` (texto), `ocr-conteudo-pdf` (página
  digitalizada lida por OCR), `fallback` (competência de referência) ou
  `nao-identificada`;
- `ocrApplied: true` quando a página foi lida por OCR e `ocrUnavailable: true`
  quando nenhuma estratégia de OCR funcionou — esse campo só aparece quando
  o problema é real;
- `ocrUnavailableReason` com o motivo da falha (`modelo-indisponivel`,
  `tempo-limite`, `motor-indisponivel` ou `leitura-falhou`), que também vai
  para a nota da folha gravada;
- quando o OCR lê com **confiança baixa** (abaixo de 60), a competência não é
  aceita: a página é marcada para revisão manual, com a nota
  "Leitura por OCR com confiança baixa", em vez de arquivar um dado
  provavelmente errado.

### Diagnóstico do OCR

`GET /api/ocr-diagnostico` mostra a situação do OCR no servidor: se o motor
existe, se o runtime do worker está embarcado (`workerEmbutido`), se o modelo
de idioma está na máquina (e quais arquivos estão lá), quantos modelos estão
no cache e qual foi a última falha. A resposta não traz caminhos de arquivo.
É o primeiro lugar a olhar quando uma folha digitalizada não é lida.

### OCR sem internet (Vercel e modo portátil)

O `tesseract.js` precisa de duas coisas em tempo de execução: o **modelo de
idioma** (português e inglês, cerca de 4 MB) e o **runtime do motor** (o
script do worker e o núcleo WASM, cerca de 19 MB). Nos dois ambientes eles
**entram junto do programa**, então o OCR não depende da internet em tempo de
execução:

- **Vercel**: o build da API copia o runtime do OCR e o modelo para
  `artifacts/api-server/dist/ocr/` e o `vercel.json` embarca essa pasta na
  função (`includeFiles`); em tempo de execução a API lê o modelo do disco e
  aponta o `tesseract.js` para o worker embarcado;
- **modo portátil**: o empacotador (`scripts/portable/package.mjs`) copia o
  runtime junto do bundle e baixa o modelo uma vez para `server/ocr/tessdata/`.

O runtime embarcado importa porque o `tesseract.js` é externo no bundle: ele
carrega o worker por caminho de arquivo (`new Worker(workerPath)`) e o
núcleo por `require('tesseract.js-core/...')`, e nenhum dos dois é um
`require` estático do ponto de entrada — sem a cópia, o empacotador do deploy
não os acompanha, o worker nunca sobe e o OCR trava até o prazo.

Só quando o modelo não está em lugar nenhum a API o baixa do CDN. Para
apontar outro caminho: `PONTO_TESSDATA_PATH`. Para trocar os idiomas:
`PONTO_OCR_LANGUAGES` (por exemplo `por`).

### Limite de tempo do OCR

Todo OCR tem prazo (`PONTO_OCR_TIMEOUT_MS`, padrão 60 s) para carregar o
modelo e ler a imagem. Estourado o prazo, a página é marcada para
conferência manual — o servidor nunca fica preso esperando a rede.

## SMTP (nunca no código)

A senha SMTP nunca fica no repositório. A configuração é salva criptografada no
banco pela tela de Configurações, com fallback pelas variáveis de ambiente:
`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_SECURE`.
A API informa a origem ativa no campo `source` (`database`, `environment`, `none`).

## Testes

As regras puras de nomeação, competência e validação de arquivos têm testes
automatizados:

```powershell
pnpm --filter @workspace/api-server run test
```

A suíte também cobre a leitura de PDF digitalizado de ponta a ponta
(`src/lib/ocr.test.ts`): o modelo de idioma do OCR é baixado da internet na
primeira execução (cerca de 4 MB). Sem internet o teste é ignorado com aviso
— o restante da suíte continua válido. Para desligá-lo de propósito:
`PONTO_OCR_TEST=0`.
## Política de Arquivos e Versionamento

### Arquivos `_OLD_`

Quando uma folha de ponto é reenviada com `replaceDuplicates=true`, o arquivo anterior (corrente) é renomeado para o padrão:

```
NomeServidor-AAAA-MM_OLD_AAAAMMDD-HHMMSS.pdf
```

- **Quando é criado:** ao substituir uma folha duplicada (mesmo servidor + competência + fingerprint).
- **Nomenclatura:** `<nome>-<competência>_OLD_<timestamp>.pdf` (timestamp no formato AAAAMMDD-HHMMSS).
- **Finalidade:** preservação da versão anterior para auditoria e rastreabilidade.
- **Retenção:** arquivos `_OLD_` **não são apagados automaticamente**. A política futura de retenção poderá incluir limpeza periódica (ex.: remover `_OLD_` com mais de 90 dias) ou arquivamento em storage frio. Atualmente, a responsabilidade de limpeza é manual.

### `uploads/sources/`

Diretório usado para armazenar os PDFs originais enviados pelos usuários antes do processamento.

- **Finalidade:** manter a fonte original para reprocessamento, auditoria e reextração de dados.
- **Uso:** cada PDF enviado é salvo em `uploads/sources/` com nome estável (baseado em fingerprint quando identificado, ou nome genérico quando não identificado).
- **Política atual de retenção:** arquivos são mantidos indefinidamente. Não há limpeza automática. A remoção manual deve considerar impacto em auditoria e possibilidade de reprocessamento.

### Modo Portable

O modo portable (`dist-portable`) empacota:

- Runtime Node.js embutido
- Backend (API server)
- Frontend (ponto-digital)
- Banco PGlite (arquivo local)
- OCR (Tesseract + modelos `por`/`eng`)
- PDFium (WASM para rasterização JBIG2/JPX/CCITT)

**Como gerar:**

```bash
pnpm --filter @workspace/api-server run build
# Em seguida, executar o script de empacotamento portable
```

**Como executar:** basta executar o launcher do pacote `dist-portable`. Não requer Node, pnpm, npm, VS Code ou internet. O banco PGlite é criado automaticamente no diretório de dados do usuário.

## Corre��o de OCR para PDFs digitalizados (FlateDecode + DCTDecode)

Bug reproduzido e corrigido em rtifacts/api-server/src/lib/pdf-raster.ts: a extra��o de p�gina descartava imagens **s�-JPEG** (DCTDecode, inclusive **JPEG dentro de FlateDecode**, como nos PDFs digitalizados da DIGEP), gerando uma p�gina **em branco** e **OCR vazio**. composePage agora devolve 
ull nesse caso e a p�gina � renderizada pelo **PDFium** (WASM embarcado, sem Poppler). **OCR_MIN_CONFIDENCE n�o foi rebaixado**; confian�a baixa continua marcando **revis�o manual**; nada � inventado. Teste de regress�o em pdf-raster.test.ts. Evid�ncia detalhada em RELATORIO_TESTES_OCR_COMPLETO.md. **v1.0.3 n�o sobrescrita; v1.0.4 n�o publicada.**
