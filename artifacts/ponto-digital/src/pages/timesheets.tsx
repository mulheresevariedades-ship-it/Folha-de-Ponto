import { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { AlertCircle, Archive, Check, FileText, Upload } from 'lucide-react';
import { getGetDashboardQueryKey, getListAuditQueryKey, getListCompetenciesQueryKey, getListDispatchesQueryKey, getListTimesheetsQueryKey, useListEmployees, useListTimesheets, usePreviewBatch, useProcessBatch, useReviewTimesheet } from '@workspace/api-client-react';
import type { Timesheet } from '@workspace/api-client-react';
import { CompetencyControl, DataTable, Empty, ErrorState, LoadingTable, Modal, Notice, PageHead, Pill } from '@/components/common';
import { GeneratedPdfModal, PdfPane, PdfViewerModal, fetchGeneratedPdf } from '@/components/pdf';
import { MONTH_PATTERN, competencyLabel, competencySourceLabel, errorMessage, initials, isoDate, reviewReason, selectedEntrySituation } from '@/lib/format';

export function GenerateTimesheetPanel({ readOnly, notify, competency }: { readOnly: boolean; notify: (s: string) => void; competency: string }) {
  const employeesQuery = useListEmployees();
  const employeesList = employeesQuery.data?.items ?? [];
  const [employeeId, setEmployeeId] = useState('');
  const [month, setMonth] = useState(competency);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [generated, setGenerated] = useState<{ url: string; fileName: string; employee: string; competency: string } | null>(null);
  useEffect(() => setMonth(competency), [competency]);
  useEffect(() => () => { if (generated) URL.revokeObjectURL(generated.url); }, [generated]);
  const generate = async () => {
    if (readOnly) return;
    if (!employeeId) { setError('Selecione um servidor cadastrado para gerar a folha.'); return; }
    if (!MONTH_PATTERN.test(month)) { setError('Informe a competência no formato AAAA-MM (mês entre 01 e 12).'); return; }
    const employee = employeesList.find((item) => String(item.id) === employeeId);
    if (!employee) { setError('Selecione um servidor da lista.'); return; }
    setGenerating(true);
    setError('');
    try {
      const { blob, fileName } = await fetchGeneratedPdf(employee.id, month);
      const url = URL.createObjectURL(blob);
      if (generated) URL.revokeObjectURL(generated.url);
      setGenerated({ url, fileName, employee: employee.name, competency: month });
      notify(`Folha gerada em PDF: ${fileName}.`);
    } catch (err) {
      const message = errorMessage(err);
      setError(message);
      notify(message);
    } finally {
      setGenerating(false);
    }
  };
  return <>
    <section className="panel" style={{ marginBottom: 16 }}>
      <div className="panel-heading"><div><h2>Gerar folha em PDF</h2><p>Gera o PDF da competência com o calendário acadêmico aplicado. O arquivo abre para visualização e pode ser baixado.</p></div><FileText size={17} color="#739282"/></div>
      <div className="tools">
        <label className="field" style={{ minWidth: 240 }}>Servidor
          <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} data-testid="select-generate-employee">
            <option value="">{employeesQuery.isLoading ? 'Carregando servidores…' : 'Selecione um cadastro'}</option>
            {employeesList.map((employee) => <option key={employee.id} value={employee.id}>{employee.name} · {employee.matricula}</option>)}
          </select>
        </label>
        <label className="field" style={{ minWidth: 150 }}>Competência
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} data-testid="input-generate-competency"/>
        </label>
        <button type="button" className="button" disabled={readOnly || generating || !employeeId} onClick={() => void generate()} data-testid="button-generate-timesheet">{generating ? 'Gerando PDF…' : 'Gerar PDF'}</button>
      </div>
      {employeesQuery.isError && <p className="footer-note">Não foi possível carregar os servidores. <button type="button" className="text-action" onClick={() => void employeesQuery.refetch()}>Tentar novamente</button></p>}
      {employeesQuery.isSuccess && employeesList.length === 0 && <p className="footer-note">Nenhum servidor cadastrado. Cadastre um servidor em <Link href="/servidores">Servidores</Link> para gerar a folha.</p>}
      {error && <p className="footer-note" role="alert" data-testid="generate-error">{error}</p>}
    </section>
    {generated && <GeneratedPdfModal url={generated.url} fileName={generated.fileName} employee={generated.employee} competency={generated.competency} onClose={() => { URL.revokeObjectURL(generated.url); setGenerated(null); }}/>}
  </>;
}

