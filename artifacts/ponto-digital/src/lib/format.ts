import type { Timesheet } from '@workspace/api-client-react';

export const monthNow = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
export const isoDate = (d: Date | string | null | undefined) => {
  if (!d) return '-';
  // Datas puras (AAAA-MM-DD), como as do calendário, não têm fuso: converter
  // para Date e formatar em UTC-3 mostrava 31/12/2026 para 2027-01-01.
  if (typeof d === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    if (dateOnly) return `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1]}`;
  }
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};
export const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
export const LOCK_HELD_MESSAGE = 'Sistema em uso por outro usuário.';
export const LOCK_EXPIRED_MESSAGE = 'A sessão de edição expirou. Atualize a página para retomar.';
export const errorMessage = (e: unknown) => {
  if (typeof e === 'object' && e !== null) {
    const failure = e as { status?: number; data?: { message?: unknown } | null };
    const detail = typeof failure.data?.message === 'string' && failure.data.message.trim() ? failure.data.message.trim() : '';
    if (failure.status === 423) return detail || LOCK_HELD_MESSAGE;
    if (detail) return detail;
  }
  return e instanceof Error ? e.message : 'Não foi possível concluir a operação.';
};


export const competencyLabel = (competency: string) => {
  const [year, month] = competency.split('-');
  return year && month ? `${month}/${year}` : competency;
};

/** Rótulos legíveis dos tipos de data especial (o banco guarda o valor técnico). */
export const calendarTypeLabels: Record<string, string> = {
  feriado: 'Feriado',
  recesso: 'Recesso acadêmico',
  ponto_facultativo: 'Ponto facultativo',
  suspensao_expediente: 'Suspensão de expediente',
  outro: 'Outro',
};
export const calendarTypeLabel = (type: string | null | undefined) => (type ? calendarTypeLabels[type] ?? type : '-');

export const competencySourceLabel: Record<string, string> = {
  'conteudo-pdf': 'Texto do PDF',
  'ocr-conteudo-pdf': 'OCR do PDF',
  fallback: 'Competência de referência',
  'nao-identificada': 'Não identificada',
};

export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export const selectedEntrySituation = (entry: { duplicate: boolean; duplicateInUpload: boolean; needsReview: boolean }) =>
  entry.duplicate ? 'Duplicado' : entry.duplicateInUpload ? 'Repetido no lote' : entry.needsReview ? 'Precisa revisão' : 'Conferido';

/**
 * Motivo da revisão derivado dos dados persistidos: confiança, origem da
 * competência, matrícula ausente e observação registrada. A tela de revisão
 * precisa explicar por que o documento pede conferência humana.
 */
export const reviewReason = (row: Timesheet) => {
  const reasons: string[] = [];
  if ((row.confidence ?? 0) < 85) reasons.push(`confiança de ${row.confidence}%`);
  if (row.competency_source === 'nao-identificada') reasons.push('competência não identificada no PDF');
  if (row.competency_source === 'fallback') reasons.push('competência assumida pela referência');
  if (row.competency_source === 'ocr-conteudo-pdf') reasons.push('leitura feita por OCR');
  if (!row.matricula) reasons.push('matrícula não reconhecida');
  if (row.note) reasons.push(row.note);
  return reasons.length ? reasons.join(' · ') : 'conferência solicitada pela equipe';
};

/** Saudação da tela inicial conforme o horário local. */
export const greeting = (now = new Date()) => {
  const hour = now.getHours();
  return hour < 12 ? 'Bom dia, equipe.' : hour < 18 ? 'Boa tarde, equipe.' : 'Boa noite, equipe.';
};

const AUDIT_ACTION_LABELS: Record<string, string> = {
  folha_processada: 'Folha recebida',
  folha_arquivada: 'Folha arquivada',
  folha_rejeitada: 'Folha rejeitada',
  folha_revisada: 'Folha corrigida',
  email_enviado: 'E-mail enviado',
  email_envio_falhou: 'E-mail com erro',
  servidor_criado: 'Servidor cadastrado',
  servidor_criado_por_revisao: 'Servidor cadastrado na revisão',
  servidor_atualizado: 'Servidor atualizado',
  servidor_desativado: 'Servidor desativado',
  servidor_reativado: 'Servidor reativado',
  servidores_importados: 'Planilha de servidores importada',
  calendario_importado: 'Calendário importado',
  data_calendario_criada: 'Data especial criada',
  data_calendario_atualizada: 'Data especial alterada',
  data_calendario_removida: 'Data especial removida',
  configuracao_smtp_salva: 'Configuração de e-mail salva',
  configuracao_smtp_validada: 'Conexão de e-mail validada',
  configuracao_smtp_rejeitada: 'Conexão de e-mail recusada',
};

/** Nome legível da ação registrada na auditoria (ex.: folha_arquivada → Folha arquivada). */
export const auditActionLabel = (action: string | null | undefined) => {
  if (!action) return '-';
  const known = AUDIT_ACTION_LABELS[action];
  if (known) return known;
  const text = action.replace(/_/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
