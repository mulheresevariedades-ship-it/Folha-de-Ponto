# Mapeamento - Ponto Digital DIGEP para Microsoft Power Apps

**Data:** 2026-11-04  
**Versão:** 1.0  
**Objetivo:** Converter o projeto Ponto Digital DIGEP para Microsoft Power Apps Canvas, mantendo interface, funcionalidades e regras de negócio, consumindo a API atual via Conector Personalizado.

## 1. Visão Geral

O Ponto Digital DIGEP é um sistema web para gestão e arquivamento de folhas de ponto em PDF com:
- Upload e processamento em lote de PDFs
- Reconhecimento automático (OCR + extração de texto)
- Validação e revisão manual
- Arquivamento com nomenclatura oficial
- Gestão de servidores/colaboradores
- Calendário acadêmico
- Despachos/simulações
- Trava de concorrência (sessão única)
- Auditoria

## 2. Telas/Rotas Identificadas (Frontend)

Baseado em `artifacts/ponto-digital/src/App.tsx`:

| Página | Rota | Ícone | Grupo | Descrição | Prioridade |
|---|---|---|---|---|---|
| `inicio` | `/` | LayoutDashboard | Operação | Dashboard com métricas, fila de trabalho, atividade recente | **Alta** |
| `folhas` | `/folhas` | FileCheck2 | Operação | Gestão de folhas de ponto, upload em lote, pré-visualização, revisão, geração de PDF | **Alta** |
| `faltantes` | `/faltantes` | FileX2 | Operação | Servidores ativos sem folha na competência selecionada | **Alta** |
| `servidores` | `/servidores` | Users | Cadastros | CRUD de servidores, importação via planilha XLSX | **Alta** |
| `calendario` | `/calendario` | CalendarDays | Cadastros | Calendário acadêmico, importação/exportação | **Alta** |
| `envios` | `/envios` | Send | Comunicação | Despachos/simulações, envio em lote | **Alta** |
| `configuracoes` | `/configuracoes` | Settings2 | Sistema | Configurações SMTP | **Alta** |
| `auditoria` | `/auditoria` | History | Sistema | Trilha de auditoria | **Alta** |

## 3. Componentes Principais

| Componente | Localização | Função |
|---|---|---|
| `AppFrame` | App.tsx | Shell principal, navegação, header, controle de trava de edição |
| `DashboardPage` | App.tsx | Métricas, gráficos, fila, atividade |
| `TimesheetsPage` | App.tsx | Upload em lote, prévia OCR, revisão, listagem |
| `MissingTimesheetsPage` | App.tsx | Folhas faltantes |
| `EmployeesPage` | App.tsx | Gestão de servidores |
| `CalendarPage` | App.tsx | Calendário |
| `DispatchPage` | App.tsx | Despachos |
| `SettingsPage` | App.tsx | Configurações SMTP |
| `AuditPage` | App.tsx | Auditoria |
| `PdfPane` / `PdfViewerModal` | App.tsx | Visualização de PDF |
| `GenerateTimesheetPanel` | App.tsx | Geração de folha em PDF |
| `CompetencyControl` | App.tsx | Seletor de competência (AAAA-MM) |

## 4. API Endpoints (Mapeamento para Conector)

Base: `/api` (conforme `app.ts`)

### 4.1 Health
| Método | Endpoint | Operação | Uso |
|---|---|---|---|
| GET | `/healthz` | healthCheck | Verificação de saúde |
| GET | `/ocr-diagnostico` | getOcrDiagnostics | Diagnóstico OCR |

### 4.2 Operações / Folhas de Ponto
| Método | Endpoint | Operação | Uso |
|---|---|---|---|
| GET | `/dashboard` | getDashboard | Métricas por competência |
| GET | `/competencies` | listCompetencies | Lista competências com folhas |
| GET | `/timesheets` | listTimesheets | Listagem com filtros |
| GET | `/timesheets/missing` | listMissingTimesheets | Faltantes por competência |
| GET | `/timesheets/{id}` | getTimesheet | Detalhes da folha |
| PATCH | `/timesheets/{id}/review` | reviewTimesheet | Revisar/confirmar/rejeitar |
| GET | `/timesheets/{id}/file` | getTimesheetFile | Download/visualização PDF |
| GET | `/timesheets/generate` | generateTimesheet | Gerar PDF de folha |

### 4.3 Processamento em Lote
| Método | Endpoint | Operação | Uso |
|---|---|---|---|
| POST | `/batches/preview` | previewBatch | Análise sem gravar (multipart/form-data) |
| POST | `/batches` | processBatch | Arquivamento (multipart/form-data) |

