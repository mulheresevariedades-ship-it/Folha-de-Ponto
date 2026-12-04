# RELATÓRIO TÉCNICO — Correção do OCR e validação ponta a ponta (Ponto Digital)

**Repositório:** https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto.git
**Versão base:** v1.0.3 (publicada; **não sobrescrita**).
**Data desta rodada:** 04/12/2026.
**Ambiente:** Windows 11 (host), Node v24.12.0, pnpm 9.15.0, navegador Chromium via desktop.
**Código:** branch `main`, `HEAD=4c50b90`, `origin/main=12c1e23` (10 commits atrás; **nada foi commitado, pushado ou puxado** nesta rodada).
**Arquivos reais:** pacote `Arquivos para teste - Folhas de ponto da DIGEP v2026-10-14 (3).zip`, extraído **fora do repositório** (`%TEMP%\opencode\digep-input`). Nenhum PDF, planilha ou dado pessoal da DIGEP foi versionado. Nenhum nome, matrícula, e-mail ou CPF real aparece neste relatório.

> **Legenda de honestidade:** **APROVADO** = executado e verificado nesta rodada; **PARCIAL** = parte executada, parte não; **NÃO EXECUTADO** = não rodei; **FALHOU** = reproduzi falha. Não rebaixei limite de confiança e não inventei nome, matrícula ou competência.

---

## Resultado em uma página

| Critério crítico | Resultado | Evidência |
|---|---|---|
| OCR nos 3 PDFs digitalizados reais (20 páginas) | **APROVADO** — 20/20 com texto, nome e competência; matrícula lida em 19/20 (1 folha tem o campo em branco); 1 conflito de matrícula enviado para revisão | Harness real + `POST /api/batches/preview` (20 páginas, 73 s) |
| Upload, prévia, arquivamento e consulta | **APROVADO** — 16 criadas + 4 duplicadas ignoradas; 14 em 09/2026 e 2 em 08/2026; PDF baixado (134.586 bytes) | E2E local com PGlite + lease |
| Duplicidade do PDF 3 | **APROVADO** — 4 páginas repetidas detectadas; reenvio do PDF 1 retorna **409** (`duplicateCount=7`) | E2E + API |
| Guardrails JPG e DOCX | **APROVADO** — **422** “Envie apenas arquivos .pdf” | E2E + UI (JPG bloqueado antes do envio) |
| Planilhas Excel de servidores e feriados | **APROVADO** — 137 + 1 novo/4 atualizados; 39 eventos de calendário | E2E com os XLSX reais |
| `pnpm run typecheck` | **APROVADO** | raiz (todos os pacotes) |
| `pnpm --filter @workspace/api-server test` | **APROVADO 109/109** | inclui 4 regressões novas |
| `pnpm --filter @workspace/desktop test` | **APROVADO 20/20** | executado após as mudanças |
| `scripts/desktop/smoke-test-installed.ps1` | **APROVADO 3/3** (instalado 2× + ZIP) | **no binário publicado v1.0.3**, sem o fix de OCR |
| `scripts/desktop/validate-installed.mjs` | **APROVADO 22 verificações** | **no binário publicado v1.0.3**, sem o fix de OCR |
| UI web real | **APROVADO local** — abriu, editou, listou 14/2 folhas e fez prévia OCR real de página digitalizada (84%, duplicada) | navegador Chromium em `127.0.0.1:4311` |
| Lote de 20 páginas hospedado na Vercel | **NÃO VALIDADO / RISCO** — 73 s local contra `maxDuration=60` | ver seção 9 |
| Instalador v1.0.4 com o fix | **NÃO EXECUTADO** — depende de bump/aprovação | ver seção 10 |
| VM Windows 10 x64 | **NÃO EXECUTADO** | ver seção 8 |

**Conclusão curta:** o OCR e o fluxo ponta a ponta **funcionam localmente** com os arquivos reais. A publicação da v1.0.4 **não foi feita** e continua bloqueada por decisão explícita, ausência de `gh`, 10 commits de divergência, falta de reempacotamento do instalador com o fix e ausência de revalidação em VM Windows 10.

