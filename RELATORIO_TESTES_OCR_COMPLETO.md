# RELATÓRIO TÉCNICO — Correção de OCR e auditoria funcional (Ponto Digital v1.0.3)

**Repositório:** https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto.git
**Versão base:** v1.0.3 (publicada, **não sobrescrita**).
**Data:** 02/12/2026.
**Ambiente de teste:** Windows 11 Pro 26300 (host), Node v26.13.1, pnpm 9.15.0 (instalado global; engine do repo pede Node 24, roda em 22/26 com aviso), sem publicar dados da DIGEP.
**Arquivos reais:** pacote `Arquivos para teste - Folhas de ponto da DIGEP v2026-10-14 (1).zip` (extraído em pasta temporária **fora do repositório**; **nada** versionado; **nenhum dado pessoal** neste relatório).

> Honestidade: status **APROVADO** só com evidência verificável; **FALHOU** quando reproduzido; **NÃO EXECUTADO** quando não rodei; **NÃO APLICÁVEL** quando a feature não existe. Não rebaixei `OCR_MIN_CONFIDENCE`, não inventei dados. Nomes/matrículas extraídos por OCR **não** são reproduzidos aqui por privacidade.

---

## 1. Por que o OCR não estava funcionando

**Causa raiz (reproduzida e corrigida), não era "Tesseract não inicializa".**

O motor **tesseract.js** inicializava corretamente, os modelos **por/eng** carregavam (`ocrDiagnostics()`: `motorDisponivel=true`, `workerEmbutido=true`, cache `por.traineddata`+`eng.traineddata`; no build portátil `dist-portable/server/ocr/tessdata` tem `por.traineddata.gz`+`eng.traineddata.gz`, "OCR funciona sem internet"). O problema era a **imagem** entregue ao OCR.

### Os três PDFs digitalizados da DIGEP

- **Sem camada de texto** (`embeddedLen=0`): precisam de OCR por imagem. ✔ esperado.
- Cada página é uma imagem que **já existe no PDF**: `filters=["/FlateDecode","/DCTDecode"]`, isto é **JPEG dentro de FlateDecode**; `Subtype=/Image`, `Width=1240`, `Height=1754`, página A4 ~595×842pt, rotação 0. (`pageImageFilters`, `decodeFilters` inflam o Flate e então retornam `{kind:'jpeg'}`.)
- **Achado nos testes ANTES da correção:** `extractPageRasterDetailed` devolvia `format=png`, 1240×1754, **`bytes=5785`**, e a verificação de pixels mostrou **`min=max=255`, `nonwhite=0` → página 100% branca**. O OCR de uma página em branco retorna **texto vazio / `ocrTextLen=0` / `ocrConfidence=0`**, sem erro (`ocrErr=""`), logo `readPageText` marcava **`ocrUnavailable=true`** / `leitura-falhou` e a folha ia para conferência manual.

### Onde estava o defeito (código)

`artifacts/api-server/src/lib/pdf-raster.ts`, `readImageAsset` retorna, para `DCTDecode`, `{ samples: null, jpeg: Buffer }`.
A saída rápida `dominant.asset.jpeg && placements.length===1 && coverage >= FULL_PAGE_COVERAGE(0.8)` **não dispara** nestes arquivos (nas páginas da DIGEP o caminho cai no compositor; cobertura/quantidade de placements não satisfazem o fast-path, e há o par `/FlateDecode /DCTDecode`).
**`composePage`** só desenhava `placement.asset.samples`; quando `samples == null`, `if (!expanded) continue;` — **o JPEG era silenciosamente descartado**, sobrando canvas branco → `encodePng` de página vazia. **O PDFium (`renderWithPdfium`) só era acionado quando `composePage` retornava `null`; como retornava um PNG válido (porém vazio), não rodava.**

---

## 2. Correção implementada

**Arquivo:** `artifacts/api-server/src/lib/pdf-raster.ts`, função `composePage`.

