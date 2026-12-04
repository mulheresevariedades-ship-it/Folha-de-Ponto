# Tutorial passo a passo — Ponto Digital na VM Windows 10

Este guia foi feito para você instalar, rodar e demonstrar o **Ponto Digital** em uma **VM Windows 10 x64**, do jeito mais seguro para a apresentação.

> **Importante:** eu não consigo garantir aprovação do professor, mas este tutorial deixa o sistema pronto para demonstração local. Também não executei uma VM Windows 10 limpa neste ambiente; siga o checklist abaixo e marque os testes como aprovados somente após executar.

---

## Parte A — O que você vai levar para a VM

Copie estes arquivos para a VM (pen drive, pasta compartilhada ou arrastar):

1. `Ponto-Digital-Setup-1.0.2.exe` (instalador)
2. Opcional: `Ponto-Digital-Setup-1.0.2.exe.blockmap`
3. Opcional: este repositório/pasta de docs para consulta

**Onde está o instalador no projeto:**  
`Folha-de-Ponto\dist-installer\Ponto-Digital-Setup-1.0.2.exe`

**Hash SHA256 (para conferir integridade):**
`3302936F7B00B262790BDA966661EA142FDF15CA9B54C789E559DF75D638C1C1`

Comando na VM (PowerShell, na pasta do arquivo):
```powershell
Get-FileHash .\Ponto-Digital-Setup-1.0.2.exe -Algorithm SHA256
```

---

## Parte B — Preparar a VM Windows 10 (antes da apresentação)

### B1. Criar a VM
- VirtualBox ou VMware.
- Sistema: **Windows 10 x64**.
- RAM: 4 GB (mínimo) / 8 GB (recomendado).
- CPU: 2 vCPUs ou mais.
- Disco: 40 GB+.
- Instale Guest Additions/VMware Tools.

### B2. Conferir que é Windows 10
Na VM, pressione `Win + R`, digite `winver` e confirme Windows 10 x64. Tire um print para a apresentação.

### B3. Snapshot
Crie um snapshot chamado `antes-da-demo`. Se algo der errado, você volta nele.

---

## Parte C — Instalar o Ponto Digital na VM

1. Coloque o `Ponto-Digital-Setup-1.0.2.exe` na Área de Trabalho da VM.
2. Dê duplo clique no instalador.
3. Se aparecer **"O Windows protegeu o computador"**:
   - clique em **Mais informações**
   - clique em **Executar assim mesmo**
4. Siga o instalador (instalação por usuário, sem senha de administrador).
5. Marque para criar atalho na Área de Trabalho (já vem padrão).
6. Ao finalizar, abra o **Ponto Digital**.

### Se o Windows bloquear por política corporativa (WDAC/App Control)
- Teste em uma VM pessoal/lab sem essa política.
- Ou peça liberação ao TI.
- Não desative segurança de máquina institucional sem autorização.

---

## Parte D — Primeira abertura (o que esperar)

1. Clique no atalho **Ponto Digital**.
2. Aguarde alguns segundos. Na primeira execução, o app inicia o backend local e o banco embutido.
3. A janela do app deve abrir localmente.

**Onde ficam os dados:**
- Dados/banco/PDFs: `%LOCALAPPDATA%\PontoDigital\data`
- Log: `%LOCALAPPDATA%\PontoDigital\logs\launcher.log`

Se não abrir, veja o log:
```powershell
Get-Content "$env:LOCALAPPDATA\PontoDigital\logs\launcher.log" -Tail 120
```

---

## Parte E — Roteiro de demonstração (passo a passo na tela)

Use **dados fictícios**. Não use dados reais.

### E1. Mostrar o ambiente (30s)
- Mostre `winver` (Windows 10).
- Mostre o atalho e abra o Ponto Digital.
- Fale: "O sistema está instalado e rodando localmente na VM Windows 10, sem PostgreSQL externo."

### E2. Visão geral / Dashboard (1 min)
- Selecione a competência (mês/ano).
- Mostre os cards: folhas recebidas, reconhecidas, em conferência, baixa confiança.
- Fale: "Este painel resume a operação da competência."

