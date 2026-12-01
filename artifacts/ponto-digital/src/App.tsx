import { useEffect, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'wouter';
import { AlertCircle, LockKeyhole, Menu } from 'lucide-react';
import { getGetLockStateQueryKey, useGetDashboard, useGetLockState, useHeartbeatLock, useListAudit, useListCompetencies, useListDispatches, useListTimesheets, useReleaseLock } from '@workspace/api-client-react';
import { type Page, navigation, paths, titles } from '@/app/navigation';
import { LOCK_EXPIRED_MESSAGE, LOCK_HELD_MESSAGE, monthNow } from '@/lib/format';
import { AuditPage } from '@/pages/audit';
import { CalendarPage } from '@/pages/calendar';
import { DashboardPage } from '@/pages/dashboard';
import { DispatchPage } from '@/pages/dispatches';
import { EmployeesPage } from '@/pages/employees';
import { MissingTimesheetsPage } from '@/pages/missing';
import { SettingsPage } from '@/pages/settings';
import { TimesheetsPage } from '@/pages/timesheets';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15000, retry: 1 } } });

function AppFrame() {
  const [location, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [competency, setCompetencyState] = useState(monthNow());
  // Ao abrir, o mês atual costuma estar vazio (as folhas chegam depois):
  // mostra a competência mais recente que já tem folhas, uma única vez e só
  // enquanto a pessoa não tiver escolhido outro mês.
  const competencyTouched = useRef(false);
  const setCompetency = (value: string) => { competencyTouched.current = true; setCompetencyState(value); };
  const competencyList = useListCompetencies();
  useEffect(() => {
    if (competencyTouched.current || !competencyList.data) return;
    competencyTouched.current = true;
    const withSheets = competencyList.data.filter((item) => item.count > 0).map((item) => item.competency).sort();
    if (withSheets.length && !withSheets.includes(competency)) setCompetencyState(withSheets[withSheets.length - 1]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competencyList.data]);
  const [sessionId] = useState(() => {
    // sessionStorage: cada aba é uma sessão própria, então duas abas do mesmo
    // navegador não gravam ao mesmo tempo sob a mesma trava.
    const existing = sessionStorage.getItem('digep-session-id');
    if (existing) return existing;
    const id = `digep-${crypto.randomUUID()}`;
    sessionStorage.setItem('digep-session-id', id);
    return id;
  });
  const lockParams = { sessionId };
  const lockKey = getGetLockStateQueryKey(lockParams);
  const lockQuery = useGetLockState(lockParams, { query: { queryKey: lockKey, refetchInterval: 12000 } });
  const heartbeat = useHeartbeatLock();
  const release = useReleaseLock();
  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3800);
    // Erro 423 da trava: reconsulta o estado para refletir o bloqueio/liberação no banner.
    if (message === LOCK_HELD_MESSAGE || message === LOCK_EXPIRED_MESSAGE) {
      void queryClient.invalidateQueries({ queryKey: lockKey });
    }
  };
  const currentPage = (Object.entries(paths).find(([, path]) => path === location)?.[0] ?? 'inicio') as Page;
  const lock = lockQuery.data;
  const lockPending = lockQuery.isLoading;
  const lockError = lockQuery.isError;
  const readOnly = lockPending || lockError || !lock?.heldByThisClient;

  useEffect(() => {
    const beat = () => {
      void heartbeat.mutateAsync({ data: { sessionId } })
        .then(() => queryClient.invalidateQueries({ queryKey: lockKey }))
        .catch(() => undefined);
    };
    // Ao voltar o foco/visibilidade, renova imediatamente: o navegador throttliza
    // os timers de abas em segundo plano e o lease de 30s expiraria.
    const recover = () => {
      beat();
      void queryClient.invalidateQueries({ queryKey: lockKey });
    };
    const onVisible = () => { if (document.visibilityState === 'visible') recover(); };
    // Fechar a aba/janela não desmonta o React: sem isto a trava ficava presa
    // por até 30 s e quem abrisse em seguida via "Sistema em uso".
    const onPageHide = (event: PageTransitionEvent) => {
      if (event.persisted) return;
      try {
        navigator.sendBeacon('/api/lock/release', new Blob([JSON.stringify({ sessionId })], { type: 'application/json' }));
      } catch {
        // O lease expira sozinho em 30 s.
      }
    };
    beat();
    const timer = window.setInterval(beat, 10000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', recover);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', recover);
      void release.mutateAsync({ data: { sessionId } }).catch(() => undefined);
    };
  // one lease per mounted browser session
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const invalidate = async (...keys: readonly (readonly unknown[])[]) => {
    await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  };
  const monthParams = { competency };
  const dashboardQuery = useGetDashboard(monthParams);
  const sheetQuery = useListTimesheets(monthParams);
  const dispatchSummaryQuery = useListDispatches();
  const auditSummaryQuery = useListAudit();
  const metrics = dashboardQuery.data;
  const sheetRows = sheetQuery.data?.items ?? [];
  const dispatchRows = dispatchSummaryQuery.data ?? [];
  const activityRows = (auditSummaryQuery.data?.items ?? []).slice(0, 5);
  const pendingSheets = sheetRows.filter((s) => !['arquivada', 'rejeitada'].includes(s.status));
  const header = <header className="masthead">
    <div className="brand">
      <span className="brand-mark" aria-hidden="true"><i/><i/><i/></span>
      <span className="brand-copy"><b>Ponto Digital DIGEP</b><small>UnDF · Mesa de operações</small></span>
    </div>
    <div className="demo-flag" data-testid="status-demo">Acesso local · sem login</div>
  </header>;
  const nav = <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Navegação principal">
    <p className="nav-caption">Navegação</p>
    <div className="nav-list">
      {navigation.map(({ page, icon: Icon }) => <Link key={page} href={paths[page]} className={`nav-item ${currentPage === page ? 'active' : ''}`} data-testid={`nav-${page}`} onClick={() => setMenuOpen(false)}>
        <Icon aria-hidden="true"/><span>{titles[page]}</span>{page === 'folhas' && pendingSheets.length > 0 && <span className="panel-number">{pendingSheets.length}</span>}
      </Link>)}
    </div>
    <div className="nav-foot"><strong>UnDF · DIGEP</strong>Recebimento, conferência e arquivo das folhas de ponto.</div>
  </aside>;

  return <div className="app">
    {header}
    <div className="shell">
      {nav}
      <main className="main">
        <div className="topline">
          <div className="topline-left"><span>UnDF</span><span> / </span><strong>{titles[currentPage]}</strong></div>
          <button className="mobile-menu" type="button" aria-label="Abrir navegação" data-testid="button-mobile-menu" onClick={() => setMenuOpen((v) => !v)}><Menu size={17}/></button>
          <div className="topline-right" data-testid="status-lock">
            <span className={`lease-dot ${readOnly ? 'blocked' : ''}`}/>
            <span>{lockPending ? 'Consultando edição' : lockError ? 'Sem resposta da trava de edição' : readOnly ? (lock?.locked ? 'Somente leitura · outra sessão ativa' : 'Renovando trava de edição') : 'Edição disponível nesta sessão'}</span>
          </div>
        </div>
        {!lockPending && lockError && <div className="read-only" role="alert" data-testid="status-readonly"><AlertCircle size={15} style={{ verticalAlign: 'middle', marginRight: 7 }}/>Não foi possível consultar a trava de edição; os botões de gravação ficam desativados até a conexão voltar. <button className="text-action" style={{ textDecoration: 'underline' }} onClick={() => void lockQuery.refetch()}>Tentar novamente</button></div>}
        {!lockPending && !lockError && readOnly && <div className="read-only" data-testid="status-readonly"><LockKeyhole size={15} style={{ verticalAlign: 'middle', marginRight: 7 }}/>{lock?.locked ? 'Sistema em uso por outro usuário. Consulte os registros; a edição será liberada automaticamente quando a outra sessão encerrar.' : 'A trava de edição desta sessão ainda não foi renovada; os botões ficam disponíveis em instantes.'}</div>}
        {currentPage === 'inicio' && <DashboardPage metrics={metrics} loading={dashboardQuery.isLoading} error={dashboardQuery.isError} competency={competency} setCompetency={setCompetency} sheets={sheetRows} sheetLoading={sheetQuery.isLoading} dispatches={dispatchRows} activity={activityRows} onRetry={() => { void dashboardQuery.refetch(); void sheetQuery.refetch(); }} navigate={(p) => setLocation(paths[p])}/>}
        {currentPage === 'folhas' && <TimesheetsPage competency={competency} setCompetency={setCompetency} readOnly={readOnly} notify={notify} invalidate={invalidate}/>}
        {currentPage === 'faltantes' && <MissingTimesheetsPage competency={competency} setCompetency={setCompetency} notify={notify}/>}
        {currentPage === 'servidores' && <EmployeesPage readOnly={readOnly} notify={notify} invalidate={invalidate}/>}
        {currentPage === 'calendario' && <CalendarPage readOnly={readOnly} notify={notify} invalidate={invalidate} competency={competency}/>}
        {currentPage === 'envios' && <DispatchPage readOnly={readOnly} notify={notify} invalidate={invalidate}/>}
         {currentPage === 'configuracoes' && <SettingsPage readOnly={readOnly} notify={notify} invalidate={invalidate}/>}
        {currentPage === 'auditoria' && <AuditPage/>}
      </main>
    </div>
    {toast && <div className="toast" role="status" data-testid="status-toast">{toast}</div>}
  </div>;
}


function App() {
  return <QueryClientProvider client={queryClient}><AppFrame/></QueryClientProvider>;
}

export default App;