Se **qualquer** `placement` usável tem imagem **só-JPEG** (`!asset.samples && asset.jpeg`), o compositor em JS puro **não consegue desenhar** → `composePage` retorna `null`. `extractPageRasterDetailed` então cai no **`renderWithPdfium(buffer, pageNumber)`** (`@hyzyla/pdfium`, WASM, embarcado; **sem Poppler/instalação externa**), que **decodifica JPEG** e renderiza a página inteira (`PDFIUM_DPI=180`, RGBA→branco→PNG). Continua sem inventar dados; `formato-imagem-nao-suportado` segue existindo se o PDFium também falhar.

**Resultado medido (mesmo arquivo, mesma página):**
- Antes: `bytes=5785`, página **branca**, `ocrTextLen=0`.
- Depois: `format=png`, **1487×2102 @180dpi**, `bytes=1127635`, `nonwhite=2367285`, **`ocrTextLen≈600–870`**, `ocrErr=""`.

**Teste de regressão adicionado:** `artifacts/api-server/src/lib/pdf-raster.test.ts` — *"não gera página em branco quando a imagem é só JPEG (DCTDecode) e não cobre a página inteira"* (usa fixture **sintética** `folha-digitalizada.jpg` + pdf-lib, `coverage<0.8`, `bytes>50_000`; **não versiona dados reais**).

**O que NÃO foi rebaixado:** `OCR_MIN_CONFIDENCE=60` intacto; `lowConfidence` segue marcando revisão; `needsReview` (`confidence<85`, `!employee`, `!competencyDetected`, `ocrUnavailable`, `lowConfidence`) intacto. Não invento nome/matrícula/competência ilegível.

---

## 3. Evidências de execução

### Unitários / integração / typecheck (depois da correção)
| Comando (pedido) | Equivalente rodado | Resultado |
|---|---|---|
| `pnpm run typecheck` | `pnpm run typecheck` | **APROVADO** (`tsc --build`, `api-server typecheck: Done`; aviso de engine Node24, sem falha) |
| `pnpm --filter @workspace/api-server test` | idem | **APROVADO 98/98** |
| `pnpm --filter @workspace/desktop test` | idem | **APROVADO 20/20** |
| `scripts/desktop/smoke-test-installed.ps1` | — | **NÃO EXECUTADO** (não reconstruí/reinstalado o instalador nesta rodada) |
| `scripts/desktop/validate-installed.mjs` | — | **NÃO EXECUTADO** (não reconstruí/reinstalado o instalador nesta rodada) |

Subconjunto OCR `tsx --test ocr pdf-raster pdf-page-text pdf-text`: **28/28**; com a regressão `pdf-raster` **7/7**; `pdf-raster.test.ts` + `pnpm` api-server **98/98**.

### OCR com os arquivos REAIS (não sintéticos)
Motor `tesseract.js`, `por+eng`. Repro direto da lib `extractPageRasterDetailed` + `recognizeImage`, **todas as páginas**:

| Arquivo | Páginas | Camada de texto | Imagem extraída | OCR não-vazio | Conf. OCR (≈) | Obs. |
|---|---|---|---|---|---|---|
| `4 - …GuardRail.jpg` | 1 | n/a (JPEG) | original | **1/1** | ~49 | `FOLHA DE PONTO INDIVIDUAL DE TRABALHO`, cabeçalho; **ruído pesado no corpo** da digitalização; **não** reproduzo dados |
| `5 - Folhas digitalizadas - Upload 1 - Input.pdf` | **7/7** | não | PDFium PNG 1487×2102 | **7/7** | ~48–58 | `UNIVERSIDADE DO DISTRITO FEDERAL…`, `MATRÍCULA`, `NOME DO SERVIDOR`, `CARGO`, `PADRÃO`, `CARGA HORÁRIA`; grade de dias = ruído |
| `6 - Folhas digitalizadas - Upload 2 - Input.pdf` | **9/9** | não | PDFium PNG 1487×2102 | **9/9** | ~46–55 | idem |
| `7 - …Upload 3 …duplicidade.pdf` | **4/4** | não | PDFium PNG 1487×2102 | **4/4** | ~49–54 | **mesmas páginas de conteúdo repetidas** vs Upload 2 (ver §5) |