export function TimesheetsPage({ competency, setCompetency, readOnly, notify, invalidate }: { competency: string; setCompetency: (v: string) => void; readOnly: boolean; notify: (s:string)=>void; invalidate: (...keys: readonly (readonly unknown[])[])=>Promise<void> }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('todos');
  const limit = 20;
  const [files, setFiles] = useState<File[]>([]);
  const [preview, setPreview] = useState<Awaited<ReturnType<ReturnType<typeof usePreviewBatch>['mutateAsync']>> | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<ReturnType<typeof useProcessBatch>['mutateAsync']>> | null>(null);
  const [selected, setSelected] = useState<Timesheet | null>(null);
  const [reviewName, setReviewName] = useState('');
  const [reviewMatricula, setReviewMatricula] = useState('');
  const [reviewCompetency, setReviewCompetency] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [pdfSheet, setPdfSheet] = useState<{ id: string; title: string; fileName?: string | null } | null>(null);
  const [downloadingId, setDownloadingId] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const query = useListTimesheets({ competency, q: search || undefined, status: status === 'todos' ? undefined : status, limit, offset: page * limit });
  const previewBatch = usePreviewBatch();
  const processBatch = useProcessBatch();
  const review = useReviewTimesheet();
  const rows = query.data?.items ?? [];
  const previewErrors = preview && 'errors' in preview && Array.isArray(preview.errors)
    ? preview.errors as Array<{ sourceFilename: string; message: string }>
    : [];
  const openReview = (sheet: Timesheet) => {
    setSelected(sheet);
    setReviewName(sheet.name);
    setReviewMatricula(sheet.matricula ?? '');
    setReviewCompetency(sheet.competencia);
    setReviewNote(sheet.note ?? '');
    setReviewError('');
  };
  const closeReview = () => { setSelected(null); setReviewError(''); };
  const chooseFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files ?? []);
    if (selectedFiles.some((file) => file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf'))) {
      notify('Somente arquivos PDF são aceitos para folhas de ponto.'); e.target.value = ''; return;
    }
    setFiles(selectedFiles); setPreview(null); setResult(null);
  };
  const doPreview = async () => {
    if (readOnly) return;
    if (!files.length) { notify('Selecione ao menos um arquivo PDF.'); return; }
    try {
      setResult(null);
      const outcome = await previewBatch.mutateAsync({ data: { files, fallbackCompetency: competency } });
      setPreview(outcome);
    } catch (e) { notify(errorMessage(e)); }
  };
  const doProcess = async () => {
    if (readOnly || !files.length) return;
    const commit = (replaceDuplicates = false, confirmFallback = false) => processBatch.mutateAsync({
      data: {
        files,
        fallbackCompetency: competency,
        ...(replaceDuplicates ? { replaceDuplicates: true } : {}),
        ...(confirmFallback ? { confirmFallback: true } : {}),
      },
    });
    try {
      let outcome;
      try {
        outcome = await commit();
      } catch (error) {
        const failure = typeof error === 'object' && error !== null
          ? (error as { status?: number; data?: { requiresFallbackConfirmation?: boolean; unidentifiedCount?: number } | null })
          : {};
        if (failure.status === 409 && window.confirm('Há folhas repetidas para a mesma pessoa e competência. Substituir as anteriores e guardá-las como OLD?')) {
          outcome = await commit(true);
        } else if (failure.status === 422 && failure.data?.requiresFallbackConfirmation
          && window.confirm(`${failure.data.unidentifiedCount ?? 0} página(s) sem competência identificada no PDF. Arquivar usando a competência de referência ${competency}?`)) {
          // Confirmação explícita do operador para arquivar sem competência identificada.
          outcome = await commit(false, true);
        } else {
          throw error;
        }
      }
      // Se o lote pertence a outro mês, acompanha o mês predominante para que o
      // operador veja imediatamente as folhas recém-arquivadas.
      const tally = new Map<string, number>();
      for (const entry of outcome.entries) tally.set(entry.competency, (tally.get(entry.competency) ?? 0) + 1);
      const detected = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (detected && detected !== competency) setCompetency(detected);
      setResult(outcome);
      setPreview(null);
      setFiles([]);
      if (inputRef.current) inputRef.current.value = '';
      await invalidate(getListTimesheetsQueryKey(), getGetDashboardQueryKey(), getListCompetenciesQueryKey(), getListAuditQueryKey(), getListDispatchesQueryKey());
      notify(`Lote processado: ${outcome.created} novos, ${outcome.updated} atualizados e ${outcome.skipped} ignorados.${outcome.duplicatesInBatch ? ` ${outcome.duplicatesInBatch} repetida(s) dentro do lote.` : ''}${detected && detected !== competency ? ` Competência alterada para ${competencyLabel(detected)}.` : ''}`);
    } catch (e) { notify(errorMessage(e)); }
  };
  const reviewAction = async (action: 'confirm'|'pending'|'reject') => {
    if (!selected || readOnly) return;
    const competencyValue = reviewCompetency.trim();
    if (!MONTH_PATTERN.test(competencyValue)) { setReviewError('Informe a competência no formato AAAA-MM (mês entre 01 e 12).'); return; }
    if (!reviewName.trim()) { setReviewError('O nome do servidor não pode ficar vazio.'); return; }
    setReviewError('');
    try {
      await review.mutateAsync({ id: selected.id, data: { action, name: reviewName.trim(), matricula: reviewMatricula.trim(), competency: competencyValue, note: reviewNote.trim() || undefined } });
      await invalidate(getListTimesheetsQueryKey(), getGetDashboardQueryKey(), getListCompetenciesQueryKey(), getListAuditQueryKey());
      if (competencyValue !== competency) setCompetency(competencyValue);
      notify(action === 'confirm'
        ? `Documento confirmado e arquivado${reviewName.trim() !== selected.name || competencyValue !== selected.competencia ? ' com os dados corrigidos' : ''}.`
        : action === 'pending' ? 'Correção salva; a folha continua em revisão.' : 'Folha rejeitada.');
      closeReview();
    } catch (e) {
      const message = errorMessage(e);
      setReviewError(message);
      notify(message);
    }
  };
  const downloadPdf = async (row: Timesheet) => {
    if (!row.file_url) { notify('Não foi possível localizar o PDF deste registro.'); return; }
    setDownloadingId(row.id);
    try {
      const response = await fetch(`/api/timesheets/${encodeURIComponent(row.id)}/file?download=1`);
      if (!response.ok) throw new Error(response.status === 404 ? 'Não foi possível localizar o PDF deste registro.' : 'Não foi possível baixar o PDF desta folha.');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = row.file_name || `folha-${row.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      notify(`Download iniciado: ${row.file_name || `folha-${row.id}.pdf`}.`);
    } catch (e) {
      notify(errorMessage(e));
    } finally {
      setDownloadingId('');
    }
  };
  return <div className="page">
    <PageHead eyebrow="Recepção · OCR · arquivo" title="Folhas de ponto" description="Receba PDFs, confira o reconhecimento e consulte o arquivo por competência. A fila mostra as folhas já recebidas." actions={<CompetencyControl value={competency} onChange={setCompetency}/>}/>
    <Notice title="Recebimento de folhas">Somente arquivos PDF. A leitura automática (pelo texto do PDF ou por OCR) é uma sugestão: confira cada folha antes de arquivar.</Notice>
    <GenerateTimesheetPanel readOnly={readOnly} notify={notify} competency={competency}/>
    <section className="panel" style={{marginBottom:16}}>
      <div className="panel-heading"><div><h2>Entrada de lote</h2><p>Pré-visualize o reconhecimento antes de gravar as folhas.</p></div><Pill>PDF somente</Pill></div>
      <input ref={inputRef} type="file" accept="application/pdf,.pdf" multiple hidden data-testid="input-timesheet-pdf" onChange={chooseFiles}/>
      <div className="upload-zone"><Upload/><strong>Selecionar PDFs para conferência</strong><p>Arquivos PDF, um ou vários · competência de referência {competencyLabel(competency)}</p><div className="head-actions" style={{justifyContent:'center'}}><button type="button" className="button secondary" disabled={readOnly} onClick={()=>inputRef.current?.click()} data-testid="button-select-pdf">Escolher PDFs</button><button type="button" className="button" disabled={readOnly || !files.length || previewBatch.isPending} onClick={()=>void doPreview()} data-testid="button-preview-batch">{previewBatch.isPending?'Analisando…':'Analisar lote'}</button></div>{files.length>0&&<div className="selected-file" data-testid="selected-pdf-files">{files.map(f=>f.name).join(' · ')} ({files.length})</div>}</div>
      {preview&&<div style={{marginTop:16}} data-testid="batch-preview"><div className="panel-heading"><div><h2>Prévia de reconhecimento</h2><p>{preview.entries.length} página(s) analisada(s) · {preview.reviewCount} requer(em) revisão · {preview.duplicateCount} duplicada(s)</p></div><div className="head-actions"><Pill>{preview.newCount} novas</Pill><Pill tone="warning">{preview.duplicateCount} duplicadas</Pill>{preview.unidentifiedCount>0&&<Pill tone="error">{preview.unidentifiedCount} sem competência identificada</Pill>}</div></div>
        {preview.unidentifiedCount>0&&<div className="notice" role="alert" data-testid="notice-unidentified-competency"><AlertCircle/><div><strong>Competência não identificada</strong><p>{preview.unidentifiedCount} página(s) não trazem a competência no PDF. Confirme o uso da competência de referência {competencyLabel(competency)} para arquivar.</p></div></div>}
        {previewErrors.length>0&&<div className="notice" role="alert"><AlertCircle/><div><strong>Arquivos não processados</strong>{previewErrors.map((error)=><p key={error.sourceFilename}>{error.sourceFilename}: {error.message}</p>)}</div></div>}
        {(preview.fileResults ?? []).length>0&&<DataTable headers={['Arquivo','Páginas','Leitura','Detalhe']}><>{(preview.fileResults ?? []).map((file)=><tr key={file.sourceFilename}><td>{file.sourceFilename}</td><td>{file.pages}</td><td><Pill tone={file.status==='erro'?'error':'success'}>{file.status==='erro'?'Erro de leitura':'Processado'}</Pill></td><td>{file.message||'—'}</td></tr>)}</></DataTable>}
        {preview.entries.length>0
          ? <DataTable headers={['Arquivo / página','Servidor reconhecido','Matrícula','Competência','Confiança','Origem','Situação']}><>{preview.entries.map((entry,i)=><tr key={`${entry.sourceFilename}-${entry.pageNumber}-${i}`} data-testid={`preview-entry-${i}`}><td>{entry.sourceFilename} · p. {entry.pageNumber}</td><td>{entry.name}</td><td className="mono">{entry.matricula??'—'}</td><td>{competencyLabel(entry.competency)}{!entry.competencyDetected&&<small className="footer-note"> · referência</small>}</td><td>{entry.confidence}%</td><td>{competencySourceLabel[entry.competencySource]??entry.competencySource}{entry.ocrApplied&&<small className="footer-note"> · OCR</small>}{entry.ocrUnavailable&&<small className="footer-note"> · OCR indisponível</small>}</td><td><Pill tone={entry.duplicate||entry.duplicateInUpload||entry.needsReview?'warning':'success'}>{selectedEntrySituation(entry)}</Pill>{entry.duplicateReason&&<small className="footer-note"> {entry.duplicateReason}</small>}</td></tr>)}</></DataTable>
          : <Empty icon={FileText} title="Nenhuma página pôde ser lida" copy="Os arquivos selecionados não produziram texto reconhecível. Confira se os PDFs estão íntegros ou se são digitalizações que dependem de OCR."/>}
        <div className="modal-actions"><button type="button" className="button secondary" onClick={()=>{setPreview(null);setFiles([]);if(inputRef.current)inputRef.current.value='';}}>Cancelar</button><button type="button" className="button" disabled={readOnly||processBatch.isPending||!preview.entries.length} onClick={()=>void doProcess()} data-testid="button-confirm-batch">{processBatch.isPending?'Arquivando…':'Confirmar e arquivar lote'}</button></div>
      </div>}
      {result&&<section className="panel" style={{marginTop:16}} data-testid="batch-result">
        <div className="panel-heading"><div><h2>Resultado do processamento</h2><p>{result.created} novo(s) · {result.updated} atualizado(s) · {result.skipped} ignorado(s) · {result.duplicatesInBatch} repetido(s) dentro do lote</p></div><div className="head-actions"><button type="button" className="button secondary" onClick={()=>{setStatus('revisao');setResult(null);}} data-testid="button-result-review">Ver folhas para revisão</button><button type="button" className="button ghost" onClick={()=>setResult(null)}>Fechar resumo</button></div></div>
        {(result.fileResults ?? []).length>0&&<DataTable headers={['Arquivo','Páginas','Resultado','Detalhe']}><>{(result.fileResults ?? []).map((file)=><tr key={`file-${file.sourceFilename}`}><td>{file.sourceFilename}</td><td>{file.pages}</td><td><Pill tone={file.status==='erro'?'error':'success'}>{file.status==='erro'?'Com erro':'Processado'}</Pill></td><td>{file.message||'—'}</td></tr>)}</></DataTable>}
        {result.entries.length>0&&<DataTable headers={['Arquivo / página','Servidor','Competência','Situação']}><>{result.entries.map((entry,i)=><tr key={`result-${entry.sourceFilename}-${entry.pageNumber}-${i}`}><td>{entry.sourceFilename} · p. {entry.pageNumber}</td><td>{entry.name}</td><td>{competencyLabel(entry.competency)}</td><td><Pill tone={entry.duplicate||entry.duplicateInUpload?'warning':entry.needsReview?'warning':'success'}>{selectedEntrySituation(entry)}</Pill></td></tr>)}</></DataTable>}
        {(result.skippedDetails ?? []).length>0&&<div style={{marginTop:10}}><p className="footer-note"><strong>Itens ignorados</strong></p><DataTable headers={['Arquivo / página','Servidor','Competência','Motivo']}><>{(result.skippedDetails ?? []).map((item,index)=><tr key={`skip-${item.sourceFilename}-${item.pageNumber}-${index}`}><td>{item.sourceFilename} · p. {item.pageNumber}</td><td>{item.name}</td><td>{competencyLabel(item.competency)}</td><td>{item.reason}</td></tr>)}</></DataTable></div>}
        {result.errors.length>0&&<div className="notice" role="alert" style={{marginTop:10}}><AlertCircle/><div><strong>Erros no processamento</strong>{result.errors.map((error)=><p key={error.sourceFilename}>{error.sourceFilename}: {error.message}</p>)}</div></div>}
      </section>}
    </section>
    <div className="toolbar"><p><strong>Arquivo e revisão</strong> · {rows.length} folha(s) nesta consulta · {competencyLabel(competency)}</p><div className="tools"><label className="field"><span className="sr-only">Buscar folhas</span><input className="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar nome, matrícula, CPF ou ID" data-testid="search-timesheets"/></label><select className="field-control" value={status} onChange={e=>setStatus(e.target.value)} data-testid="filter-timesheet-status"><option value="todos">Todos os status</option><option value="revisao">Revisão necessária</option><option value="pendente">Pendente</option><option value="baixa_confianca">Baixa confiança</option><option value="reconhecida">Reconhecida</option><option value="arquivada">Arquivada</option><option value="rejeitada">Rejeitada</option></select>{(search||status!=='todos')&&<button type="button" className="button ghost" onClick={()=>{setSearch('');setStatus('todos');}} data-testid="button-clear-timesheet-filters">Limpar filtros</button>}</div></div>
    {query.isError?<ErrorState onRetry={()=>void query.refetch()}/>:query.isLoading?<LoadingTable/>:rows.length?<DataTable headers={['Folha','Servidor reconhecido','Matrícula','Confiança OCR','Status','Conferida em','Ações']}><>{rows.map(row=><tr key={row.id} data-testid={`timesheet-row-${row.id}`}><td className="mono">{row.id}<br/><span style={{fontFamily:'var(--font-sans)',color:'#899690'}}>{competencyLabel(row.competencia)}<br/>{row.file_name ?? ''}</span></td><td><div className="person"><span className="person-mark">{initials(row.name)}</span>{row.name}</div></td><td className="mono">{row.matricula??'—'}</td><td>{row.confidence}%</td><td><Pill tone={row.status==='arquivada'||row.status==='reconhecida'?'success':row.status==='rejeitada'?'error':'warning'}>{row.status_label}</Pill></td><td>{isoDate(row.reviewed_at)}</td><td><div className="row-actions"><button type="button" className="text-action" onClick={()=>setPdfSheet({id:row.id,title:row.name,fileName:row.file_name})} disabled={!row.file_url} data-testid={`button-pdf-${row.id}`}>Visualizar</button><button type="button" className="text-action" onClick={()=>void downloadPdf(row)} disabled={!row.file_url||downloadingId===row.id} data-testid={`button-download-${row.id}`}>{downloadingId===row.id?'Baixando…':'Baixar'}</button><button type="button" className="text-action" onClick={()=>openReview(row)} data-testid={`button-review-${row.id}`}>Revisar</button></div></td></tr>)}</></DataTable>:<Empty icon={Archive} title="Nenhuma folha encontrada para esta competência." copy={`Não há folhas para ${competencyLabel(competency)} com os filtros atuais. Envie PDFs para análise ou escolha outra competência.`}/>}
    {pdfSheet&&<PdfViewerModal id={pdfSheet.id} title={pdfSheet.title} fileName={pdfSheet.fileName} onClose={()=>setPdfSheet(null)}/>}
    {selected&&<Modal title="Revisar documento" intro={`${selected.id} · ${competencyLabel(selected.competencia)} · confiança ${selected.confidence}%`} wide onClose={closeReview}>
      <div className="review-layout">
        <PdfPane id={selected.id} title={selected.name} fileName={selected.file_name}/>
        <form onSubmit={(e)=>{e.preventDefault();void reviewAction('confirm');}}>
          <p className="footer-note" data-testid="review-detection"><strong>Origem da competência:</strong> {competencySourceLabel[selected.competency_source ?? ''] ?? 'não registrada'} · <strong>Confiança:</strong> {selected.confidence}%</p>
          <p className="footer-note" data-testid="review-reason"><strong>Motivo da revisão:</strong> {reviewReason(selected)}</p>
          <div className="form-grid" style={{marginTop:12}}>
            <label className="field span-2">Nome reconhecido<input value={reviewName} onChange={e=>setReviewName(e.target.value)} data-testid="input-review-name"/></label>
            <label className="field">Matrícula<input value={reviewMatricula} onChange={e=>setReviewMatricula(e.target.value)} data-testid="input-review-matricula"/></label>
            <label className="field">Competência<input type="month" value={reviewCompetency} onChange={e=>setReviewCompetency(e.target.value)} data-testid="input-review-competency"/></label>
            <label className="field span-2">Observação<textarea value={reviewNote} onChange={e=>setReviewNote(e.target.value)} placeholder="Anotações da conferência" data-testid="input-review-note"/></label>
          </div>
          <p className="footer-note">Ao confirmar, o arquivo é renomeado para o padrão oficial ({`Nome_do_servidor-AAAA-MM.pdf`}) e movido para a pasta da competência corrigida.</p>
          {reviewError&&<p className="footer-note" role="alert" data-testid="review-error">{reviewError}</p>}
          <div className="modal-actions"><button type="button" className="button danger" disabled={readOnly||review.isPending} onClick={()=>void reviewAction('reject')}>Rejeitar</button><button type="button" className="button secondary" disabled={readOnly||review.isPending} onClick={()=>void reviewAction('pending')} data-testid="button-save-review">{review.isPending?'Salvando…':'Salvar correção'}</button><button type="submit" className="button" disabled={readOnly||review.isPending} data-testid="button-confirm-review"><Check size={14}/> {review.isPending?'Confirmando…':'Confirmar documento'}</button></div>
        </form>
      </div>
    </Modal>}
  </div>;
}
