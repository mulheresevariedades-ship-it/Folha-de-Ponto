# Apresentação — Ponto Digital na VM Windows 10 (≈10 minutos)

**Data:** 02/12/2026 · **Versão:** 1.0.3 · **Dados:** somente fictícios (`demo/`)

> **Escopo real do sistema (importante para não prometer o que ele não faz):**
> o Ponto Digital **recebe, confere, arquiva e despacha folhas de ponto em PDF**.
> Ele **não** registra entrada/saída de ponto e **não** calcula horas — a folha é
> preenchida pelo servidor e chega ao sistema em PDF (texto ou digitalizado/OCR).
> Também **não há login**, por requisito do projeto (acesso livre na rede interna).
> A demonstração abaixo usa apenas funções que existem de verdade.

---

## Antes de começar (checklist de 2 minutos)

- [ ] VM Windows 10 x64 ligada, com 4 GB de RAM e 2 vCPUs.
- [ ] `Ponto-Digital-Setup-1.0.3.exe` copiado para a Área de Trabalho da VM.
- [ ] Pasta `demo/` copiada para `C:\Users\Public\demo` (caminho curto e sem acento).
- [ ] Sistema já instalado e aberto **uma vez** (para não gastar os 10 minutos com instalação).
- [ ] Navegador fechado; só o Ponto Digital aberto.
- [ ] Rede da VM **ligada** no início (para não haver dúvida); o teste offline é o item 9.
- [ ] Abrir `%LOCALAPPDATA%\PontoDigital\logs\launcher.log` numa janela à parte (contingência).

Se a instalação ainda não foi feita: instale antes de o professor começar a
cronometrar. A instalação leva de 30 s a 2 min.

---

## Roteiro cronometrado

### 0:00–0:40 — Mostrar o Windows 10 e o app instalado

1. Mostre a área de trabalho da VM (não o host): `Windows 10`, atalho **Ponto Digital**.
2. Diga: “o sistema é um aplicativo Windows que instala sem administrador e roda
   offline; o banco é local”.
3. Abra pelo atalho **Ponto Digital**.

**O que deve aparecer:** tela de abertura laranja e, em seguida, a **Visão geral**.

### 0:40–1:30 — Visão geral

1. Aponte os indicadores: folhas, servidores, despachos e pendências.
2. Aponte o aviso de **demonstração sem login** (requisito 5.2) e a **trava de
   uso** (“Sistema em uso por outro usuário” só aparece com outra sessão gravando).

### 1:30–3:00 — Cadastros: importar servidores

1. Menu **Servidores**.
2. *Escolher planilha* → `C:\Users\Public\demo\servidores-ficticios.xlsx`.
3. Clique **Validar arquivo**. Leia em voz alta o resumo
   (“6 novos, 0 atualizações, 0 duplicados, 0 com erro”).
4. **Confirmar importação**.
5. Busque `DEMO0003` para mostrar a busca por nome/matrícula.

> Se preferir demonstrar cadastro manual: **Novo servidor** → nome fictício,
> matrícula `DEMO9999`, CPF em branco → **Salvar**.

### 3:00–4:00 — Calendário acadêmico

1. Menu **Calendário acadêmico**.
2. Importe `C:\Users\Public\demo\calendario-ficticio-2027.xlsx`
   (*Validar* → *Confirmar*).
3. Mostre que 08 e 09/02/2027 são **Ponto Facultativo — Carnaval**.

### 4:00–5:00 — Gerar uma folha em PDF

1. Menu **Folhas de ponto** → aba/seção **Gerar folha**.
2. Servidor: **Ana Beatriz Demonstração**. Competência: **02/2027**.
3. **Gerar PDF** → o PDF abre na própria janela.
4. Destaque: fins de semana e as datas do calendário na coluna *Observação*.
5. Feche a prévia.

> Fale: “a folha em branco é gerada pelo sistema; o servidor preenche e devolve
> em PDF, que é o que o sistema recebe a seguir”.

### 5:00–7:00 — Receber folhas em PDF + OCR (o ponto alto)

