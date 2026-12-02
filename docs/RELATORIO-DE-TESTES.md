# Relatório de testes — preparação para a VM Windows 10

**Data:** 01/12/2026 · **Versão:** 1.0.3 · **Dados:** somente fictícios
([`demo/`](../demo/README.md))

> Este documento registra os testes de **desenvolvimento** (contêiner Linux e
> interface web). O instalador 1.0.3, o ZIP portátil e o aplicativo instalado
> foram testados depois **no host Windows 11** — resultado completo em
> [`RELATORIO_VALIDACAO_WINDOWS10.md`](../RELATORIO_VALIDACAO_WINDOWS10.md).
> A execução em **VM Windows 10 continua NÃO EXECUTADA**.

## Importante: onde os testes rodaram

Os testes abaixo rodaram num **contêiner Linux x64** (Node 22, Chromium headless
e Electron 45 sob Xvfb). **Nada aqui foi executado em Windows 10.** A validação
na VM Windows 10 é manual e está descrita em [VM-WINDOWS10.md](VM-WINDOWS10.md);
preencha a coluna *Resultado* de lá ao executar.

O que dá confiança para o Windows, sem substituir o teste na VM:

- O backend do app é o mesmo `portable.mjs` testado aqui: mesmo código, mesmo
  banco PGlite, mesmo OCR. No Linux ele foi iniciado pelo próprio `main.js` do
  Electron, como o instalador faz no Windows.
- O workflow *Instalador Windows* do GitHub Actions gera o `.exe`, **instala num
  Windows limpo** (runner `windows-latest`, que é Windows Server, não Windows 10)
  e faz um smoke test. As últimas execuções na `main` (até 04/11/2026) e a tag
  `v1.0.2` passaram. Para a 1.0.3 o `.exe` também foi gerado e validado
  localmente no host Windows 11 (ver relatório de validação); o workflow foi
  atualizado para publicar a tag `v*` como **pré-release** até a VM Windows 10
  ser validada.

## 1. Testes automatizados

| Suíte | Comando | Resultado |
| --- | --- | --- |
| Typecheck (todos os pacotes) | `pnpm run typecheck` | Sem erros |
| API (regras, arquivos, PDF, OCR, rotas, trava, acesso) | `pnpm --filter @workspace/api-server test` com `PONTO_TESSDATA_PATH` apontando para o modelo local | **97 de 97 passaram**, 0 pulados |
| Launcher do desktop | `pnpm --filter @workspace/desktop test` | **20 de 20 passaram** |

**Problema conhecido (só em ambiente de desenvolvimento):** sem o modelo do OCR
na máquina e sem acesso à CDN `cdn.jsdelivr.net`, o `ocr.test.ts` pula os
testes de leitura, mas o processo **não termina** (ficou 15 min sem terminar).
A causa é o worker do `tesseract.js` que estourou o tempo e não é encerrado.
No app instalado o modelo vai dentro do pacote (o CI confere
`por.traineddata.gz` e `eng.traineddata.gz`), então isso não acontece. Não foi
corrigido para não mexer no OCR às vésperas da apresentação.

## 2. Testes funcionais pela interface (Playwright, banco PGlite em arquivo)

Executados no navegador contra o backend portátil e, no fim, um **ensaio
completo do roteiro com o banco vazio**, na ordem da apresentação.

| Funcionalidade | Teste executado | Resultado |
| --- | --- | --- |
| Importação de servidores | `servidores-ficticios.xlsx` → Validar → resumo "6 Novos, 0 atualizações, 0 duplicados, 0 com erro" → Confirmar | Passou: 6 registros |
| Busca de servidores | Buscar `DEMO0003` | Passou: só "Carla Dias Fictícia" |
| Validação de formulário | Salvar vazio; CPF `123`; matrícula repetida | Passou: campos obrigatórios bloqueados; "CPF deve conter 11 dígitos ou ficar em branco." (400); matrícula duplicada recusada (409) |
| Cadastro manual | Incluir, editar cargo, desativar, reativar | Passou |
| Calendário | `calendario-ficticio-2027.xlsx` → Validar → Confirmar | Passou |
| Gerar folha em PDF | Ana Beatriz, 02/2027 | Passou: PDF com fins de semana e "Ponto Facultativo - Carnaval" em 08 e 09/02 |
| Leitura de PDF com texto | 3 PDFs em lote | Passou: 3 de 3 reconhecidos, 98%, "Texto do PDF"; prévia em ~0,2 s |
| Leitura de PDF digitalizado (OCR) | `folha-digitalizada-DEMO0004-2027-02.pdf` | Passou: nome, matrícula `DEMO0004` e 02/2027 lidos por OCR, 77%, enviado para revisão; ~2 s, sem internet (modelo local) |
| Arquivamento | Confirmar e arquivar lote | Passou: 4 folhas em 02/2027; arquivos `Folhas_2027-02/Nome_do_Servidor-2027-02.pdf` no disco |
| Duplicidade | Reenviar o mesmo PDF | Passou: marcado como duplicado |
| Arquivo que não é PDF | `.xlsx` renomeado para `.pdf` | Passou: recusado (422) |
| Conferência | Revisar → Confirmar documento (Daniel e Bruno) | Passou: status *Arquivada* |
| Folhas faltantes | Competência 02/2027 | Passou: lista Eduarda e Fábio |
| Despacho sem SMTP | Enviar pendentes (Bruno acumula cargo) | Passou: status *Erro* com "SMTP não configurado…"; nenhum e-mail enviado |
| Busca no histórico de despachos | `DEMO0002` | Passou |
| Auditoria | Após o ensaio | Passou: 9 eventos registrados |
| Erros de JavaScript | Todas as telas | Nenhum |