### 4.4 Servidores/Colaboradores
| Método | Endpoint | Operação | Uso |
|---|---|---|---|
| GET | `/employees` | listEmployees | Listagem |
| POST | `/employees` | createEmployee | Criar |
| PATCH | `/employees/{id}` | updateEmployee | Atualizar |
| DELETE | `/employees/{id}` | deleteEmployee | Desativar |
| POST | `/employees/{id}/reactivate` | reactivateEmployee | Reativar |
| POST | `/employees/import/preview` | previewEmployeeImport | Prévia importação XLSX |
| POST | `/employees/import` | importEmployees | Importar XLSX |

### 4.5 Calendário
| Método | Endpoint | Operação | Uso |
|---|---|---|---|
| GET | `/calendar` | listCalendarDates | Listar |
| POST | `/calendar` | createCalendarDate | Criar |
| PATCH | `/calendar/{id}` | updateCalendarDate | Atualizar |
| DELETE | `/calendar/{id}` | deleteCalendarDate | Remover |
| POST | `/calendar/import/preview` | previewCalendarImport | Prévia importação |
| POST | `/calendar/import` | importCalendar | Importar |

### 4.6 Despachos
| Método | Endpoint | Operação | Uso |
|---|---|---|---|
| GET | `/dispatches` | listDispatches | Listagem |
| PATCH | `/dispatches/{id}/send` | sendDispatch | Enviar individual |
| PATCH | `/dispatches/{id}/resend` | resendDispatch | Reenviar |
| POST | `/dispatches/send-batch` | sendDispatchBatch | Envio em lote |

### 4.7 Auditoria
| Método | Endpoint | Operação | Uso |
|---|---|---|---|
| GET | `/audit` | listAudit | Trilha de auditoria |

### 4.8 Configurações
| Método | Endpoint | Operação | Uso |
|---|---|---|---|
| GET | `/settings/smtp` | getSmtpSettings | Ler configuração SMTP |
| PUT | `/settings/smtp` | updateSmtpSettings | Salvar configuração |
| POST | `/settings/smtp/test` | testSmtpSettings | Testar SMTP |

### 4.9 Controle de Concorrência (Trava)
| Método | Endpoint | Operação | Uso |
|---|---|---|---|
| GET | `/lock` | getLockState | Consultar estado |
| POST | `/lock/heartbeat` | heartbeatLock | Renovar sessão |
| POST | `/lock/release` | releaseLock | Liberar sessão |

## 5. Regras de Negócio Críticas

| Regra | Descrição | Impacto Power Apps |
|---|---|---|
| **Trava de concorrência** | Apenas uma sessão pode editar por vez. Heartbeat a cada 10s, lease 30s. Header `x-demo-session`. | Deve gerar `sessionId` (UUID), chamar `/lock/heartbeat` periodicamente, desabilitar botões se `readOnly` |
| **Upload PDF** | Apenas PDF. Máx 10 arquivos, 20MB cada, 50MB total, 100 páginas | Usar `AddMediaButton`/`FilePicker` + converter para `Base64` ou enviar via `multipart/form-data` no conector |
| **OCR + reconhecimento** | Múltiplas estratégias (pdftotext, JS, OCR). Confiança < 85 ou baixa confiança vai para revisão | Consumir campos `competency_source`, `ocr_applied`, `ocr_unavailable`, `confidence` |
| **Competência não identificada** | Se não detectada, exige confirmação (`requiresFallbackConfirmation: true`) | Tratar resposta 422 do `/batches` |
| **Duplicados** | Mesmo servidor+competência ou mesmo fingerprint. Se duplicado e não confirmado, retorna 409 com prévia | Tratar 409, perguntar se substitui (`replaceDuplicates: true`) |
| **Nomenclatura oficial** | `Folhas_AAAA-MM/Nome_do_servidor-AAAA-MM.pdf`. Versões antigas viram `_OLD_AAAAMMDD-HHMMSS` | Regras no backend - apenas exibir `file_name` retornado |
| **Revisão de folha** | Pode confirmar (arquivar), manter pendente, rejeitar. Ao confirmar, pode criar servidor se não existir | Implementar tela de revisão com PDF + formulário |
| **Geração de PDF** | Gera folha com calendário acadêmico | Chamar `/timesheets/generate?employeeId=X&competency=YYYY-MM` |
| **Importação XLSX** | Servidores e calendário com validação de cabeçalhos | Suporte a `multipart/form-data` |
| **Despachos simulados** | Modo demonstração, sem envio real | Manter comportamento (marcado como SIMULADO) |

## 6. Identidade Visual

Baseado em `artifacts/ponto-digital/src/index.css` e App.tsx:

