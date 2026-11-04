# Tutorial: Baixar, importar e instalar o Ponto Digital DIGEP no Power Apps

**Objetivo:** Testar o app convertido no seu ambiente do MRE  
**Arquivos necessários:** `PontoDigitalDIGEP_Solucao_v1.0.0.zip` (recomendado)

## 1. Baixar os arquivos do GitHub

### Opção A: Baixar pasta inteira (mais simples)
1. Acesse o repositório: [https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto](https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto)
2. Clique em **Code** > **Download ZIP**
3. Extraia o ZIP no seu computador
4. Abra a pasta `Folha-de-Ponto\CONVERSAO_POWER_APPS\`

### Opção B: Clonar com Git (se já usa Git)
```bash
git clone https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto.git
cd Folha-de-Ponto\CONVERSAO_POWER_APPS
```

Os arquivos que você vai usar são:
- `PontoDigitalDIGEP_Solucao_v1.0.0.zip` ← **Use este primeiro**
- `CONFIGURACAO_MRE.md` ← Guia detalhado
- `MAPEAMENTO_PONTO_DIGEP.md` ← Para entender o app

## 2. Importar a Solução no Power Apps

1. Acesse **[make.powerapps.com](https://make.powerapps.com)**
2. No canto superior direito, selecione o **ambiente** correto do MRE (ambiente onde você criou "Ponto Digital DIGEP")
3. No menu lateral, clique em **Soluções** > **Importar solução**
4. Clique em **Procurar** e selecione `PontoDigitalDIGEP_Solucao_v1.0.0.zip`
5. Clique em **Avançar**

## 3. Configurar na tela de importação

Na tela "Configurações avançadas" ou "Revisar e importar":

### 3.1 Variáveis de Ambiente
Quando aparecer **Variáveis de ambiente**, clique no campo e informe:

```
URL_BASE_DA_SUA_API
```

Exemplo: `https://api-pontodigital.seudominio.gov.br` (sem `/api` no final)

> **Importante:** Pergunte ao responsável pela API qual é a URL correta.

### 3.2 Referências de Conexão
Quando aparecer **Referências de conexão**:

1. Clique em **Selecionar conexão** ao lado de `Ponto Digital DIGEP API`
2. Se já tiver uma conexão criada, selecione-a
3. Se não tiver, clique em **+ Nova conexão**:
   - Selecione **Ponto Digital DIGEP API**
   - Cole a **URL Base da API** (mesma da variável)
   - Clique em **Criar**
4. Volte para a importação e continue

### 3.3 Finalizar
1. Revise os componentes que vão ser importados
2. Marque as opções conforme necessário
3. Clique em **Importar**
4. Aguarde alguns minutos até aparecer "Importação concluída"

## 4. Abrir e testar o App

1. Vá em **Aplicativos** no menu lateral
2. Você verá **Ponto Digital DIGEP** na lista
3. Clique nos 3 pontinhos (...) > **Editar** para abrir no Power Apps Studio (opcional, para conferir)
4. Ou clique direto para **Executar** (Jogar)
5. Teste as telas principais

## 5. Checklist de teste

Teste nesta ordem para validar:

| # | Tela/Ação | Resultado Esperado | OK? |
|---|---|---|---|
| 1 | **Abrir app** | Carrega sem erros | ☐ |
| 2 | **Dashboard (Início)** | Aparece métricas e gráficos | ☐ |
| 3 | **Folhas de Ponto** | Lista carrega, consegue filtrar por competência | ☐ |
| 4 | **Servidores** | Lista de colaboradores aparece | ☐ |
| 5 | **Calendário** | Datas especiais carregam | ☐ |
| 6 | **Faltantes** | Mostra servidores sem folha | ☐ |
| 7 | **Despachos/Envios** | Lista de envios aparece | ☐ |
| 8 | **Configurações** | Tela abre sem erro | ☐ |
| 9 | **Auditoria** | Trilha de eventos aparece | ☐ |
| 10 | **Upload de PDF** (se houver arquivo teste) | Pré-visualização funciona | ☐ |

## 6. Troubleshooting (erros mais comuns)

| Erro | Motivo | Solução |
|---|---|---|
| **"Não é possível conectar à API"** | URL errada ou API offline | Verifique a URL da API. Teste acessando `SUA_URL/api/healthz` no navegador |
| **"Conector não encontrado"** | Conexão não criada corretamente | Vá em **Conexões** > crie conexão com o conector |
| **Tela em branco / Erro 404** | BasePath incorreto | Verifique se URL não tem `/api` no final na variável/conexão |
| **CORS bloqueado** | Domínio Power Apps não liberado | Pedir ao responsável da API liberar `*.powerapps.com` e `*.powerplatform.com` |
| **"Sistema em uso por outro usuário"** | Trava de concorrência ativa | Feche outras abas do app e aguarde ~30 segundos ou use outra sessão |
| **Botões desabilitados** | Modo somente leitura (trava) | Normal se outra pessoa estiver editando. Aguarde liberar |
| **Upload não funciona** | CORS ou configuração multipart | Verificar CORS na API. Testar primeiro com listagem que já funciona |

## 7. Dicas importantes

- **Use a solução .zip sempre que possível** - É a forma mais completa e correta
- **Não crie o app do zero** - Importe a solução, não copie tela por tela
- **Teste em modo "Executar"** - Não só no Studio. Execute o app publicado/compartilhado
- **Conecte com a API real** - Para testar todas as funcionalidades (upload, OCR, lote) precisa da API rodando
- **Compartilhe com cuidado** - Se for compartilhar com outros, verificar permissões do ambiente

## 8. Arquivos de apoio

Dentro da pasta `CONVERSAO_POWER_APPS/` você também tem:

- `CONFIGURACAO_MRE.md` - Versão mais detalhada com todos os passos
- `MAPEAMENTO_PONTO_DIGEP.md` - Mostra exatamente o que foi convertido (telas, regras, endpoints)
- `CUSTOM_CONNECTOR_SWAGGER.json` - Para referência se precisar ajustar o conector

**Dúvida em algum passo?** Me fala qual tela/erro que aparece que te ajudo na hora.  
**Pronto para testar!**
