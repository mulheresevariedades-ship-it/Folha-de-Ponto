# Configuração no Ambiente do MRE

**Solução:** Ponto Digital DIGEP  
**Versão:** 1.0.0  
**Data:** 2026-11-04

## 1. Pré-requisitos

- [ ] Acesso ao Power Apps institucional do MRE (ambiente Maker/Environment adequado)
- [ ] Permissões para importar soluções não gerenciadas/gerenciadas conforme política
- [ ] Permissões para criar/importar Conectores Personalizados
- [ ] URL da API do Ponto Digital DIGEP acessível pela internet/intranet conforme regras do MRE
- [ ] CORS configurado na API para permitir domínios Power Platform (`*.powerapps.com`, `*.powerplatform.com`)

## 2. Importação da Solução

### Opção A: Importar solução .zip (Recomendada)

1. Acesse [make.powerapps.com](https://make.powerapps.com)
2. Selecione o ambiente correto do MRE
3. Vá em **Soluções** > **Importar solução**
4. Clique em **Procurar** e selecione `PontoDigitalDIGEP_Solucao_v1.0.0.zip`
5. Revise os componentes e clique em **Avançar**
6. Configure as **Variáveis de Ambiente** quando solicitado
7. Configure as **Referências de Conexão** quando solicitado
8. Clique em **Importar** e aguarde a conclusão

### Opção B: Importar apenas o Canvas App (.msapp)

1. Acesse [make.powerapps.com](https://make.powerapps.com)
2. Vá em **Aplicativos** > **Importar Canvas App**
3. Selecione `PontoDigitalDIGEP.msapp`
4. Configure o Conector Personalizado após importação

## 3. Configuração do Conector Personalizado

### 3.1 Criar Conexão

1. Após importação, vá em **Conexões** > **+ Nova conexão**
2. Procure por **Ponto Digital DIGEP API**
3. Informe a **URL Base da API**:
   - Exemplo: `https://api-pontodigital.mre.gov.br` (sem `/api` no final)
   - Ou conforme ambiente disponibilizado
4. Clique em **Criar**

### 3.2 Verificar Permissões

O conector usa autenticação **Nenhuma** por padrão (conforme API atual). Caso a API exija autenticação no ambiente do MRE, será necessário ajustar o conector.

### 3.3 Testar Conexão

1. Abra o Conector Personalizado > **Teste**
2. Execute operação `HealthCheck` 
3. Verifique se retorna status 200

## 4. Configuração de Variáveis de Ambiente

Na solução importada:

1. Vá em **Soluções** > **Ponto Digital DIGEP** > **Variáveis de ambiente**
2. Abra `Ponto Digital API Base URL`
3. Defina o valor atual com a URL da API
4. Salve

**Importante:** Não inclua credenciais nas variáveis. A API atual não exige autenticação, mas a trava de concorrência usa `sessionId` gerado localmente.

## 5. Configuração CORS na API

Para que o Power Apps consiga chamar a API, é necessário liberar CORS. Adicionar no servidor:

```javascript
// Exemplo
app.use(cors({
  origin: [
    'https://make.powerapps.com',
    'https://*.powerapps.com',
    'https://*.powerplatform.com'
  ],
  credentials: true
}));
```

**Verificar com TI do MRE** se há restrições de firewall/proxy para domínios do Power Platform.

## 6. Ajustes no Canvas App

Após importação, abra o app **Ponto Digital DIGEP** no Power Apps Studio:

### 6.1 Atualizar Conexões

1. **Exibir** > **Fontes de dados** > Adicionar/remover conexões
2. Conectar ao **Ponto Digital DIGEP API**
3. Verificar se todas as chamadas estão usando o conector

### 6.2 Verificar URL Base

Caso não use variável de ambiente, atualizar nas fórmulas onde necessário. O app deve ler da variável de ambiente ou da conexão.

### 6.3 Configurar Trava de Concorrência

O app já está preparado para:
- Gerar `sessionId` único por sessão
- Chamar `HeartbeatLock` a cada 10 segundos
- Verificar estado com `GetLockState`
- Liberar com `ReleaseLock` ao sair

**Header necessário:** Algumas chamadas POST/PATCH podem exigir header `x-demo-session` conforme middleware `requireDemoLease`. Verificar no conector se precisa adicionar.

## 7. Testes Obrigatórios

Execute nesta ordem:

| Teste | Ação | Esperado |
|---|---|---|
| **1. Health Check** | Abrir app / chamar HealthCheck | Status 200 |
| **2. Dashboard** | Acessar tela Início | Métricas carregam |
| **3. Listar Servidores** | Tela Servidores | Lista carrega |
| **4. Listar Competências** | Verificar seletor | Competências aparecem |
| **5. Listar Folhas** | Tela Folhas de Ponto | Lista carrega |
| **6. Trava** | Abrir em duas abas | Segunda fica em modo leitura |
| **7. Upload (teste)** | Pré-visualizar 1 PDF pequeno | Prévia funciona |
| **8. Revisão** | Abrir folha em revisão | PDF exibe + formulário funciona |

## 8. Troubleshooting

| Erro | Causa Provável | Solução |
|---|---|---|
| **"Não é possível conectar"** | URL incorreta ou CORS | Verificar URL e configuração CORS |
| **"Conector não encontrado"** | Conexão não criada | Criar conexão em Conexões |
| **"403/401"** | Permissões ou bloqueio | Verificar firewall/proxy MRE |
| **Trava sempre em leitura** | sessionId não enviado | Verificar geração de GUID e chamadas heartbeat |
| **Upload falha** | multipart não suportado | Verificar configuração do conector |
| **PDF não exibe** | URL do arquivo | Usar `Launch()` ou verificar resposta |

## 9. Observações Importantes

- **Sem credenciais nos arquivos** - Nenhum token/senha está incluído
- **API deve permanecer ativa** - O app consome a API existente, não migra lógica
- **Modo demonstração** - Mantém comportamento atual (sem login)
- **Funcionalidades completas** - Todas as telas mapeadas estão contempladas na estrutura
- **Limitações identificadas** - Ver `MAPEAMENTO_PONTO_DIGEP.md` seção 8

## 10. Suporte

Em caso de dúvidas sobre mapeamento/regras, consultar:
- `MAPEAMENTO_PONTO_DIGEP.md` - Mapeamento detalhado
- `README_CONVERSAO.md` - Instruções gerais
- Código original em `artifacts/` - Fonte de verdade para regras
