import { CalendarDays, FileCheck2, FileX2, History, LayoutDashboard, Send, Settings2, Users } from 'lucide-react';

export type Page = 'inicio' | 'folhas' | 'faltantes' | 'servidores' | 'calendario' | 'envios' | 'configuracoes' | 'auditoria';
export const paths: Record<Page, string> = { inicio: '/', folhas: '/folhas', faltantes: '/faltantes', servidores: '/servidores', calendario: '/calendario', envios: '/envios', configuracoes: '/configuracoes', auditoria: '/auditoria' };
export const titles: Record<Page, string> = { inicio: 'Visão geral', folhas: 'Folhas de ponto', faltantes: 'Folhas faltantes', servidores: 'Servidores', calendario: 'Calendário acadêmico', envios: 'Despachos', configuracoes: 'Configurações', auditoria: 'Auditoria' };
export const navigation: { page: Page; icon: typeof LayoutDashboard; group: string }[] = [
  { page: 'inicio', icon: LayoutDashboard, group: 'Operação' },
  { page: 'folhas', icon: FileCheck2, group: 'Operação' },
  { page: 'faltantes', icon: FileX2, group: 'Operação' },
  { page: 'servidores', icon: Users, group: 'Cadastros' },
  { page: 'calendario', icon: CalendarDays, group: 'Cadastros' },
  { page: 'envios', icon: Send, group: 'Comunicação' },
  { page: 'configuracoes', icon: Settings2, group: 'Sistema' },
  { page: 'auditoria', icon: History, group: 'Sistema' },
];