**Total digitalizado: 20 páginas dos 3 PDFs + 1 JPG.** Nesta rodada, **20/20 páginas dos 3 PDFs foram processadas e produziram OCR não-vazio**; **não** houve `ocrUnavailable`. (Confiança ~46–58 < `OCR_MIN_CONFIDENCE=60` → **`lowConfidence=true`** → **revisão manual**; isso é comportamento correto, **não** é falha de execução.) Qualidade do OCR **não é perfeita**: acentos/espaços eventualmente trocados, `MATRÍCULA` às vezes `MATRICULA`, ruído na grade de dias; por isso **não-identificados vão para conferência**, sem inventar.

### Pela **interface real** (app construído + portátil + PGlite)
Build `node scripts/portable/package.mjs` → `dist-portable` (com minha correção; OCR offline 2 modelos). `PONTO_DB_MODE=portable`, `PORT=8099`, `/api/healthz` → `{"status":"ok"}`. **`POST /api/batches/preview`** (`multipart`, `files`, `x-demo-session`, lease via `POST /api/lock/heartbeat`, `sessionId` 12+ chars):

- **PDF1 (7 pág.) → HTTP 200** (~71 s): `ocrApplied=true`, `ocrUnavailable=false`, `fileResults pages=7 status=processado`, **nome extraído (7/7)**, **matrícula extraída na maioria**, `needsReview=true`, `reviewCount=7`, `unidentifiedCount=7`, `errors=[]`. **(dados pessoais não reproduzidos)**
- **PDF2+PDF3 juntos (13 pág.) → HTTP 200**: `newCount=13`, `duplicateCount=0`, `unidentifiedCount=13`. **Nenhuma duplicidade sinalizada** (ver §5).

> Nota de escopo real: **app não tem login**, **não tem registro de entrada/saída (ponto)**, **não calcula horas**; é um **importador/revisor de folha de ponto em PDF**. Os testes "registro entrada/saída" e "cálculo de horas" são **NÃO APLICÁVEL**. Não adicionei login/ponto/horas.

---

## 4. Competência — reconhecida quando presente, **não inventada**

`competencyFromContent(text)` procura mês por extenso + ano, `competencia|referencia|periodo|mes|folha` + `MM/AAAA`, ou `MM/AAAA`. **Nas páginas da DIGEP a competência não é impressa em texto OCR-ável** (cabeçalho não tem `COMPETÊNCIA`/`MM/AAAA`; a grade de dias 1–31 é ruído). Resultado real via interface: `competency=""`, `competencyDetected=false`, `competencySource="nao-identificada"`, `unidentifiedCount` = total; sem `fallbackCompetency` usa `fallback`; **não inventa competência**. **Além disso**, `trustedCompetency = extracted.lowConfidence ? null : detectedCompetency` — com `lowConfidence`, competência também é descartada. (Há `fallbackCompetency` no `POST /batches`.)

---

## 5. Duplicidade

- `duplicateInUpload` (mesma `duplicateKey` repetida no mesmo lote) e `alreadyArchived` (`sourceFingerprint`/`personKey|competency` já arquivados) existem.
- **Causa reproduzida:** `const duplicateKey = competency ? `${personKey}|${competency}` : ""`. **Como `competency` vem vazio (§4), `duplicateKey=""` e a duplicidade fica desligada.** PDF3 ("Tratamento de duplicidade") contém páginas repetidas de PDF2, mas `duplicateCount=0`, `duplicateInUpload=0`, `duplicate=false`.
- **Status:** tratamento **parcial**: implementado, mas **não verificável como APROVADO** com estes arquivos porque a competência não é detectada; **arquivamento + reenvio** com `alreadyArchived` **não foi executado ponta-a-ponta** (não arquivei antes de re-preview).
- **PDF3 arquivado corretamente? NÃO EXECUTADO** (não chamei `POST /api/batches`, só `/preview`). PDF1 também só `/preview`.

---

## 6. Funcionalidades — honesto sobre o que foi testado