---

## 1. Por que o OCR não funcionava

Havia **dois defeitos independentes**. Corrigir só o primeiro não bastava.

### 1.1 A página rasterizada saía branca (causa raiz original)

Os três PDFs da DIGEP não têm camada de texto. Cada página é uma imagem **JPEG dentro de `FlateDecode`** (`filters=["/FlateDecode","/DCTDecode"]`).

Em `pdf-raster.ts`, `composePage` só desenhava imagens com `samples` decodificados. Quando o ativo era **somente JPEG** (`samples=null`, `jpeg=Buffer`), o `continue` descartava a imagem silenciosamente. O resultado era um PNG **válido, porém 100% branco**. O OCR de página branca retorna texto vazio **sem erro**, e o PDFium nunca era acionado porque o compositor devolvia um PNG “válido”.

**Correção:** se qualquer imagem útil for somente JPEG, `composePage` retorna `null` e `extractPageRasterDetailed` cai no **PDFium** (`renderWithPdfium`, WASM embarcado, 180 DPI, sem Poppler). Guarda adicional: compositor sem nenhum desenho também retorna `null`.

### 1.2 Mesmo com imagem, a leitura do cabeçalho era instável

A primeira versão da correção rasterizava a página inteira a 180 DPI e rodava **uma passada** de OCR. O resultado parecia bom, mas não era confiável: em uma das páginas a matrícula foi lida com **um dígito trocado e confiança alta** (por isso a conferência por confiança sozinha não basta).

**Correção da estratégia:**

- recorte do **cabeçalho** (faixa superior de **35%**) renderizado a **300 DPI**;
- `user_defined_dpi=300` explícito para o Tesseract não “adivinhar” a resolução;
- **duas passadas** por imagem: `SINGLE_BLOCK` (linhas do cabeçalho) e `AUTO` (layout geral), com `preserve_interword_spaces=1`;
- **merge das passadas** com deduplicação e detecção de conflito; o *early-stop* foi removido para não aceitar a primeira leitura;
- atalho de cabeçalho só quando **nome e competência** aparecem; sem competência, cai para a página inteira;
- fila de OCR serializada e parada imediata se o worker morrer (evita `postMessage` em worker morto e *unhandled rejection*).

Custo medido: **~2,5–6 s por página** no caminho de cabeçalho; **~10–17 s** quando precisa da página inteira. Um lote de 20 páginas fica em **~70–74 s**.

### 1.3 Competência e conflito

Antes, qualquer conflito (inclusive só na matrícula) descartava a competência. Agora:

- **conflito só na matrícula** → a competência lida é mantida, mas a página continua marcada para **revisão**;
- **conflito na própria competência** ou **confiança de OCR < 60** → competência **não** é preenchida automaticamente (vai para revisão/fallback explícito);
- **camada de texto** → usa a competência normalmente.

`OCR_MIN_CONFIDENCE=60` e a regra de revisão (`confidence < 85`) **não foram alteradas**.

---

## 2. Arquivos alterados nesta correção

| Arquivo | Mudança |
|---|---|
| `artifacts/api-server/src/lib/pdf-raster.ts` | fallback para PDFium quando a imagem é somente JPEG; guarda de compositor vazio; cabeçalho 300 DPI / faixa 0,35; página inteira 180 DPI |
| `artifacts/api-server/src/lib/ocr.ts` | duas passadas (`SINGLE_BLOCK` + `AUTO`), merge/dedupe/conflito, `user_defined_dpi`, fila serializada, parada em falha do worker |
| `artifacts/api-server/src/lib/pdf-page-text.ts` | estratégia cabeçalho → página inteira; `ocrConflicts`; `fromOcr`; `competencyFromPage` (competência confiável) |
| `artifacts/api-server/src/routes/batches.ts` | usa `competencyFromPage`, expõe `ocrConflicts`/`ocrLowConfidence` na prévia e nas notas de revisão |
| `artifacts/api-server/src/lib/pdf-raster.test.ts` | regressões: JPEG-em-Flate não pode gerar página branca; recorte de cabeçalho |
| `artifacts/api-server/src/lib/ocr.test.ts` | regressões: merge/dedupe/conflito, texto vazio, timeout sem *unhandled rejection* |
| `artifacts/api-server/src/lib/pdf-page-text.test.ts` | regressões: atalho de cabeçalho, fallback sem competência, conflito → revisão, decisão de competência |
| `vercel.json` | `api/index.js` com `maxDuration: 60` |

