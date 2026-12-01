# Roteiro de apresentação — Ponto Digital DIGEP (5 a 10 minutos)

**Antes de começar:** VM ligada, rede da VM desligada, app fechado, banco vazio
(veja [VM-WINDOWS10.md](VM-WINDOWS10.md), seção 6). Explorador de Arquivos
aberto em `Documents\demo`. Todos os dados usados são **fictícios** (nomes
inventados, e-mails `@example.org`).

| Tempo | Tela | O que fazer | O que falar |
| --- | --- | --- | --- |
| 0:00 | Área de trabalho da VM | Mostrar *Iniciar → winver* (Windows 10) e o ícone de rede desligado | "Esta é uma VM com Windows 10 de 64 bits, **sem internet**. O sistema está instalado nela." |
| 0:40 | Atalho na área de trabalho | Duplo clique em **Ponto Digital** | "O instalador criou este atalho. Ao abrir, o aplicativo sobe sozinho o servidor e o banco de dados locais — não instalamos PostgreSQL nem nada mais." |
| 1:10 | Visão geral | Apontar "Edição disponível nesta sessão" no topo | "Não há tela de login: é um requisito do projeto (uso na rede interna). Para evitar que duas pessoas gravem ao mesmo tempo, existe esta trava: quem chega depois vê *Sistema em uso por outro usuário*." |
| 1:40 | Servidores | Escolher planilha → `servidores-ficticios.xlsx` → **Validar arquivo** | "Antes de gravar, o sistema confere as colunas e mostra o resumo: 6 novos, nenhum duplicado ou com erro." |
| 2:10 | Servidores | **Confirmar importação**; buscar `DEMO0003` | "Agora estão no banco local. A busca funciona por nome, matrícula ou CPF. O CPF fica cifrado no banco e aparece mascarado." |
| 2:40 | Servidores → Novo cadastro | Digitar CPF `123` e salvar (mostra o erro); corrigir e cancelar | "As validações de formulário recusam dados inválidos com mensagem clara." |
| 3:00 | Calendário acadêmico | Importar `calendario-ficticio-2027.xlsx` | "Feriados, recessos e pontos facultativos entram por planilha ou manualmente." |
| 3:30 | Folhas → Gerar folha em PDF | Servidor "Ana Beatriz Demonstração", competência 02/2027 → **Gerar PDF** | "Esta é a folha do mês gerada pelo sistema: fins de semana e o Carnaval já vêm marcados a partir do calendário." **Baixar PDF**. |
| 4:20 | Folhas → Entrada de lote | Escolher PDFs → os 3 de `folhas-pdf` + `folha-digitalizada-DEMO0004-2027-02.pdf` → **Analisar lote** | "Recebemos as folhas preenchidas em PDF, várias de uma vez. O sistema lê nome, matrícula e competência. Três foram lidas pelo texto do PDF; a quarta é uma digitalização, lida por **OCR**, sem internet." |
| 5:00 | Prévia do lote | **Confirmar e arquivar lote**; selecionar 02/2027 no seletor de competência | "Cada folha foi arquivada com o nome padrão `Nome_do_Servidor-AAAA-MM.pdf`, numa pasta por mês." |
| 5:30 | Lista de folhas | **Revisar** a do Daniel (OCR) → **Confirmar documento**; **Revisar** a do Bruno → **Confirmar documento** | "A leitura automática é sempre uma sugestão: um humano confere. Folhas com confiança baixa vão direto para revisão." |
| 6:10 | Folhas faltantes | Mostrar a lista de 02/2027 | "Aqui vemos quem ainda não entregou a folha do mês." |
| 6:30 | Despachos | Mostrar o Bruno (acumula cargo) → **Enviar pendentes** → OK | "Quem acumula cargo recebe a folha por e-mail. Como não configuramos SMTP na VM, o sistema registra o erro e **não envia nada** — fica no histórico para reenviar depois." |
| 7:00 | Auditoria | Mostrar os eventos | "Toda operação fica registrada." |
| 7:20 | Explorador de Arquivos | Abrir `%LOCALAPPDATA%\PontoDigital\data` → `banco` e `Folhas_2027-02` | "Os dados ficam no computador: o banco PostgreSQL embutido (PGlite) e os PDFs organizados por mês. Desinstalar o app não apaga esta pasta." |
| 7:50 | — | Fechar o app (X) e abrir de novo pelo atalho; ir em Servidores | "Ao fechar, o servidor local é encerrado e o banco fechado corretamente. Reabrindo, os dados continuam aqui." |
| 8:20 | Slide ou quadro | Explicar a arquitetura (abaixo) | Ver o resumo da arquitetura |
| 9:30 | — | Perguntas | |

## Arquitetura em 1 minuto

```
Electron (janela do Windows)
   └─ inicia o backend com o Node embutido
        ├─ API Express (TypeScript)
        ├─ PGlite — PostgreSQL em WASM gravando em arquivo
        ├─ leitura de PDF + OCR (tesseract.js, modelos locais)
        └─ serve a interface React
```

- **Uma única tecnologia de banco:** o mesmo PostgreSQL roda na nuvem ou embutido
  no app; o código das rotas não muda.
- **Offline de verdade:** Node, banco, OCR e modelos de idioma vão dentro do
  instalador.
- **Segurança dos dados:** CPF cifrado, PDF validado pelo conteúdo (não pela
  extensão), versões substituídas preservadas como `_OLD_`.
- **Instalador gerado e testado automaticamente** no GitHub Actions a cada
  versão.

## Plano B (se algo falhar ao vivo)

- O app não abriu: abra `%LOCALAPPDATA%\PontoDigital\logs\launcher.log` e
  explique a mensagem; volte ao snapshot "Pronto para apresentar".
- O OCR demorou: siga com os 3 PDFs de texto; o OCR é opcional.
- "Sistema em uso por outro usuário": aguarde até 30 s ou feche janelas extras.
- Tenha as capturas de tela da validação (feita antes) num slide de reserva.
