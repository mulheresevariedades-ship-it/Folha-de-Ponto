import { useState } from 'react';
import { Send } from 'lucide-react';
import { getGetDashboardQueryKey, getListAuditQueryKey, getListDispatchesQueryKey, useListDispatches, useResendDispatch, useSendDispatch, useSendDispatchBatch } from '@workspace/api-client-react';
import type { Dispatch } from '@workspace/api-client-react';
import { DataTable, Empty, ErrorState, LoadingTable, Notice, PageHead, Pill } from '@/components/common';
import { errorMessage, initials, isoDate } from '@/lib/format';

export function DispatchPage({ readOnly, notify, invalidate }: {readOnly:boolean;notify:(s:string)=>void;invalidate:(...keys:readonly (readonly unknown[])[])=>Promise<void>}) {
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState('todos');
  const [selected,setSelected]=useState<number[]>([]);
  const [from,setFrom]=useState('');
  const [to,setTo]=useState('');
  const [sendingId,setSendingId]=useState<number|null>(null);
  const [batchMode,setBatchMode]=useState<'selected'|'pending'|'errors'|'all'|null>(null);
  const query=useListDispatches({q:search||undefined,status:status==='todos'?undefined:status,from:from||undefined,to:to||undefined});
  const send=useSendDispatch();
  const resend=useResendDispatch();
  const sendBatch=useSendDispatchBatch();
  const rows=query.data??[];
  const pendingCount=rows.filter(row=>row.status==='pendente').length;
  const errorCount=rows.filter(row=>row.status==='erro').length;
  const openCount=rows.filter(row=>row.status!=='enviado').length;
  const selectable=rows.filter(row=>row.status!=='enviado');
  // Invalida o prefixo do dashboard: a página usa a competência selecionada,
  // não o mês corrente (o histórico pode ser de 2027, por exemplo).
  const refresh=()=>invalidate(getListDispatchesQueryKey(),getGetDashboardQueryKey(),getListAuditQueryKey());
  const sendOne=async(row:Dispatch)=>{
    if(readOnly||sendingId!==null)return;
    setSendingId(row.id);
    try{
      const result=row.status==='erro'?await resend.mutateAsync({id:row.id}):await send.mutateAsync({id:row.id});
      await refresh();
      notify(result.delivery_mode==='simulado'?'Despacho simulado com sucesso. Nenhum e-mail foi enviado.':'Despacho processado.');
    }catch(error){notify(errorMessage(error));}
    finally{setSendingId(null);}
  };
  const sendGroup=async(mode:'selected'|'pending'|'errors'|'all')=>{
    if(readOnly||batchMode!==null)return;
    if(mode==='selected'&&!selected.length){notify('Selecione ao menos um despacho.');return;}
    const message=mode==='selected'?`Enviar ${selected.length} despacho(s) selecionado(s)?`:mode==='errors'?'Tentar novamente todos os despachos com erro?':mode==='pending'?'Enviar todos os despachos pendentes?':'Enviar todos os despachos pendentes ou com erro?';
    if(!window.confirm(`${message} O envio será real quando o SMTP estiver configurado e validado.`))return;
    setBatchMode(mode);
    try{
      const result=await sendBatch.mutateAsync({data:{mode,...(mode==='selected'?{ids:selected}:{})}});
      await refresh();
      setSelected([]);
      const errors=result.results.filter(item=>item.status==='erro').length;
      notify(errors?`${result.processed} despacho(s) processado(s), ${errors} com erro. Veja o histórico.`:`${result.processed} despacho(s) processado(s). Verifique o histórico para detalhes.`);
    }catch(error){notify(errorMessage(error));}
    finally{setBatchMode(null);}
  };
  const toggle=(id:number)=>setSelected(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id]);
  return <div className="page">
    <PageHead eyebrow="Comunicação · histórico" title="Despachos" description="Acompanhe tentativas por servidor, pesquise o histórico e envie individualmente ou em lote." actions={<Pill tone="warning">SMTP CONFIGURÁVEL</Pill>}/>
    <Notice title="Envio por e-mail">O envio será real somente quando o SMTP estiver configurado e validado. Sem SMTP, o registro permanece com erro e nenhuma mensagem é enviada.</Notice>
    <section className="panel" style={{marginBottom:15}}><div className="panel-heading"><div><h2>Ações em lote</h2><p>Escolha os registros conforme o status ou trabalhe com a seleção.</p></div><Send size={17} color="#739282"/></div><div className="tools"><button type="button" className="button secondary" disabled={readOnly||batchMode!==null||!selected.length} onClick={()=>void sendGroup('selected')} data-testid="button-send-selected">{batchMode==='selected'?'Enviando…':`Enviar selecionados (${selected.length})`}</button><button type="button" className="button secondary" disabled={readOnly||batchMode!==null||!pendingCount} onClick={()=>void sendGroup('pending')} data-testid="button-send-pending">{batchMode==='pending'?'Enviando…':'Enviar pendentes'}</button><button type="button" className="button secondary" disabled={readOnly||batchMode!==null||!errorCount} onClick={()=>void sendGroup('errors')} data-testid="button-retry-errors">{batchMode==='errors'?'Tentando…':'Repetir com erro'}</button><button type="button" className="button" disabled={readOnly||batchMode!==null||!openCount} onClick={()=>void sendGroup('all')} data-testid="button-send-all">{batchMode==='all'?'Enviando…':'Enviar pendentes e erros'}</button></div></section>
    <div className="toolbar"><p><strong>Histórico de despachos</strong> · {rows.length} registro(s)</p><div className="tools"><input className="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nome, matrícula ou CPF" aria-label="Buscar despachos" data-testid="search-dispatches"/><select className="field-control" value={status} onChange={e=>setStatus(e.target.value)} aria-label="Filtrar por status" data-testid="filter-dispatch-status"><option value="todos">Todos os status</option><option value="pendente">Pendente</option><option value="enviado">Simulado</option><option value="erro">Com erro</option></select><label className="field" style={{minWidth:140}}>De<input type="date" value={from} onChange={e=>setFrom(e.target.value)} data-testid="filter-dispatch-from"/></label><label className="field" style={{minWidth:140}}>Até<input type="date" value={to} onChange={e=>setTo(e.target.value)} data-testid="filter-dispatch-to"/></label>{(search||status!=='todos'||from||to)&&<button type="button" className="button ghost" onClick={()=>{setSearch('');setStatus('todos');setFrom('');setTo('');}} data-testid="button-clear-dispatch-filters">Limpar filtros</button>}</div></div>
    {query.isError?<ErrorState onRetry={()=>void query.refetch()}/>:query.isLoading?<LoadingTable/>:rows.length?<DataTable headers={['','Servidor','Matrícula','E-mail','Arquivo','Status','Última tentativa','Ações']}><>{rows.map(row=><tr key={row.id} data-testid={`dispatch-row-${row.id}`}><td><input type="checkbox" aria-label={`Selecionar despacho ${row.employee_name}`} checked={selected.includes(row.id)} disabled={readOnly||row.status==='enviado'} onChange={()=>toggle(row.id)} data-testid={`checkbox-dispatch-${row.id}`}/></td><td><div className="person"><span className="person-mark">{initials(row.employee_name)}</span>{row.employee_name}<small>{row.employee_cpf}</small></div></td><td className="mono">{row.employee_matricula}</td><td>{row.employee_email||'—'}</td><td className="mono">{row.file_name||'—'}</td><td><Pill tone={row.status==='enviado'?'success':row.status==='erro'?'error':'warning'}>{row.status==='enviado'?(row.delivery_mode==='real'?'Enviado':'Simulado'):row.status==='erro'?'Erro':'Pendente'}</Pill>{row.error_message&&<small className="footer-note">{row.error_message}</small>}</td><td>{isoDate(row.sent_at??row.authorized_at??row.created_at)}</td><td><button type="button" className="text-action" disabled={readOnly||row.status==='enviado'||sendingId!==null||batchMode!==null} onClick={()=>void sendOne(row)} data-testid={`button-send-dispatch-${row.id}`}>{sendingId===row.id?'Enviando…':row.status==='erro'?'Tentar novamente':'Enviar'}</button></td></tr>)}</></DataTable>:<Empty icon={Send} title="Nenhum despacho encontrado" copy="Ajuste a busca, o status ou o período. Folhas conferidas que acumulam cargo aparecem aqui para envio."/>}
    {rows.length>0&&<div className="tools" style={{justifyContent:'flex-end',marginTop:10}}><button type="button" className="button ghost" disabled={!selectable.length||selected.length===selectable.length} onClick={()=>setSelected(selectable.map(row=>row.id))} data-testid="button-select-all-dispatches">Selecionar disponíveis</button><button type="button" className="button ghost" disabled={!selected.length} onClick={()=>setSelected([])} data-testid="button-clear-dispatch-selection">Limpar seleção</button></div>}
  </div>;
}