Nenhum dado real foi adicionado ao repositório. Scripts temporários de diagnóstico e o banco temporário do E2E foram removidos ao final.

---

## 3. Testes automatizados (executados após as mudanças)

| Comando | Resultado |
|---|---|
| `pnpm run typecheck` | **APROVADO** (scripts, ponto-digital, mockup-sandbox, api-server) |
| `pnpm --filter @workspace/api-server test` | **109/109**, 0 falhas |
| `pnpm --filter @workspace/desktop test` | **20/20**, 0 falhas |
| Suíte OCR (`ocr`, `pdf-raster`, `pdf-page-text`, `pdf-text`) | incluída nos 109; regressões novas verdes |

**Regressões novas (4):**

1. imagem DCTDecode (JPEG-em-Flate) com duas imagens e cobertura < 0,8 força o PDFium e **não** produz página branca;
2. recorte de cabeçalho respeita a faixa de 35% e a DPI;
3. merge de duas passadas deduplica e sinaliza conflito de matrícula/competência;
4. `competencyFromPage`: conflito só de matrícula mantém a competência; conflito de competência ou confiança < 60 descarta; camada de texto é confiável.

---

## 4. OCR real nas 20 páginas digitalizadas

Pipeline real (`readPageText` + cabeçalho + duas passadas + merge), mesmos arquivos da DIGEP.

| Arquivo | Páginas | Texto | Nome | Matrícula (OCR) | Competência | Confiança | Observações |
|---|---|---|---|---|---|---|---|
| Upload 1 | 7 | 7/7 | 7/7 | 6/7 | 7/7 (6×09/2026, 1×08/2026) | 80–93 | 1 página com matrícula em branco no próprio formulário; 1 conflito de matrícula → revisão |
| Upload 2 | 9 | 9/9 | 9/9 | 9/9 | 9/9 (8×09/2026, 1×08/2026) | 91–94 | sem conflito |
| Upload 3 (duplicidade) | 4 | 4/4 | 4/4 | 4/4 | 4/4 (09/2026) | 91–93 | 4 páginas repetem o Upload 2 |
| **Total** | **20** | **20/20** | **20/20** | **19/20** | **20/20** | **≥ 80** | **1 conflito; 0 fallbacks** |

**Leitura importante:**

- a competência **existe** no cabeçalho (`REFERÊNCIA MM/AAAA`) e agora é lida em **20/20** — a conclusão anterior de “competência não impressa” estava errada e foi substituída por esta evidência;
- a página com matrícula em branco **não é falha de OCR**: o campo está vazio no documento. Na prévia, o sistema pode completar a matrícula a partir do **cadastro de servidor correspondente pelo nome** (e exibe o nome do cadastro). Isso é rastreável e a página vai para revisão, mas não é o OCR “inventando”;
- o conflito de matrícula foi sinalizado (`ocrConflicts`), a página ficou com `lowConfidence=true` e foi para revisão; a competência foi mantida porque o conflito era só na matrícula;
- a confiança exibida na **prévia** é uma pontuação composta (não é a confiança bruta do Tesseract). Por isso a prévia mostra pontuações menores (ex.: 62) e mais páginas em revisão do que a confiança bruta do OCR.

---

## 5. E2E local completo (servidor portátil + PGlite + lease de edição)

Fluxo executado com os 3 PDFs, as planilhas reais, JPG e DOCX. Sem dados pessoais na saída; nenhum e-mail enviado.