**Aprovado nesta rodada:** inicialização Tesseract; por/eng; worker; timeout/motor (lógica existente + testes); **rasterização scanned (JPEG/Flate→PDFium)**; **OCR scanned por página**; páginas múltiplas; baixa qualidade→`lowConfidence`→revisão; `ocrUnavailable`+motivo; **`POST /api/batches/preview` real**; integração `readPageText`+reconhecimento; **98 + 20 testes**; **typecheck**; **offline no portátil** (OCR 2 modelos locais, sem internet).

**NÃO reproduzido / NÃO EXECUTADO (não afirmo):** UI por **navegador** ponta-a-ponta (selecionar→enviar→analisar→corrigir→confirmar→consultar); **app desktop Electron** com esta correção (testes unitários 20/20, sem instalar); **Win10/Win11 VM com esta correção** (VM Win10 validada antes com v1.0.3 **sem** esta mudança; estado anterior honesto permanece); **arquivamento/substituição/histórico**; **`scripts/desktop/smoke-test-installed.ps1`** e **`validate-installed.mjs`**; **Excel** (`xlsx` import servidores/calendário) **nesta rodada**; **Geração de PDF**; **Faltantes**; **Despachos/SMTP** (não envio e-mail real); **Auditoria**; **persistência após reboot** com esta mudança; **CCITTFaxDecode/JBIG2/JPX** reais da DIGEP (os 3 PDFs usam `/FlateDecode /DCTDecode`; suporte a `CCITTFaxDecode`/`JBIG2Decode`/`JPXDecode`→PDFium existe no código, mas **não foi provado** com arquivo real); **orientação/rotação** (rotação 0 nestes; `swap` existe).

**Seções de sistema (Dashboard/Servidores/Calendário/Folhas/Faltantes/Despachos/Auditoria/Segurança/offline):** presença por código + **98 testes integração**; **não** executados pela UI nesta rodada; **sem login** (não há); nada a adicionar. **NÃO PUBLICAR dados da DIGEP.**

---

## 7. Testes automatizados adicionados

- `pdf-raster.test.ts` regressão JPEG-só+coverage<0.8. Usa fixture sintética. **Sem dados reais versionados.**

---

## 8. Build / artefatos / v1.0.4

- `artifacts/api-server` `node build.mjs`: **OK**, `dist`, `runtime do OCR copiado (111 arquivos, 18,6 MB)`.
- `node scripts/portable/package.mjs`: **dist-portable (636 arquivos)**, OCR offline por/eng. (`dist`/`dist-portable` **não versionados**.)
- **v1.0.3 NÃO sobrescrita.** Release v1.0.3 prerelease preservada.
- **v1.0.4 NÃO publicada.** Pendências honestas antes de publicar v1.0.4: OCR real ponta-a-ponta por UI em web+desktop+Win10 com esta mudança; arquivamento/duplicidade PDF3 verificados; `smoke-test-installed` + `validate-installed`; `pnpm --filter @workspace/db run generate` + migrações; rebuild installer + verificação SHA256; revalidação **Win10** (última evidência Win10 era v1.0.3 sem esta mudança). (Critério da tarefa: só publicar se todos os testes críticos disponíveis estiverem aprovados; não estão.)

---

## 9. Limitações conhecidas (não resolvidas aqui)

1. **Confiança ~46–58** nas digitalizações DIGEP < `OCR_MIN_CONFIDENCE=60` e `<85` → `lowConfidence`/`needsReview`. Correto, mas **acurácia limitada pela qualidade do scan**; **não** reduzi threshold. (Pré-processamento adicional de imagem não foi implementado nem medido; honesto.)
2. **Competência não impressa** nessas páginas → `competencyDetected=false`; **duplicidade depende de competência** → desligada. **Achado real** para produto/operação (sugestão, não aplicada: detectar competência pela grade/rodapé ou pedir `fallbackCompetency`; relaxar `duplicateKey` por `personKey+sourceFingerprint`). **Não implementado** (mudaria regra de negócio).
3. **Ruído de OCR** na grade de dias e no cabeçalho (CCITT/scan) → campos vão para **conferência manual**.
4. **`pnpm` não vinha no PATH**; instalei global; engine quer **Node 24** (repo `.nvmrc`), rodou em 22/26 com aviso.
5. **Não testado** CCITT/JBIG2/JPX reais, rotação, Win10 com esta correção, UI navegador, SMTP, arquivamento.

