# Estrutura de Listas SharePoint

Crie as seguintes listas no seu site SharePoint. Todas usam apenas tipos de coluna padrão (sem recursos Premium).

## 1. Lista: Servidores
**Nome:** `PontoDigital_Servidores`  
**Tipo:** Lista personalizada

| Coluna | Tipo | Obrigatório | Observação |
|---|---|---|---|
| Titulo (Title) | Texto | Sim | Nome completo do servidor |
| Matricula | Texto (linha única) | Sim | Número da matrícula |
| CPF | Texto (linha única) | Não | CPF (pode mascarar) |
| Email | Texto (linha única) | Não | E-mail institucional |
| Cargo | Texto (linha única) | Não | Cargo |
| CargaHoraria | Número | Não | Carga horária semanal |
| AcumulaCargo | Sim/Não | Não | Acumula cargos |
| Ativo | Sim/Não | Não | Padrão: Sim |

## 2. Lista: FolhasPonto
**Nome:** `PontoDigital_Folhas`  
**Tipo:** Lista personalizada

| Coluna | Tipo | Obrigatório | Observação |
|---|---|---|---|
| Titulo (Title) | Texto | Sim | ID da folha (F-XXXX) |
| Servidor | Pesquisa (lookup) | Não | Apontar para Servidores |
| Competencia | Texto (AAAA-MM) | Sim | Mês/ano de competência |
| Matricula | Texto | Não | Matrícula do servidor |
| Status | Escolha | Sim | Opções: Pendente, Revisão necessária, Baixa confiança, Reconhecida, Arquivada, Rejeitada |
| Confianca | Número | Não | Percentual de confiança OCR |
| OrigemCompetencia | Escolha | Não | Opções: conteudo-pdf, ocr-conteudo-pdf, fallback, nao-identificada |
| Observacao | Texto multilinha | Não | Notas/revisão |
| RevisadoEm | Data e hora | Não | Data da revisão |
| NomeArquivo | Texto | Não | Nome do arquivo PDF |

## 3. Lista: Calendario
**Nome:** `PontoDigital_Calendario`  
**Tipo:** Lista personalizada

| Coluna | Tipo | Obrigatório | Observação |
|---|---|---|---|
| Titulo (Title) | Texto | Sim | Descrição do evento |
| DataEvento | Data e hora (apenas data) | Sim | Data |
| TipoEvento | Escolha | Sim | Opções: Feriado, Recesso, Ponto facultativo, Suspensão de expediente, Outro |

## 4. Lista: Despachos
**Nome:** `PontoDigital_Despachos`  
**Tipo:** Lista personalizada

| Coluna | Tipo | Obrigatório | Observação |
|---|---|---|---|
| Titulo (Title) | Texto | Sim | Identificador |
| Servidor | Pesquisa | Não | Apontar para Servidores |
| Competencia | Texto | Não | Competência |
| Status | Escolha | Sim | Opções: Pendente, Enviado, Erro |
| ModoEnvio | Escolha | Não | Padrão: Simulado |
| DataCriacao | Data e hora | Não | |
| DataEnvio | Data e hora | Não | |
| MensagemErro | Texto multilinha | Não | |

## 5. Lista: Auditoria
**Nome:** `PontoDigital_Auditoria`  
**Tipo:** Lista personalizada

| Coluna | Tipo | Obrigatório | Observação |
|---|---|---|---|
| Titulo (Title) | Texto | Sim | Ação realizada |
| Entidade | Texto | Não | Tipo de entidade |
| EntidadeID | Texto | Não | ID do registro |
| Usuario | Texto | Não | Quem realizou |
| DataHora | Data e hora | Não | Timestamp |
| Detalhes | Texto multilinha | Não | Detalhes da ação |

## Biblioteca de Documentos: Arquivos
**Nome:** `PontoDigital_Arquivos`  
**Tipo:** Biblioteca de Documentos

Usada para armazenar os arquivos PDF das folhas de ponto enviados.

## Instruções de criação

1. Acesse o site SharePoint do seu ambiente MRE
2. Crie cada lista com os nomes exatos acima
3. Adicione as colunas conforme tabela
4. Para colunas "Pesquisa", vincule à lista correspondente
5. Para colunas "Escolha", adicione os valores listados
6. Crie também a biblioteca de documentos `PontoDigital_Arquivos`
7. Anote a URL do site SharePoint para configurar no app
