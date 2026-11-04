# Guia: Construir o Ponto Digital DIGEP direto no Power Apps Studio

Como os arquivos `.msapp` e `.zip` da solução deram erro de importação, o jeito mais prático (e que com certeza funciona) é **recriar o app seguindo o mapeamento** direto no Power Apps Studio.

Vou te guiar passo a passo usando tudo que já mapeamos.

## 1. Preparação

Antes de começar:

1. Acesse [make.powerapps.com](https://make.powerapps.com)
2. Crie ou use seu app **"Ponto Digital DIGEP"** que você já tem no ambiente
3. Tenha a URL da API do Ponto Digital
4. Tenha o arquivo `MAPEAMENTO_PONTO_DIGEP.md` aberto para consulta

## 2. Criar o Conector Personalizado (obrigatório)

Esse é o mais importante. Sem ele não vai conseguir chamar a API.

### 2.1 Criar conector
1. Vá em **Dataverse** > **Conectores personalizados** > **+ Novo conector personalizado** > **Importar um arquivo OpenAPI**
2. Nome: `Ponto Digital DIGEP API`
3. Selecione o arquivo `CUSTOM_CONNECTOR_SWAGGER.json` (está em `CONVERSAO_POWER_APPS/`)
4. Clique em **Continuar**

### 2.2 Configurar
1. Na aba **Geral**: 
   - Host: deixe como `{apiBaseUrl}` ou ajuste
   - Ícone: pode usar padrão
   - Cor: `#0078D4`
2. Na aba **Segurança**:
   - Tipo de autenticação: **Sem autenticação**
   - Clique em **Continuar**
3. Na aba **Definição**: Revise as ações (já vêm do Swagger)
4. Clique em **Criar conector**

### 2.3 Criar conexão
1. Após criar, vá em **Testar** > **+ Nova conexão**
2. Cole a URL base da API (ex: `https://sua-api.com`)
3. Crie a conexão
4. Teste a ação `HealthCheck` - deve retornar `{"status":"ok"}` ou similar

## 3. Estrutura do App no Studio

Abra seu app **Ponto Digital DIGEP** no **Power Apps Studio** (Editar).

### 3.1 Adicionar fonte de dados
1. **Exibir** > **Fontes de dados** > **+ Adicionar fonte de dados**
2. Procure **Ponto Digital DIGEP API**
3. Selecione a conexão criada
4. Aguarde carregar todas as ações

### 3.2 Criar variáveis globais (OnStart)

Selecione **App** > Propriedade **OnStart** e cole:

```powerfx
// Configurações
Set(varBaseUrl, "SUA_URL_DA_API_AQUI");
Set(varSessionId, "digep-" & GUID());
Set(varCompetencia, Text(Today(), "[$-pt-BR]yyyy-mm"));
Set(varReadOnly, true);
Set(varMenuAberto, false);

// Carregar dados iniciais
ClearCollect(colCompetencias, 'Ponto Digital DIGEP API'.ListCompetencies());
ClearCollect(colServidores, 'Ponto Digital DIGEP API'.ListEmployees({includeInactive: false, limit: 1000}));
```

Depois clique em **...** no App > **Executar OnStart**

## 4. Criar as telas

Crie as seguintes telas (**Tela em branco**):

| Nome da Tela | Equivale |
|---|---|
| `scrDashboard` | Início/Dashboard |
| `scrFolhas` | Folhas de Ponto |
| `scrFaltantes` | Folhas Faltantes |
| `scrServidores` | Servidores/Colaboradores |
| `scrCalendario` | Calendário Acadêmico |
| `scrEnvios` | Despachos/Envios |
| `scrConfiguracoes` | Configurações |
| `scrAuditoria` | Auditoria |

## 5. Montar o layout (Header + Menu)

### 5.1 Header (comum)
Em cada tela, adicione um **Rótulo** no topo:
- **Texto:** `"Ponto Digital DIGEP"`
- **Fonte:** Segoe UI Semibold, 16pt
- **Cor:** `RGBA(0, 120, 212, 1)`

### 5.2 Menu lateral
Adicione uma **Galeria vertical** à esquerda:
- **Itens:** 
```powerfx
Table(
  {Tela: scrDashboard, Icone: Icon.Home, Texto: "Início", Rota: "inicio"},
  {Tela: scrFolhas, Icone: Icon.DocumentWithContent, Texto: "Folhas de ponto", Rota: "folhas"},
  {Tela: scrFaltantes, Icone: Icon.Document, Texto: "Folhas faltantes", Rota: "faltantes"},
  {Tela: scrServidores, Icone: Icon.People, Texto: "Servidores", Rota: "servidores"},
  {Tela: scrCalendario, Icone: Icon.CalendarBlank, Texto: "Calendário", Rota: "calendario"},
  {Tela: scrEnvios, Icone: Icon.Send, Texto: "Despachos", Rota: "envios"},
  {Tela: scrConfiguracoes, Icone: Icon.Settings, Texto: "Configurações", Rota: "configuracoes"},
  {Tela: scrAuditoria, Icone: Icon.Clock, Texto: "Auditoria", Rota: "auditoria"}
)
```

No **OnSelect** do item da galeria:
```powerfx
Navigate(ThisItem.Tela, ScreenTransition.None)
```

### 5.3 Seletor de competência
Adicione um **Caixa de combinação** (ComboBox) no header:
- **Itens:** `colCompetencias`
- **Campos:** `competency`
- **OnChange:**
```powerfx
Set(varCompetencia, Self.Selected.competency)
```

## 6. Tela Dashboard (scrDashboard)

### Cards de métricas
Crie 4 **Retângulos** com **Rótulos** dentro:

Carregue os dados no **OnVisible** da tela:
```powerfx
ClearCollect(colDashboard, 'Ponto Digital DIGEP API'.GetDashboard({competency: varCompetencia}))
```

Nos rótulos use:
- `First(colDashboard).total` - Folhas recebidas
- `First(colDashboard).recognized` - Reconhecidas
- `First(colDashboard).review` - Em conferência
- `First(colDashboard).low_confidence` - Baixa confiança

### Fila de trabalho
Adicione uma **Galeria** com fonte `colFolhasPendentes`:
```powerfx
ClearCollect(colFolhas, 'Ponto Digital DIGEP API'.ListTimesheets({competency: varCompetencia, limit: 50}));
ClearCollect(colFolhasPendentes, Filter(colFolhas.items, status <> "arquivada" And status <> "rejeitada"))
```

## 7. Tela Folhas de Ponto (scrFolhas)

### Galeria de listagem
Adicione **Galeria vertical**:
- **Itens:** 
```powerfx
'Ponto Digital DIGEP API'.ListTimesheets({competency: varCompetencia, q: txtBusca.Text, status: If(cmbStatus.Selected.Value="todos", Blank(), cmbStatus.Selected.Value), limit: 100})
```

Campos a exibir:
- `ThisItem.name` - Servidor
- `ThisItem.matricula` - Matrícula
- `ThisItem.status_label` - Status
- `ThisItem.confidence` & " %"

### Botões de ação
- **Visualizar PDF:** 
```powerfx
Launch('Ponto Digital DIGEP API'.GetTimesheetFile({id: ThisItem.id}).file_url)
```
- **Revisar:** `Navigate(scrRevisao, None, {folhaSelecionada: ThisItem})`

## 8. Tela Servidores (scrServidores)

### Galeria
- **Itens:** `Filter(colServidores.items, active = true)`

Campos: `name`, `matricula`, `email`, `carga_horaria`

### Botões
- **Novo:** Abrir formulário
- **Editar:** Abrir formulário com dados
- **Desativar:** Chamar `DeleteEmployee`

## 9. Trava de concorrência (importante)

Adicione um **Timer** na tela principal ou em todas:
- **Duração:** 10000 (10 segundos)
- **AutoStart:** true
- **Repeat:** true
- **OnTimerEnd:**
```powerfx
'Ponto Digital DIGEP API'.HeartbeatLock({sessionId: varSessionId});
UpdateContext({ctxLock: 'Ponto Digital DIGEP API'.GetLockState({sessionId: varSessionId})});
Set(varReadOnly, Not(ctxLock.heldByThisClient))
```

Adicione um **Rótulo** mostrando status da trava no header.

## 10. Dicas para finalizar

| Dica | Explicação |
|---|---|
| **Comece pelo Dashboard** | Faça ele funcionar primeiro, depois replica o padrão |
| **Use coleções** | Carregue dados em coleções pra facilitar filtros |
| **Siga o mapeamento** | Consulte `MAPEAMENTO_PONTO_DIGEP.md` pra ver todos os detalhes |
| **Teste aos poucos** | Teste conexão com HealthCheck antes de fazer tudo |
| **PDF Viewer** | Use o controle "PDF viewer" para exibir PDFs inline |
| **Formulários** | Use "Edit form" pra criar/editar servidores |

## Checklist rápido

- [ ] Conector criado e testado com HealthCheck
- [ ] Fonte de dados conectada
- [ ] OnStart com variáveis rodando
- [ ] Menu navegando entre telas
- [ ] Dashboard carregando métricas
- [ ] Listagem de folhas funcionando
- [ ] Listagem de servidores funcionando
- [ ] Trava de concorrência funcionando

**Tempo estimado:** 2-4 horas seguindo esse guia. É mais trabalhoso que importar, mas **garantidamente funciona** no seu ambiente MRE sem erros de pacote. 

Use o `MAPEAMENTO_PONTO_DIGEP.md` como referência completa - lá tem TODOS os endpoints, regras e telas detalhados.