### E3. Cadastrar servidores (1–2 min)
- Vá em **Servidores**.
- Clique para cadastrar.
- Cadastre dados fictícios, por exemplo:
  - Nome: `Ana Carolina Souza`
  - Matrícula: `000123`
  - CPF: `000.000.001-91` (fictício)
  - Cargo: `Analista Administrativo`
- Salve e mostre na lista.
- Fale: "O cadastro aqui é de servidores cujas folhas serão arquivadas."

### E4. Enviar folha PDF (1–2 min)
- Vá em **Folhas de ponto**.
- Clique em **Escolher PDFs** e selecione um PDF de teste.
- Clique em **Analisar lote**.
- Confira a prévia (nome, matrícula, competência, confiança).
- Clique em **Confirmar e arquivar lote**.
- Fale: "O sistema lê o PDF, extrai dados e permite conferência antes de arquivar."

**Se não tiver PDF de teste:** use qualquer PDF de folha fictício. Se o PDF não for reconhecido, mostre a revisão manual — isso também é comportamento válido.

### E5. Revisar/conferir (1 min)
- Na lista de folhas, clique em **Revisar** numa folha pendente/revisão.
- Ajuste um campo se necessário (nome/matrícula/competência).
- Confirme/arquive.
- Fale: "Quando o OCR/confiança pede, o operador faz conferência humana."

### E6. Gerar PDF (1 min)
- Em **Folhas de ponto**, na área **Gerar folha em PDF**:
  - selecione o servidor
  - selecione a competência
  - clique em **Gerar PDF**
- Mostre o PDF gerado e o botão de baixar.
- Fale: "O sistema gera a folha em PDF para a competência selecionada."

### E7. Faltantes, Despachos e Auditoria (1 min)
- **Folhas faltantes**: mostre quem não tem folha na competência.
- **Despachos**: mostre a tela de despachos (simulado/configurável conforme ambiente).
- **Auditoria**: mostre os eventos registrados.
- Fale: "O sistema mantém rastreabilidade das operações."

### E8. Persistência (obrigatório para a banca) (1 min)
1. Feche o app.
2. Abra novamente.
3. Mostre que os servidores/folhas continuam lá.
4. (Melhor ainda) Reinicie a VM e abra o app de novo.

Fale: "Os dados ficam no banco local PGlite, na pasta do usuário, e persistem após fechar e reiniciar."

---

## Parte F — Teste offline (recomendado)

1. Com o app já instalado, desative a rede da VM.
2. Abra o Ponto Digital.
3. Navegue pelas telas e consulte dados.
4. Fale: "Após instalado, o sistema funciona localmente."

> Observação: envio SMTP real precisa de rede/servidor SMTP; o armazenamento e operação local não.

---

## Parte G — Se der problema na hora

| Problema | O que fazer |
|---|---|
| SmartScreen bloqueou | Mais informações → Executar assim mesmo |
| App demorou abrir | Esperar 30–60s na primeira execução |
| Não abriu | Ver `launcher.log`; fechar instância antiga; reabrir |
| Porta ocupada | O app tenta 8080–8084 e porta livre; conferir log |
| PDF não reconheceu | Mostrar prévia/revisão manual; usar PDF de teste mais simples |
| Erro na demo | Fechar e abrir; se necessário, restaurar snapshot `antes-da-demo` |

---

## Parte H — O que falar sobre o escopo (importante)

Para não prometer o que não existe:

- **Tem:** arquivo de folhas PDF, OCR/leitura, conferência/revisão, cadastro de servidores, faltantes, calendário, geração de PDF, despachos, auditoria, banco local PGlite, instalador Windows.
- **Não tem (no runtime atual):** login/autenticação de usuários, batida de ponto entrada/saída em tempo real, cálculo de horas por batidas.
- **Pode dizer:** "O foco foi entregar uma solução local, estável e demonstrável em Windows 10 para gestão e conferência de folhas de ponto."

---

## Parte I — Checklist final (marque só após executar)

- [ ] VM é Windows 10 x64 (`winver`).
- [ ] Instalador executou.
- [ ] App abriu.
- [ ] Servidor fictício cadastrado.
- [ ] PDF analisado/arquivado.
- [ ] Revisão feita.
- [ ] PDF gerado.
- [ ] Auditoria/despachos visualizados.
- [ ] Fechou e reabriu com dados.
- [ ] Reiniciou Windows com dados.
- [ ] Testou offline (opcional, recomendado).