## 3. Aplicativo desktop (Electron 45 real, Linux + Xvfb)

O `main.js` do instalador foi executado com um `dist-portable` montado a partir
do build. No lugar do `node.exe` do Windows foi usado o Node do Linux; no
Windows o pacote leva o `node.exe` oficial.

| Verificação | Resultado |
| --- | --- |
| Abre a janela e carrega a interface | Passou (~3 s) |
| Importar planilha dentro do app | Passou |
| PDF gerado aparece no visualizador embutido | Passou (também no código original) |
| "Abrir em nova aba" do PDF | **Falhava no código original** (nada acontecia). **Corrigido:** abre o PDF numa janela do app |
| Fechar o app encerra o backend | Passou: "Backend encerrado (código 0)", nenhum processo órfão |
| Reabrir o app: dados preservados | Passou: os 6 servidores continuam lá |
| Reabrir o app: edição liberada sem esperar | Passou (34 ms) |
| Mensagem clara quando o app está incompleto | Passou: "O aplicativo está incompleto: não foi encontrado o runtime do servidor." + caminho do log |

## 4. Correções feitas nesta rodada

1. **"Abrir em nova aba" não funcionava no app desktop.** O link usa um
   endereço `blob:` e o Electron recusava qualquer endereço que não fosse http.
   Agora o PDF abre numa janela do próprio app (`desktop/main.js`).
2. **Trava presa depois de fechar e reabrir.** A trava só era liberada quando a
   tela era desmontada, o que não acontece ao fechar a janela. Ao reabrir, a
   edição podia ficar bloqueada por até 30 s ("Sistema em uso por outro
   usuário"). Agora:
   - o backend portátil limpa a trava da execução anterior ao iniciar
     (`artifacts/api-server/src/portable.ts`); é seguro porque o PGlite não
     permite outro processo no mesmo banco;
   - a interface libera a trava ao fechar a aba ou a janela (`sendBeacon` no
     `pagehide`, em `App.tsx`).
   Antes da correção, o teste de reabrir no navegador mediu 30,6 s; depois,
   0,5 s.
3. **Interface pronta para a apresentação** (commits de front, regressão
   completa do ensaio refeita depois de cada um, todos passando):
   - `App.tsx` (842 linhas) separado em uma tela por arquivo, sem mudança de
     comportamento;
   - avisos "Demonstração · sem envio real" e "Ambiente demonstrativo" trocados
     por textos corretos para o sistema instalado (o envio por e-mail é real
     quando o SMTP está configurado);
   - ao abrir, o app mostra a competência mais recente com folhas, em vez do
     mês atual vazio (antes, reabrir o app mostrava "12/2026 · sem folhas" e o
     painel zerado);
   - auditoria e "Atividade recente" mostram "Folha arquivada", "E-mail com
     erro" etc. em vez de `folha_arquivada`, `email_envio_falhou`;
   - saudação conforme o horário e sem o horário de expiração da trava no topo.
4. **Versão** atualizada para 1.0.3 (`desktop/package.json` e nome do artefato
   no workflow).
5. **Documentação:** README reorganizado, guia da VM, roteiro de apresentação,
   dados fictícios.

## 5. Itens do pedido fora do escopo do sistema

Não foram implementados, para não inventar funcionalidades fora do escopo
original (`attached_assets/…Lista-de-Melhorias-Planejadas…txt`):

| Item pedido | Situação |
| --- | --- |
| Login e autenticação | O requisito 5.2 pede acesso **sem** login. Existe a trava de uso (uma pessoa grava por vez) |
| Cadastro de usuários do sistema | Não existe (sem login). O cadastro é de **servidores** |
| Registro de entrada e saída | A folha é impressa e preenchida à mão; o sistema gera, recebe, lê e arquiva o PDF |
| Cálculo de horas trabalhadas | Não faz parte do escopo; a carga horária semanal é cadastrada e impressa na folha |
| Geração/exportação de relatórios | O "relatório" do sistema é a folha em PDF gerada (*Gerar PDF* / *Baixar PDF*), mais as listas de faltantes, despachos e auditoria |

## 6. O que falta validar no Windows 10 (manual)

Tudo do checklist em [VM-WINDOWS10.md](VM-WINDOWS10.md#5-checklist-de-validação),
em especial o que este ambiente não reproduz:

- instalador NSIS no Windows 10 (atalhos, instalação por usuário, desinstalação);
- aviso do SmartScreen/antivírus com um `.exe` sem assinatura comercial;
- `node.exe` embutido e caminhos `%LOCALAPPDATA%` no Windows;
- "Baixar PDF" abrindo a janela *Salvar como* do Windows;
- funcionamento com a rede da VM desligada;
- persistência depois de reiniciar o Windows.

## Capturas de tela (ensaio com dados fictícios)

| | |
| --- | --- |
| ![Prévia da importação de servidores](img/01-previa-servidores.png) | ![Prévia do lote com OCR](img/02-previa-lote.png) |
| ![Folhas arquivadas](img/03-folhas-arquivadas.png) | ![Despacho sem SMTP](img/04-despacho-sem-smtp.png) |
| ![PDF no aplicativo Electron](img/05-electron-pdf.png) | |