| Etapa | Resultado |
|---|---|
| `GET /api/healthz` | 200 |
| Sessão de edição | lease ativo (`x-demo-session` + `POST /api/lock/heartbeat`) |
| Planilha de servidores (2 arquivos) | 137 importados; segundo arquivo: 1 novo, 4 atualizados |
| Planilha de feriados | 39 eventos importados |
| JPG disfarçado de folha | **422** “Formato não aceito. Envie apenas arquivos .pdf.” |
| DOCX | **422** “Formato não aceito. Envie apenas arquivos .pdf.” |
| `POST /api/batches/preview` | **200**, 20 páginas, 20 com nome, 20 com matrícula (após match de cadastro), 20 com competência, 20 com OCR, 4 duplicadas, 1 conflito, **73 s** |
| `POST /api/batches` (com confirmação de duplicadas) | **201**, `created=16`, `skipped=4`, **73 s** |
| Consulta 09/2026 | 14 folhas (6 em revisão / 8 reconhecidas) |
| Consulta 08/2026 | 2 folhas |
| Download de PDF arquivado | 200, `application/pdf`, **134.586 bytes** |
| Reenvio do Upload 1 | **409**, `duplicateCount=7` |
| Dashboard | 200; total 14, reconhecidas 8, revisão 6, `low_confidence=4` (pontuação composta < 70), taxa 57%, despachos 0 |

**Por que `skipped=4`:** o Upload 3 repete 4 páginas do Upload 2; o operador confirma a substituição e o sistema mantém a primeira versão, ignorando as repetidas. Não houve perda silenciosa: as 4 aparecem na prévia com motivo.

---

## 6. UI web real (navegador)

- Aplicação carregada em `http://127.0.0.1:4311/` (build atual do frontend), título **Ponto Digital DIGEP**, modo **“Edição disponível nesta sessão”**.
- Lista de competências: **09/2026 · 14 folhas** e **08/2026 · 2 folhas**, além do formulário de recebimento e do cadastro de servidores.
- Prévia real pela UI: foi enviada **uma página digitalizada já arquivada** para o fluxo de recebimento; a UI chamou a API, aplicou OCR e exibiu **1 página, servidor reconhecido, competência 09/2026, 84% de confiança, origem “OCR do PDF”, situação “Duplicado já arquivada”**.
- JPG: a UI **bloqueia antes do envio** (botão de análise desabilitado); a API também rejeita com **422**.
- Não foi feito envio de e-mail real; não havia credenciais e não houve autorização.

> A UI foi validada por DOM/acessibilidade e texto renderizado (o desktop remoto não permitia captura de tela). O lote de 20 páginas foi validado pela API real e pela mesma UI compilada; o navegador foi usado para o fluxo de prévia de uma página.

---

## 7. Planilhas, feriados e guardrails

- **Servidores:** os XLSX reais foram lidos; 137 cadastros importados e o segundo arquivo atualizou 4 + inseriu 1.
- **Calendário:** 39 eventos importados; consulta retornou 39.
- **DOCX de roteiro de testes:** corretamente recusado (não é folha de ponto).
- **JPG de teste:** recusado no cliente e na API.
- A geração de PDF de competência e a revisão de folha foram exercitadas pelo `validate-installed.mjs` no binário v1.0.3 (6.211 bytes; revisão 200). Não foram reexecutadas na UI com o fix de OCR.
- **Faltantes, Despachos e Auditoria pela UI com este lote:** **NÃO EXECUTADO**. Auditoria foi exercitada apenas no baseline (8 eventos). Nenhum despacho/e-mail foi disparado.

---

## 8. Desktop Windows e VM

### 8.1 Scripts exigidos (executados)

Executados contra o **instalador publicado v1.0.3** disponível em `Downloads` (baseline, **sem** as mudanças de OCR desta rodada), porque ainda não foi gerado um instalador novo:

