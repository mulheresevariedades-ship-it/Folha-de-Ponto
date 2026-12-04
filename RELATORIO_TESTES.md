# Relatório de testes — Ponto Digital (preparação Windows 10 VM)

Data do relatório: 2026-05-15  
Ambiente de execução dos testes automatizados/smoke: Windows (host de desenvolvimento deste workspace), Node local 18.18.1 no PATH; Node embutido do portable 24.12.0 para execução do app portátil. **Não é uma VM Windows 10 limpa.**

## Resumo executivo

| Categoria | Status | Evidência |
|---|---|---|
| Testes automatizados desktop launcher | **PASSOU** | `pnpm --filter @workspace/desktop test` — 20 testes, 0 falhas |
| Testes automatizados API | **PASSOU** | `pnpm --filter @workspace/api-server run test` — 91 testes, 0 falhas |
| Smoke test servidor portátil (healthz) | **PASSOU** | `GET /api/healthz` retornou `200 {"status":"ok"}` com Node 24 embutido |
| Build portátil com correções | **PASSOU** | `scripts/portable/package.mjs` com Node 24 embutido → `dist-portable` (636 arquivos) |
| Build instalador `.exe` 1.0.2 | **PASSOU** | `Ponto-Digital-Setup-1.0.2.exe` (157.989.081 bytes) gerado em `dist-installer/`; SHA256 `3302936F7B00B262790BDA966661EA142FDF15CA9B54C789E559DF75D638C1C1` |
| Validação em VM Windows 10 limpa | **NÃO EXECUTADO** | Requer VirtualBox/VMware + Windows 10 x64; checklist em `INSTRUCOES_VM_WINDOWS10.md` |

> **Regra de honestidade:** nenhum item acima marcado como "NÃO EXECUTADO/PENDENTE" deve ser declarado aprovado para a banca sem execução real.

## 1) Correções aplicadas no código

| Área | Problema | Correção | Arquivo(s) |
|---|---|---|---|
| Offline/frontend | Google Fonts externo (`fonts.googleapis.com/gstatic` e `@import`) causava dependência de rede | Removidas referências externas; `lang=pt-BR`; fallbacks de fonte para Windows (`Segoe UI`, `Georgia`, `Consolas`) | `artifacts/ponto-digital/index.html`, `artifacts/ponto-digital/src/index.css` |
| Build Windows | `pnpm-workspace.yaml` excluía binários win32-x64 de esbuild/rollup/lightningcss/tailwind-oxide | Removidas exclusões `win32-x64` necessárias para build Windows | `pnpm-workspace.yaml` |
| Documentação | README desatualizado (1.0.0, hash fixo antigo, sem roteiro VM) | README reescrito para v1.0.2, VM Windows 10, arquitetura, troubleshooting e limites do escopo | `README.md` |
| Entregáveis acadêmicos | Faltavam roteiro e instruções de VM/testes | Criados `INSTRUCOES_VM_WINDOWS10.md`, `ROTEIRO_APRESENTACAO.md`, `RELATORIO_TESTES.md` | arquivos novos |

## 2) Testes automatizados executados

### 2.1 Desktop launcher

Comando:

```powershell
cd Folha-de-Ponto
pnpm --filter @workspace/desktop test
```

Resultado: **PASSOU**  
Evidência resumida: `# tests 20`, `# pass 20`, `# fail 0`, `# skipped 0`.

Cobertura observada pelo suite existente: resolução de data dir, estado, identidade, portas, `ensureServer`, `waitForHealth`, `stopServer`, mensagens de erro.

### 2.2 API server

Comando:

```powershell
cd Folha-de-Ponto
pnpm --filter @workspace/api-server run test
```

Resultado: **PASSOU**  
Evidência resumida: `# tests 91`, `# suites 27`, `# pass 91`, `# fail 0`, `# skipped 0`.

Cobertura observada (pelos arquivos de teste existentes): `timesheet-files`, `file-validation`, `archive-store`, `pdf-text`, `db-errors`, `pdf-raster`, `pdf-page-text`, `ocr`, `timesheet-pdf`, rotas de integração.

## 3) Smoke tests locais executados

### 3.1 Servidor portátil existente (antes do rebuild)

- Comando: execução de `dist-portable\server\portable.mjs` com `dist-portable\runtime\node.exe` (Node 24.12.0), `PORT=8099`, `PONTO_DATA_DIR` em pasta temporária.
- Resultado: **PASSOU** — servidor iniciou e `GET /api/healthz` retornou `200` com `{"status":"ok"}`.
- Observação: execução com Node 18 do PATH falhou com `ERR_INVALID_ARG_TYPE` no bundle; o runtime embutido Node 24 funcionou. Isso reforça que o app deve ser executado com runtime suportado (o instalador/portátil já embute Node).

### 3.2 Build portátil