1. Ainda em **Folhas de ponto** → **Entrada de lote**.
2. **Escolher PDFs** → selecione os 3 arquivos de
   `C:\Users\Public\demo\folhas-pdf\`.
3. Inclua também `C:\Users\Public\demo\folha-digitalizada-DEMO0004-2027-02.pdf`
   (folha **escaneada**, sem texto).
4. **Analisar lote**.
5. Leia a prévia: 3 PDFs reconhecidos pelo **texto** (98%) e 1 pelo **OCR**
   (≈77%, vai para revisão). Nome, matrícula e competência são extraídos.
6. **Confirmar e arquivar lote**.
7. Mostre a mensagem de arquivamento no padrão
   `Folhas_2027-02/Nome_do_Servidor-2027-02.pdf`.
8. Reenvie **um** dos PDFs para mostrar a detecção de **duplicidade**.

> Se o OCR demorar (primeira execução em VM fraca), diga: “o OCR roda localmente,
> com o modelo embutido; não usa internet”.

### 7:00–8:00 — Conferência, faltantes e auditoria

1. Na lista de **Folhas de ponto** (competência **02/2027**), abra uma folha →
   **Revisar** → **Confirmar documento**.
2. Menu **Folhas faltantes** → mostra quem ainda não entregou 02/2027
   (Eduarda e Fábio, nos dados fictícios).
3. Menu **Auditoria** → mostre os eventos das operações realizadas.

### 8:00–8:45 — Despacho por e-mail (sem enviar nada)

1. Menu **Despachos**.
2. Explique: “só entram folhas de quem **acumula cargo**; sem SMTP configurado o
   envio falha de propósito com a mensagem *SMTP não configurado* — nenhum e-mail
   real é enviado na demonstração”.
3. Mostre o histórico e o botão de **reenvio**.

### 8:45–9:30 — Persistência e offline (a prova para o professor)

1. Feche o Ponto Digital **pela janela** (encerra o backend e libera o banco).
2. Reabra pelo atalho: os servidores, folhas e auditoria continuam lá.
3. Abra o PowerShell e mostre os dados no disco:

```powershell
$data = "$env:LOCALAPPDATA\PontoDigital\data"
Get-ChildItem $data
Get-ChildItem "$data\arquivo" -Recurse | Select-Object -First 5 FullName
Get-Content "$env:LOCALAPPDATA\PontoDigital\logs\launcher.log" -Tail 10
```

4. Desligue a rede da VM (*Dispositivos → Rede → Desconectar* no VirtualBox) e
   repita uma ação curta (abrir **Visão geral** e **Folhas de ponto**).
5. Diga: “banco, PDF e OCR são locais; a internet não é necessária”.

### 9:30–10:00 — Fechamento

1. Volte à **Visão geral**.
2. Resuma: recebimento em lote, OCR offline, conferência humana, arquivo no
   padrão, faltantes, despacho e auditoria.
3. Deixe a janela aberta para perguntas.

---

## Plano de contingência (falhas durante a apresentação)

| Falha | Ação imediata | Fala para ganhar tempo |
| --- | --- | --- |
| App não abre | Abra o `launcher.log`; se o backend subiu, abra `http://127.0.0.1:8080` no navegador da VM | “o backend está de pé; a janela é só o invólucro” |
| Tela de abertura travada | Aguarde 60 s; verifique portas 8080–8084 no log | “primeira abertura em VM é mais lenta” |
| Porta ocupada | O app escolhe outra porta sozinho; confira no log | “ele procura uma porta livre automaticamente” |
| OCR não termina | Pule o PDF digitalizado e siga com os 3 PDFs de texto | “o OCR é o passo mais pesado; os demais fluxos não dependem dele” |
| Planilha não importa | Use o cadastro manual (**Novo servidor**) | “a importação é conveniência; o cadastro manual é a base” |
| VM sem rede | Não é problema: todo o fluxo é offline | “melhor ainda: é o teste offline” |
| Projetor não espelha a VM | Aumente a fonte do Windows (Configurações → Acessibilidade) | — |
| Sistema reiniciou no meio | Reabra o app; os dados persistem no disco | “a persistência é local” |

**Regra de ouro:** não invente funcionalidade. Se perguntarem por login,
registro de entrada/saída ou cálculo de horas, responda que estão **fora do
escopo** deste produto (o sistema trata a folha já preenchida) — está documentado
no README.

---

## Perguntas prováveis da banca

| Pergunta | Resposta curta |
| --- | --- |
| Onde ficam os dados? | `%LOCALAPPDATA%\PontoDigital\data` (PGlite + PDFs + chave local). |
| Precisa de PostgreSQL? | Não. O app usa PGlite embutido; a versão web/Vercel usa Postgres. |
| Funciona sem internet? | Sim: banco, OCR (modelos `por`/`eng` embutidos) e PDF são locais. |
| Como o CPF é protegido? | Cifrado no banco; busca por hash; a interface mostra só os últimos dígitos. |
| Duas pessoas podem gravar juntas? | Não: trava de uso com lease de 30 s; a segunda vê aviso. |
| Como o PDF escaneado é lido? | OCR local (tesseract.js/WASM); baixa confiança vai para revisão humana. |
| E a versão Power Apps? | Implementação separada, preservada em `CONVERSAO_POWER_APPS*/`; não é o app desktop. |