| Script | Resultado |
|---|---|
| `scripts/desktop/smoke-test-installed.ps1 -InstallerPath ...1.0.3.exe -ZipPath ...` | **APROVADO 3/3**: instalação silenciosa, 2 aberturas do instalado e 1 do ZIP portátil; healthcheck na 8080, UI montada, dados presentes, encerramento gracioso |
| `scripts/desktop/validate-installed.mjs --installer ...1.0.3.exe` | **APROVADO — 22 verificações**, incluindo instalação, backend, UI, trava, dashboard, cadastro/consulta de servidor, calendário, geração de PDF (6.211 bytes), prévia de lote (4 entradas, OCR 55%), arquivamento (4), consulta, revisão, auditoria (8 eventos), diagnóstico do OCR, encerramento e **persistência após reabrir** |

Evidências locais (não versionadas): `dist-installer/smoke-logs/launcher-run-1..3.log` e `dist-installer/validation-1.0.3-baseline/validation.md`.

**Ressalva obrigatória:** esses scripts validam o **pacote desktop e o fluxo funcional do binário v1.0.3 publicado**, não o código local com o fix de OCR. O instalador v1.0.4 com o fix **não foi construído** nesta rodada.

### 8.2 VM Windows 10 x64

**NÃO EXECUTADO.** Não havia VM Windows 10 disponível/confirmada neste ambiente. A última evidência de Win10 é anterior e não contém esta mudança. Portanto **não declaro** “validado em Windows 10” para esta correção.

---

## 9. Limite da Vercel: lote de 20 páginas não cabe em 60 s

O `vercel.json` está com `maxDuration: 60`. Medições locais:

- prévia de **20 páginas**: **73 s**;
- arquivamento (reprocessa as 20): **73 s**;
- cada PDF isolado: ~25 s (7 pág.), ~32 s (9 pág.), ~14 s (4 pág.).

**Consequência:** na Vercel (limite de 60 s do plano atual), enviar os **3 PDFs juntos** tende a estourar o tempo e retornar erro de função, mesmo com o OCR correto. No desktop/portátil não há esse limite. Para a versão web, as saídas são: enviar **um PDF por vez**, aumentar o limite (plano superior) ou otimizar o processamento/paralelizar com cache. Isso **não foi validado em produção** e deve ser tratado antes de divulgar a versão web como pronta para lotes de 20 páginas.

---

## 10. v1.0.4, git e publicação

- **v1.0.3 permanece intacta**; nenhuma release foi sobrescrita.
- **v1.0.4 não foi publicada.**
- **Nada foi commitado, enviado ou puxado.** O repositório está 10 commits atrás de `origin/main`; sincronizar agora pode conflitar com trabalho local não commitado.
- `gh` CLI não está instalado; não há credenciais de publicação configuradas nesta sessão.
- Faltam, para publicar com honestidade:
  1. aprovação explícita para commit/push e bump de versão;
  2. decisão sobre os 10 commits de divergência (merge/rebase);
  3. bump para `1.0.4` e reconstrução do instalador + ZIP portátil **com o fix**;
  4. rodar novamente `smoke-test-installed.ps1` e `validate-installed.mjs` **no artefato 1.0.4**;
  5. revalidar em **VM Windows 10 x64**;
  6. só então publicar a release (sem tocar na v1.0.3).

---

## 11. Tabela obrigatória (status + evidência, sem dados pessoais)

