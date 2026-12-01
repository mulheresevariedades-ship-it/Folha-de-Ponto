import { useState } from 'react';
import { History, Search } from 'lucide-react';
import { useListAudit } from '@workspace/api-client-react';
import { DataTable, Empty, ErrorState, LoadingTable, Notice, PageHead, Pill } from '@/components/common';
import { isoDate, auditActionLabel } from '@/lib/format';

export function AuditPage() {
  const [search,setSearch]=useState('');
  const query=useListAudit({q:search||undefined});
  const rows=query.data?.items??[];
  return <div className="page">
    <PageHead eyebrow="Rastreabilidade" title="Auditoria" description="Consulte os eventos registrados nas operações de cadastro, folhas, calendário e despachos."/>
    <Notice title="Rastreabilidade">Cada operação de gravação fica registrada aqui. O CPF é apresentado mascarado; a busca pode localizar registros pelo CPF informado.</Notice>
    <div className="toolbar"><p><strong>Eventos registrados</strong> · {rows.length}</p><div className="tools"><Search size={15} color="#8a9991"/><input className="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar nome, matrícula ou CPF" data-testid="search-audit"/></div></div>
    {query.isError?<ErrorState onRetry={()=>void query.refetch()}/>:query.isLoading?<LoadingTable/>:rows.length?<DataTable headers={['Data','Pessoa','Matrícula','CPF','Ação','Status','Competência']}><>{rows.map(row=><tr key={`${row.id}-${row.date}`} data-testid={`audit-row-${row.id}`}><td>{isoDate(row.date)}</td><td>{row.name||'—'}</td><td className="mono">{row.matricula||'—'}</td><td className="mono">{row.cpf||'—'}</td><td title={row.action ?? undefined}>{auditActionLabel(row.action)}</td><td><Pill>{row.status||'Registrado'}</Pill></td><td>{row.competencia||'—'}</td></tr>)}</></DataTable>:<Empty icon={History} title="Nenhuma operação registrada" copy="A trilha de auditoria será preenchida pelas próximas operações realizadas."/>}
  </div>;
}
