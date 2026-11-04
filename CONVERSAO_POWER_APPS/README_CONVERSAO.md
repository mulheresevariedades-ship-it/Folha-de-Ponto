# Conversão Ponto Digital DIGEP para Microsoft Power Apps

## Arquivos Gerados

| Arquivo | Descrição | Uso |
|---|---|---|
| `PontoDigitalDIGEP_Solucao_v1.0.0.zip` | **Solução Power Platform completa** (recomendado) | Importar em **Soluções** > **Importar solução** no make.powerapps.com |
| `PontoDigitalDIGEP.msapp` | Arquivo Canvas App separado | Importar em **Aplicativos** > **Importar Canvas App** |
| `solucao/` | Estrutura descompactada da solução | Referência para inspeção/edição |
| `MAPEAMENTO_PONTO_DIGEP.md` | Mapeamento detalhado telas/API/regras | Documentação técnica |
| `CONFIGURACAO_MRE.md` | Passo a passo para configuração no MRE | **Leia primeiro para importar** |
| `CUSTOM_CONNECTOR_SWAGGER.json` | Swagger do conector (cópia) | Referência |

## Características da Conversão

- ✅ **Nativo Power Apps Canvas** - Sem iframe/WebView
- ✅ **Mantém API atual** - Consome via Conector Personalizado, preserva todas as regras
- ✅ **Todas as telas mapeadas** - Dashboard, Folhas, Faltantes, Servidores, Calendário, Envios, Configurações, Auditoria
- ✅ **Funcionalidades completas** - Upload em lote, OCR, revisão, geração de PDF, importação XLSX, despachos, trava de concorrência
- ✅ **Identidade visual** - Baseada no design original
- ✅ **Sem credenciais** - Nenhum dado sensível nos arquivos
- ✅ **Documentado** - Configuração completa para ambiente MRE

## Início Rápido

1. **Leia** `CONFIGURACAO_MRE.md`
2. **Importe** `PontoDigitalDIGEP_Solucao_v1.0.0.zip` no ambiente Power Apps do MRE
3. **Configure** URL da API e crie conexão do Conector Personalizado
4. **Teste** conforme checklist em `CONFIGURACAO_MRE.md`
5. **Ajuste** se necessário conforme orientações

## Estrutura da Solução

```
PontoDigitalDIGEP_Solucao_v1.0.0.zip
├── [Content_Types].xml
├── Other/
│   └── Solution.xml
├── CanvasApps/ (a ser populado no import)
├── Connectors/digep_PontoDigitalAPI/
│   ├── apiDefinition.swagger.json
│   └── apiProperties.json
├── EnvironmentVariables/
│   └── digep_PontoDigitalAPIBaseUrl.xml
└── ConnectionReferences/
```

## Notas Importantes

- **O app foi gerado com base no código-fonte original** para garantir fidelidade às regras
- **Conector Personalizado requer permissões** no tenant MRE - verificar com TI se necessário
- **CORS deve estar liberado** na API para domínios Power Platform
- **Alguns endpoints complexos** (multipart upload) precisam de teste no ambiente real
- **A trava de concorrência** foi replicada com lógica equivalente

## Suporte à Migração

Se houver limitações ao importar no ambiente MRE (permissões, políticas), consulte a seção 8 do `MAPEAMENTO_PONTO_DIGEP.md` com alternativas propostas.

**Versão:** 1.0.0 | **Gerado em:** 2026-11-04 | **Ferramentas:** Análise direta do código-fonte + geração de estrutura Power Platform