| Teste | Esperado | Obtido | Status | Evidência |
|---|---|---|---|---|
| OCR Upload 1 — 7 páginas | Ler e identificar | 7/7 texto/nome/competência; matrícula 6/7 (campo em branco); 1 conflito → revisão; arquivado | **APROVADO** | harness real + `/batches/preview` + `/batches` 201 |
| OCR Upload 2 — 9 páginas | Ler e identificar | 9/9 texto/nome/matrícula/competência; sem conflito | **APROVADO** | idem |
| OCR Upload 3 — 4 páginas | Ler e detectar duplicidade | 4/4; repete Upload 2; 4 duplicadas; ignoradas no arquivamento | **APROVADO** | prévia + `created=16/skipped=4` |
| Importação Excel — servidores | Dados corretos | 137 + 1 novo/4 atualizados | **APROVADO** | `/employees/import/preview` + `/employees/import` |
| Importação Excel — feriados | Datas corretas | 39 eventos | **APROVADO** | `/calendar/import` + `/calendar` |
| Cadastro de servidor | Salvar e consultar | CRUD via API no baseline (201/200); importação real | **APROVADO** (baseline) | `validate-installed` |
| Calendário | Consultar | 39 eventos; UI lista | **APROVADO** (baseline + import) | API + UI |
| Folhas — arquivar/consultar/baixar | Funcionar | 16 criadas, 4 ignoradas; 14+2; PDF 134.586 bytes | **APROVADO** | E2E |
| Folhas — gerar PDF | Gerar | 6.211 bytes no baseline | **APROVADO** (baseline) | `validate-installed` |
| Faltantes | Identificar ausência | não exercitado com este lote | **NÃO EXECUTADO** | só testes |
| Despachos | Registrar/enviar | nenhum e-mail enviado; não exercitado | **NÃO EXECUTADO** | — |
| Auditoria | Registrar eventos | 8 eventos no baseline; não conferida na UI com o fix | **PARCIAL** | `validate-installed` |
| Versão web — UI real | Fluxos | abriu em modo edição; 14/2; prévia OCR real de 1 página (84%); JPG bloqueado | **APROVADO local** | navegador + API |
| Versão web — Vercel | Lote de 20 páginas | 73 s local > 60 s; não testado em produção | **NÃO VALIDADO / RISCO** | seção 9 |
| Windows desktop — scripts | Instalar/abrir/persistir | 3/3 + 22 verificações | **APROVADO no binário v1.0.3** | logs + validation.md |
| Windows desktop — com o fix | Instalar/abrir/OCR real | instalador 1.0.4 com o fix não construído | **NÃO EXECUTADO** | — |
| VM Windows 10 x64 | Execução real | sem VM disponível | **NÃO EXECUTADO** | — |

---

## 12. Respostas aos 12 pontos finais

1. **Por que o OCR não funcionava?**
   Porque o compositor de página descartava imagens **somente JPEG** (`samples=null`) e gerava um PNG **em branco**; o OCR lia página vazia sem erro. Além disso, a leitura de cabeçalho em uma única passada a 180 DPI trocava dígitos com confiança alta.

2. **O que foi corrigido?**
   Fallback para PDFium quando a imagem é JPEG-em-Flate; cabeçalho a 300 DPI com faixa de 35%; `user_defined_dpi`; duas passadas (`SINGLE_BLOCK` + `AUTO`) com merge/conflito; fila serializada; e decisão de competência que não descarta o mês quando o conflito é só na matrícula. Limites de confiança **não** foram reduzidos.

3. **Quantas páginas foram processadas?**
   **20/20** páginas dos 3 PDFs digitalizados (7 + 9 + 4), além de 1 JPG usado como guardrail (recusado) e 1 DOCX (recusado).

4. **O reconhecimento é satisfatório?**
   **Sim, para processamento com conferência:** 20/20 com texto, nome e competência; 19/20 com matrícula lida (a outra está em branco no documento); confiança bruta ≥ 80; 1 conflito sinalizado. Não é 100% automático — páginas de baixa confiança/conflito vão para revisão.

5. **Quais dados foram identificados corretamente?**
   Nome do servidor, matrícula (quando impressa), competência (mês/ano), cargo/padrão/carga horária e cabeçalho institucional. Dados pessoais não são reproduzidos neste relatório. A grade de dias continua sendo ruído e não é usada como dado confiável.

6. **Os 3 PDFs foram arquivados?**
   **Localmente sim:** 16 folhas criadas, 4 páginas duplicadas do Upload 3 ignoradas; 14 em 09/2026 e 2 em 08/2026; PDF arquivado baixado com sucesso. Na Vercel, o lote completo de 20 páginas ainda não é viável em 60 s.

7. **A duplicidade funcionou?**
   **Sim:** 4 duplicadas dentro do lote (Upload 3 repetindo Upload 2); reenvio do Upload 1 retornou **409** com 7 duplicadas. A substituição foi confirmada explicitamente (`replaceDuplicates`), mantendo a primeira versão.

