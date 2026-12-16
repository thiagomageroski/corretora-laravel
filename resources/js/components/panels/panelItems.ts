import { ChartNoAxesCombined, CircleHelp, Headset, History, Medal, TicketPercent, Trophy, type LucideIcon } from 'lucide-react';
import type { Entry } from '@/lib/i18n';
import type { PanelKey } from '@/stores/sidePanel';

/** `label` is the short name on the rail; `title` heads the open container. Read them with pick(). */
export type PanelItem = { key: Exclude<PanelKey, 'more'>; label: Entry; title: Entry; icon: LucideIcon };

/** Every container the rail opens, in rail order, after Negociar. */
export const PANEL_ITEMS: PanelItem[] = [
    { key: 'history', label: ['Histórico', 'History', 'Historial'], title: ['Histórico de trading', 'Trading history', 'Historial de trading'], icon: History },
    { key: 'promotions', label: ['Promoção', 'Promotions', 'Promoción'], title: ['Promoções', 'Promotions', 'Promociones'], icon: TicketPercent },
    { key: 'tournaments', label: ['Torneios', 'Tournaments', 'Torneos'], title: ['Torneios', 'Tournaments', 'Torneos'], icon: Trophy },
    { key: 'analysis', label: ['Análise', 'Analysis', 'Análisis'], title: ['Calendário econômico', 'Economic calendar', 'Calendario económico'], icon: ChartNoAxesCombined },
    { key: 'leaders', label: ['Líderes', 'Leaders', 'Líderes'], title: ['Tabela de líderes', 'Leaderboard', 'Tabla de líderes'], icon: Medal },
    { key: 'help', label: ['Ajuda', 'Help', 'Ayuda'], title: ['Central de ajuda', 'Help center', 'Centro de ayuda'], icon: CircleHelp },
    { key: 'support', label: ['Suporte', 'Support', 'Soporte'], title: ['Suporte', 'Support', 'Soporte'], icon: Headset },
];