- Comando: `C:\Users\jasmine.araujo\AppData\Local\Temp\opencode\node-runtime\node.exe scripts\portable\package.mjs` (executado a partir de cópia do runtime em temp para evitar lock do próprio `dist-portable`).
- Resultado: **PASSOU**. Saída final: `[portatil] pronto: dist-portable (636 arquivos)`.
- Verificações: `dist-portable/server/portable.mjs`, `server/front/index.html`, OCR `por/eng` em cache, runtime Node v24.12.0 embutido.
- Sanidade offline: `dist-portable/server/front/index.html` e CSS compilado **sem** referências a `fonts.googleapis.com`/`gstatic`.

### 3.3 Build instalador

- Comando: `C:\Users\jasmine.araujo\AppData\Local\Temp\opencode\node-runtime\node.exe scripts\desktop\build-installer.mjs --skip-portable`
- Resultado: **PASSOU**.
- Artefato: `dist-installer/Ponto-Digital-Setup-1.0.2.exe` (157.989.081 bytes, ~150.7 MB)
- Blockmap: `dist-installer/Ponto-Digital-Setup-1.0.2.exe.blockmap`
- SHA256: `3302936F7B00B262790BDA966661EA142FDF15CA9B54C789E559DF75D638C1C1`
- Observação: electron-builder reportou assinatura via `signtool.exe` durante o empacotamento; a confiabilidade no Windows do usuário final depende do certificado/trust chain instalado. Validar SmartScreen/comportamento na VM.

## 4) Validação funcional por mapeamento de escopo

O pedido de validação incluía itens que precisam ser mapeados ao escopo real do produto. Não inventar funcionalidade ausente.

| Item solicitado | Status no produto | Como validar |
|---|---|---|
| Login e autenticação | **Não implementado no runtime atual** | Confirmar que app abre sem login; documentar limitação. Não criar login fictício. |
| Cadastro e gerenciamento de usuários | **Parcial: cadastro de servidores** existe; contas de usuário/login não | Validar CRUD/importação/reativação de servidores em `/servidores`. |
| Registro de entrada e saída | **Não implementado** (não é relógio de ponto) | Não simular. Validar fluxo real: upload/conferência/arquivo de folhas PDF. |
| Consulta de registros e folhas de ponto | **Implementado** | `/folhas`, filtros, visualização/download de PDF. |
| Cálculo de horas trabalhadas | **Não implementado como batida** | Validar dados extraídos/revisão da folha PDF; se houver campos de horas no PDF, verificar exibição/conferência conforme app. |
| Geração e exportação de relatórios | **Parcial: geração de folha PDF** | Gerar PDF por servidor/competência; baixar/visualizar. Não afirmar exportação inexistente. |
| Leitura e processamento de arquivos PDF | **Implementado** | Upload, prévia, OCR/texto, arquivamento. |
| Persistência no banco local | **Implementado (PGlite)** | Fechar/reabrir app; reiniciar Windows na VM. |
| Tratamento de erros e validação | **Implementado em pontos existentes** | Testar PDF inválido, duplicidade, competência não identificada, campos obrigatórios. |

## 5) Testes manuais obrigatórios na VM Windows 10 (PENDENTES)

Executar `INSTRUCOES_VM_WINDOWS10.md` e preencher:

- [ ] Instalação do `.exe` em VM limpa.
- [ ] Inicialização do app.
- [ ] Comunicação frontend/backend local.
- [ ] Funcionamento do banco local.
- [ ] Cadastro/consulta de servidores.
- [ ] Upload/prévia/arquivamento de PDF.
- [ ] Revisão/conferência.
- [ ] Geração de PDF.
- [ ] Fechamento e reabertura.
- [ ] Reinício do Windows.
- [ ] Funcionamento offline.
- [ ] Encerramento limpo.

## 6) Riscos e observações

- **Node 18 no PATH:** scripts de build/frontend acusam warning com Node 18; usar Node 24 para build/execução. Instalador portátil embute Node 24.
- **Lock de arquivo no rebuild:** não executar build portátil usando o `node.exe` de dentro de `dist-portable`; usar runtime externo/cópia temporária.
- **SmartScreen/WDAC:** instalador não assinado pode ser bloqueado; documentado no README.
- **Escopo:** pedido menciona login/batida de ponto; o produto atual é arquivo/conferência de folhas. A apresentação deve ser transparente.
- **Validação VM:** este relatório não substitui teste real em Windows 10 VM limpa.

## 7) Próximas ações recomendadas

1. ~~Confirmar conclusão do `build:portable`.~~ Concluído.
2. ~~Gerar `build:installer` e registrar hash SHA256.~~ Concluído (`3302936F7B00B262790BDA966661EA142FDF15CA9B54C789E559DF75D638C1C1`).
3. Smoke test do instalador gerado (install/silent install, launch, health, uninstall preservando dados) — idealmente em VM Windows 10 limpa ou via `scripts/desktop/smoke-test-installed.ps1`.
4. Executar checklist completo em VM Windows 10 limpa e anexar evidências (`INSTRUCOES_VM_WINDOWS10.md`).
5. Atualizar este relatório com resultados finais da VM.