8. **Quais testes do sistema passaram?**
   `typecheck` da raiz; **109/109** na API; **20/20** no desktop; regressões de OCR; E2E real de 20 páginas; UI web local; e os dois scripts de desktop (**3/3** e **22 verificações**) no binário v1.0.3.

9. **A versão web funciona?**
   **Localmente sim** (modo portátil + PGlite + UI real). **Em produção na Vercel, o lote de 20 páginas não foi validado** e tende a exceder 60 s; cada PDF isolado cabe no limite. Não publico dados da DIGEP.

10. **O instalador Windows funciona?**
    O instalador **v1.0.3 publicado** funciona nos scripts (3/3 e 22 verificações). O instalador **v1.0.4 com esta correção ainda não foi construído/testado**, então não afirmo que ele funciona.

11. **A VM Windows 10 foi realmente testada?**
    **Não nesta rodada.** Não havia VM disponível; a última evidência de Win10 é anterior e sem esta mudança. Não declaro validado em Win10.

12. **Link da nova versão publicada?**
    **Nenhum. A v1.0.4 não foi publicada e a v1.0.3 não foi sobrescrita.** A release atual continua sendo a v1.0.3: https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto/releases/tag/v1.0.3. Publicar exige aprovação, bump/reempacotamento, reexecução dos scripts no artefato novo e validação em Win10.

---

## 13. Limitações e riscos conhecidos

1. **Vercel 60 s**: lote de 20 páginas (~73 s) não cabe; enviar um PDF por vez ou aumentar o limite/otimizar.
2. **Qualidade do scan**: acentos, espaçamento e grade de dias ainda geram ruído; nomes/matrículas de baixa confiança vão para revisão.
3. **Matrícula ausente no documento**: a prévia pode completar pelo cadastro correspondente ao nome; isso deve ser conferido (não é leitura de OCR).
4. **Match por nome**: se houver homônimos ou nome OCR muito errado, o vínculo com o cadastro pode errar; a página continua em revisão, mas o operador deve conferir.
5. **Instalador com o fix**: não reempacotado; scripts rodaram no v1.0.3 publicado.
6. **VM Windows 10**: não revalidada.
7. **Faltantes/Despachos/Auditoria pela UI com este lote**: não exercitados; nenhum e-mail real foi enviado.
8. **Outros formatos de imagem** (CCITT/JBIG2/JPX) e rotação não foram testados com arquivos reais desta DIGEP.
9. **Git divergente**: 10 commits atrás de `origin/main`; sincronizar sem decisão pode gerar conflito com mudanças locais.

---

## 14. Alterações no repositório e limpeza

- Código: `pdf-raster.ts`, `ocr.ts`, `pdf-page-text.ts`, `batches.ts`; testes `pdf-raster.test.ts`, `ocr.test.ts`, `pdf-page-text.test.ts`; `vercel.json`.
- Documentação: este relatório e a referência de versão no `README.md`.
- **Não versionado**: nenhum PDF/planilha da DIGEP, nenhum dado pessoal, nenhum `dist*`, nenhum banco temporário.
- **Removidos ao final**: scripts temporários `tmp-*.mts` em `artifacts/api-server`, banco PGlite de E2E, ZIP instalado temporário e saídas de OCR em `%TEMP%`.
- Evidências locais mantidas fora do git: `dist-installer/smoke-logs/` e `dist-installer/validation-1.0.3-baseline/`.

---

## 15. Recomendação

O núcleo do problema (**OCR em PDF digitalizado**) está corrigido e comprovado com os arquivos reais, incluindo arquivamento, duplicidade, consulta, download e UI local. Para publicar a **v1.0.4** com segurança, na ordem:

1. aprovar commit/bump e resolver a divergência de 10 commits;
2. bump para `1.0.4`, rebuild do instalador + ZIP portátil com o fix;
3. rodar `smoke-test-installed.ps1` e `validate-installed.mjs` **no artefato 1.0.4**;
4. revalidar na VM Windows 10 x64;
5. decidir o comportamento do lote de 20 páginas na Vercel (um PDF por vez ou plano/limite maior);
6. publicar a release v1.0.4 sem tocar na v1.0.3.