| Elemento | Valor | Observação |
|---|---|---|
| **Marca** | "Ponto Digital DIGEP" / "UnDF · DIGEP" | Preservar no header |
| **Cores principais** | Variáveis CSS customizadas | Preciso extrair do CSS |
| **Ícones** | Lucide React | Usar ícones equivalentes no Power Apps (Fluent UI Icons) |
| **Tipografia** | Sistema | Manter legibilidade |
| **Layout** | Sidebar + Header + Main | Reproduzir estrutura |
| **Componentes** | Cards, tabelas, pills, botões | Seguir padrão |

## 7. Arquitetura Power Apps Proposta

### 7.1 Estrutura da Solução
```
PontoDigitalDIGEP_1_0_0.zip (Solution)
├── CanvasApps/
│   └── cr[...].msapp (Ponto Digital DIGEP)
├── Connectors/
│   └── cr[...]/apiDefinition.swagger.json
│   └── cr[...]/apiProperties.json
├── EnvironmentVariables/
│   └── cr[...]/environmentvariabledefinition.xml
├── ConnectionReferences/
│   └── cr[...]/connectionreference.xml
└── [other components]
```

### 7.2 Telas no Canvas App
| Tela Power Apps | Equivale a | Componentes |
|---|---|---|
| `scrSplash` ou direto `scrDashboard` | Inicial | Loading |
| `scrDashboard` | inicio | Cards métricas, galeria fila, galeria atividade |
| `scrFolhas` | folhas | Upload, galeria prévia, galeria listagem, modal revisão |
| `scrFaltantes` | faltantes | Galeria com filtro competência |
| `scrServidores` | servidores | Galeria CRUD + importação |
| `scrCalendario` | calendario | Galeria + formulário |
| `scrEnvios` | envios | Galeria despachos + ações |
| `scrConfiguracoes` | configuracoes | Formulário SMTP |
| `scrAuditoria` | auditoria | Galeria auditoria |

### 7.3 Coleções e Variáveis
```
// Variáveis globais
Set(varBaseUrl, "https://[URL_DA_API]");
Set(varSessionId, Concatenate("digep-", GUID()));
Set(varCompetencia, Text(Today(), "[$-pt-BR]yyyy-mm"));
Set(varReadOnly, false);

// Coleções
ClearCollect(colCompetencias, PontoDigitalAPI.listCompetencies());
ClearCollect(colFuncionarios, PontoDigitalAPI.listEmployees());
```

### 7.4 Conector Personalizado
Criado a partir do OpenAPI com:
- Host: configurável via Environment Variable
- Base Path: `/api`
- Autenticação: None (ou conforme API) - API atual parece sem auth obrigatória mas tem trava
- Headers: `x-demo-session` para endpoints com trava

## 8. Dependências e Limitações

| Item | Status | Mitigação |
|---|---|---|
| **URL da API** | **Obrigatório** | Definir em Environment Variable `PontoDigital_API_BaseUrl` |
| **CORS** | **Crítico** | API deve permitir origem `*.powerapps.com`, `*.powerplatform.com` |
| **Conectores Personalizados** | **Depende de licença/permissão** | Se bloqueado, alternativa via Power Automate HTTP + SharePoint/Dataverse |
| **Upload multipart** | **Suportado** | Power Apps Canvas suporta via Conector Personalizado com `multipart/form-data` |
| **Download PDF inline** | **Suportado** | Usar `Launch()` ou `PDF Viewer` control |
| **Tamanho de arquivo** | **Limite Power Apps** | 50MB API ok, mas Power Apps tem limites; testar |
| **Sessão/Trava** | **Implementável** | Timer + `SetInterval` logic via `UpdateContext`/Timer control |

## 9. Entregáveis

1. **`PontoDigitalDIGEP_v1.0.0.zip`** - Solução Power Platform completa
2. **`PontoDigitalDIGEP.msapp`** - Arquivo Canvas App separado
3. **`CUSTOM_CONNECTOR_SWAGGER.json`** - Especificação OpenAPI para o conector
4. **`CONFIGURACAO_MRE.md`** - Documentação detalhada para configuração no MRE
5. **`README_CONVERSAO.md`** - Instruções de importação e testes
6. **`VALIDACAO_ESTRUTURA.md`** - Checklist de validação

## 10. Próximos Passos

1. ✅ Mapeamento completo (feito)
2. 🔄 Gerar estrutura da solução Power Platform
3. 🔄 Criar Custom Connector a partir do OpenAPI
4. 🔄 Gerar Canvas App com todas as telas
5. 🔄 Configurar navegação, variáveis, coleções
6. 🔄 Empacotar .zip e .msapp
7. 🔄 Gerar documentação
8. 🔄 Validar estrutura

**Status:** Em andamento
