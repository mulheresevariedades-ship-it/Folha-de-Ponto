import { useState } from 'react';
import { FileX2, Search } from 'lucide-react';
import { useListMissingTimesheets } from '@workspace/api-client-react';
import { CompetencyControl, DataTable, Empty, ErrorState, LoadingTable, PageHead, Pill } from '@/components/common';
import { initials } from '@/lib/format';

export function MissingTimesheetsPage({ competency, setCompetency, notify }: { competency: string; setCompetency: (v: string) => void; notify: (s: string) => void }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const limit = 20;
  const query = useListMissingTimesheets({ competency, q: search || undefined, limit, offset: page * limit } as any);
  const rows = (query.data as any)?.items ?? query.data ?? [];
  const total = (query.data as any)?.total ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return <div className="page">
    <PageHead eyebrow="Folhas faltantes" title="Folhas faltantes" description="Servidores ativos sem folha para a competência selecionada."/>
    <div className="toolbar">
      <p><strong>Total</strong> — {total} servidor(es) sem folha</p>
      <div className="tools">
        <CompetencyControl value={competency} onChange={(v) => { setCompetency(v); setPage(0); }} />
        <Search size={15} color="#8a9991"/>
        <input className="search" placeholder="Nome, matrícula ou CPF" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} data-testid="search-missing"/>
      </div>
    </div>
    {query.isError ? <ErrorState onRetry={() => void query.refetch()} /> : query.isLoading ? <LoadingTable/> : (rows.length ? (
      <>
        <DataTable headers={['Servidor', 'Matrícula', 'CPF', 'E-mail', 'Status']}><>{rows.map((row: any) => <tr key={row.id ?? row.employee_id}><td><div className="person"><span className="person-mark">{initials(row.employee_name ?? row.name ?? '')}</span>{row.employee_name ?? row.name}</div></td><td className="mono">{row.employee_matricula ?? row.matricula}</td><td>{row.employee_cpf_masked ?? row.cpf ?? '—'}</td><td>{row.employee_email ?? row.email ?? '—'}</td><td><Pill tone="warning">Faltante</Pill></td></tr>)}</></DataTable>
        <div className="toolbar" style={{ marginTop: 12 }}>
          <p>Página {page + 1} de {totalPages} — {total} registro(s)</p>
          <div className="tools">
            <button className="button secondary" disabled={page <= 0} onClick={() => setPage(p => Math.max(0, p - 1))} data-testid="button-missing-prev">Anterior</button>
            <button className="button secondary" disabled={page + 1 >= totalPages} onClick={() => setPage(p => p + 1)} data-testid="button-missing-next">Próxima</button>
          </div>
        </div>
      </>
    ) : <Empty icon={FileX2} title="Nenhuma folha faltante" copy="Todos os servidores ativos possuem folha para a competência selecionada."/>)}
  </div>;
}