---

## 10. Respostas da entrega final

1. **Por que o OCR não funcionava:** motor Tesseract OK; **`composePage` descartava imagem só-JPEG (`samples=null`)** → **PNG em branco** → OCR vazio; **PDFium não era acionado** porque o compositor retornava um PNG válido (porém vazio). (PDFs têm `/FlateDecode /DCTDecode`, JPEG-in-Flate.)
2. **Correção:** `composePage` retorna `null` se houver imagem só-JPEG → `renderWithPdfium` renderiza a página; **sem Poppler**; **sem rebaixar confiança**; **sem inventar dados**. + teste de regressão. `artifacts/api-server/src/lib/pdf-raster.ts`.
3. **Páginas processadas:** **20/20** páginas dos 3 PDFs digitalizados (7+9+4) + repro; pela interface `/api/batches/preview` PDF1 7/7, PDF2+3 13/13 HTTP 200; +1 JPG. *(exato via app: PDF1 7, PDF2 9, PDF3 4, JPG 1.)*
4. **Reconhecimento satisfatório:** OCR **não-vazio 20/20**; **nome extraído** (não reproduzido); **matrícula na maioria**; **competência NÃO** (não impressa); confiança ~46–58 <60 → **revisão manual**; qualidade moderada. **Aprovado para processamento + conferência**, **não** 100% automático.
5. **Dados corretamente identificados:** cabeçalho da folha, `NOME DO SERVIDOR`, `MATRÍCULA` (maioria), `CARGO/PADRÃO/CARGA HORÁRIA`, `CNPJ`, `UA`, `EXERCÍCIO`, `Feriado Nacional`, etc.; **não** reproduzo pessoais; **competência não**; grade de dias não confiável.
6. **3 PDFs arquivados?** **NÃO** (só `/preview`; arquivamento não executado).
7. **Duplicidade?** **Parcial/FALHOU com estes arquivos**: PDF3 repete PDF2 mas `duplicateKey=''` (competência vazia) → `duplicateCount=0`; alreadyArchived não testado. *(Causa real identificada.)*
8. **Testes do sistema que passaram:** **98 + 20 = 118** + typecheck + **28/28** OCR + regressão; **não** afirmo cobertura total de UI.
9. **Versão web funciona?** API real OK (`/healthz`, `/api/batches/preview`, PGlite portátil, **offline OCR**); **UI navegador NÃO executada nesta rodada**; **não afirmo**; **não publico dados**.
10. **Instalador Windows funciona?** v1.0.3 publicado + Win10 anterior (**sem** esta mudança); **com esta correção NÃO reconstruí nem reinstalei installer**; **não afirmo**; `pnpm filter desktop test` 20/20.
11. **VM Windows 10 realmente testada?** Win10 22H2 VM testada **antes com v1.0.3** (evidência honesta no `RELATORIO_VALIDACAO_WINDOWS10.md`); **não** revalidada **com esta mudança de OCR**; **não afirmo** Win10+fix.
12. **Link da nova versão publicada:** **nenhuma. v1.0.4 NÃO publicada; v1.0.3 NÃO sobrescrita.** Release atual permanece **prerelease v1.0.3** `https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto/releases/tag/v1.0.3`. (Correção aplicada no código; commit local; publicação exige os itens §8.)

---

## 11. Alterações no repositório (não-versionadas removidas)

- `artifacts/api-server/src/lib/pdf-raster.ts` — correção raiz.
- `artifacts/api-server/src/lib/pdf-raster.test.ts` — regressão.
- `RELATORIO_TESTES_OCR_COMPLETO.md` — este relatório.
- **Nenhum** arquivo da DIGEP, **nenhum** dado pessoal, **nenhum** `dist*` versionado, **v1.0.3 intacta.**
