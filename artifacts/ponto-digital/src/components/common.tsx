import { type ReactNode } from 'react';
import { AlertCircle, FolderOpen, ShieldCheck, X } from 'lucide-react';
import { useListCompetencies } from '@workspace/api-client-react';
import { competencyLabel } from '@/lib/format';

export function PageHead({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return <div className="page-head"><div><p className="overline">{eyebrow}</p><h1>{title}</h1><p className="lede">{description}</p></div>{actions && <div className="head-actions">{actions}</div>}</div>;
}
export function Notice({ title = 'Como funciona', children }: { title?: string; children: ReactNode }) {
  return <div className="notice" data-testid="notice-demo"><ShieldCheck/><div><strong>{title}</strong>{children}</div></div>;
}
export function LoadingTable({ rows = 4 }: { rows?: number }) { return <div aria-label="Carregando dados" data-testid="loading-state">{Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton"/>)}</div>; }
export function ErrorState({ onRetry }: { onRetry: () => void }) { return <div className="empty" data-testid="error-state"><AlertCircle/><strong>Não foi possível carregar os dados</strong><p>Confira a conexão com o serviço e tente novamente.</p><button className="button secondary" onClick={onRetry}>Tentar novamente</button></div>; }
export function Empty({ icon: Icon = FolderOpen, title, copy }: { icon?: typeof FolderOpen; title: string; copy: string }) {
  return <div className="empty" data-testid="empty-state"><Icon/><strong>{title}</strong><p>{copy}</p></div>;
}
export function Pill({ children, tone = '' }: { children: ReactNode; tone?: string }) { return <span className={`pill ${tone}`} data-testid="status-pill">{children}</span>; }
export function DataTable({ children, headers, minWidth }: { children: ReactNode; headers: string[]; minWidth?: number }) {
  return <div className="table-card"><div className="table-scroll"><table style={minWidth ? { minWidth } : undefined}><thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div></div>;
}
export function CompetencyControl({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const competencies = useListCompetencies();
  const counts = new Map<string, number>();
  const labels = new Map<string, string>();
  for (const item of competencies.data ?? []) {
    counts.set(item.competency, item.count);
    labels.set(item.competency, competencyLabel(item.competency));
  }
  // Meses recentes continuam disponíveis mesmo antes do primeiro envio; as
  // competências do arquivo (inclusive futuras, como 2027-01) vêm da API.
  for (let back = 0; back < 12; back += 1) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - back);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    if (!labels.has(key)) labels.set(key, competencyLabel(key));
  }
  if (value && !labels.has(value)) labels.set(value, competencyLabel(value));
  const options = [...labels.keys()].sort().reverse();
  return <label className="field" style={{ minWidth: 160 }}>Competência
    <select value={value} data-testid="select-competency" onChange={(e) => onChange(e.target.value)}>
      {options.map((key) => <option key={key} value={key}>{labels.get(key)}{counts.has(key) ? ` · ${counts.get(key)} folha(s)` : ' · sem folhas'}</option>)}
    </select>
    {competencies.isError && <small className="footer-note">Não foi possível listar as competências arquivadas.</small>}
  </label>;
}


export function Modal({ title, intro, children, onClose, wide = false }: { title:string; intro:string; children:ReactNode; onClose:()=>void; wide?:boolean }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section className={`modal ${wide ? 'wide-modal' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="text-action" style={{float:'right'}} aria-label="Fechar" onClick={onClose}><X size={18}/></button><h2 id="modal-title">{title}</h2><p className="modal-intro">{intro}</p>{children}</section></div>;
}
