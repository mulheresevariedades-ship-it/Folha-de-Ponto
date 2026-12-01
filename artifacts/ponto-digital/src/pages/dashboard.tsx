import { Activity, AlertCircle, ChevronRight, Clock3, FileCheck2 } from 'lucide-react';
import type { Timesheet, Dispatch, AuditEvent } from '@workspace/api-client-react';
import { type Page } from '@/app/navigation';
import { CompetencyControl, Empty, ErrorState, LoadingTable, Notice, PageHead, Pill } from '@/components/common';
import { isoDate } from '@/lib/format';

export function DashboardPage({ metrics, loading, error, competency, setCompetency, sheets, sheetLoading, dispatches, activity, onRetry, navigate }: {
  metrics?: { total: number; recognized: number; review: number; low_confidence: number; archived: number; recognition_rate: number; dispatch_pending: number; dispatch_sent: number; dispatch_error: number };
  loading: boolean; error: boolean; competency: string; setCompetency: (v: string) => void; sheets: Timesheet[]; sheetLoading: boolean; dispatches: Dispatch[]; activity: AuditEvent[]; onRetry: () => void; navigate: (page: Page) => void;
}) {
  const pending = sheets.filter((s) => !['arquivada','rejeitada'].includes(s.status));
  return <div className="page">
    <PageHead eyebrow="Acompanhamento mensal" title="Bom dia, equipe." description="Uma leitura clara do que chegou, do que pede conferência e do que segue para despacho." actions={<CompetencyControl value={competency} onChange={setCompetency}/>}/>
    <Notice>Este ambiente não possui login. Os registros exibidos vêm exclusivamente da API; nenhum dado sintético é apresentado como registro real. Despachos são simulados.</Notice>
    {error ? <ErrorState onRetry={onRetry}/> : <>
      <div className="metric-grid">
        {[['Folhas recebidas',metrics?.total,'na competência'],['Reconhecidas',metrics?.recognized,'inclui folhas arquivadas'],['Em conferência',metrics?.review,'requer atenção da equipe'],['Baixa confiança',metrics?.low_confidence,'revisão manual recomendada']].map(([label,value,foot],i)=><div className="metric" key={String(label)} data-testid={`metric-${i}`}><label>{label}</label><b>{loading ? '—' : value ?? '—'}</b><small>{foot}</small></div>)}
      </div>
      {!loading && metrics && metrics.total === 0 && <div className="notice" role="status" data-testid="dashboard-empty"><AlertCircle/><div><strong>Nenhuma folha encontrada para esta competência.</strong><p>Envie PDFs em Folhas de ponto ou escolha outra competência no seletor acima.</p></div></div>}
      <div className="grid overview-grid">
        <section className="panel"><div className="panel-heading"><div><h2>Ritmo da competência</h2><p>Volume e revisão · {competency}</p></div><span className="panel-number">{metrics?.recognition_rate ?? 0}%</span></div>
          {loading ? <LoadingTable rows={2}/> : <><div className="progress-top"><strong>{metrics?.recognition_rate ?? 0}%</strong><span>taxa de reconhecimento</span></div><div className="progress-bar"><span style={{width:`${metrics?.recognition_rate ?? 0}%`}}/></div><div className="summary-list"><div className="summary-item"><strong>{metrics?.archived ?? 0}</strong><small>Arquivadas</small></div><div className="summary-item"><strong>{metrics?.review ?? 0}</strong><small>Em revisão</small></div><div className="summary-item"><strong>{metrics?.total ?? 0}</strong><small>Total recebido</small></div></div></>}
          <button className="button secondary" data-testid="button-open-sheets" onClick={()=>navigate('folhas')}>Abrir fila de folhas <ChevronRight/></button>
        </section>
        <section className="panel"><div className="panel-heading"><div><h2>Despachos</h2><p>Histórico demonstrativo, sem envio de e-mail</p></div><Pill tone="warning">SIMULADO</Pill></div>
          {loading ? <LoadingTable rows={2}/> : <div className="dispatch-stats"><div className="dispatch-stat"><strong>{metrics?.dispatch_pending ?? 0}</strong><span>Pendentes</span></div><div className="dispatch-stat"><strong>{metrics?.dispatch_sent ?? 0}</strong><span>Simulados</span></div><div className="dispatch-stat"><strong>{metrics?.dispatch_error ?? 0}</strong><span>Com erro</span></div></div>}
          <button className="button secondary" data-testid="button-open-dispatch" onClick={()=>navigate('envios')}>Ver histórico <ChevronRight/></button>
        </section>
        <section className="panel"><div className="panel-heading"><div><h2>Fila de trabalho</h2><p>Folhas ainda não arquivadas</p></div><span className="panel-number">{pending.length}</span></div>
          {sheetLoading ? <LoadingTable rows={3}/> : pending.length ? <div className="activity">{pending.slice(0,5).map((row)=><div className="activity-row" key={row.id}><span className="activity-dot"/><div><strong>{row.name}</strong><small>{row.matricula ?? 'Matrícula não identificada'} · {row.id}</small></div><Pill tone={row.status==='baixa_confianca'?'warning':''}>{row.status_label}</Pill></div>)}</div> : <Empty icon={FileCheck2} title="Fila sem pendências" copy="Nenhuma folha aguarda conferência para esta competência."/>}
        </section>
        <section className="panel"><div className="panel-heading"><div><h2>Atividade recente</h2><p>Eventos registrados pela API</p></div><Activity size={16} color="#789187"/></div>
          {activity.length ? <div className="activity">{activity.slice(0,5).map((item)=><div className="activity-row" key={`${item.id}-${item.date}`}><span className="activity-dot"/><div><strong>{item.action}</strong><small>{item.name} · {item.competencia}</small></div><time>{isoDate(item.date)}</time></div>)}</div> : <Empty icon={Clock3} title="Ainda sem atividade" copy="A trilha aparecerá aqui quando houver eventos registrados."/>}
        </section>
      </div>
    </>}
  </div>;
}

/** Rótulo curto de competência: AAAA-MM -> MM/AAAA. */
